'use client';

import { useState, useRef, useCallback } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import type { RackEquipment, RackEquipmentCategory, RackEquipmentType, MountableAt } from '@/services/supabase';
import { supabase } from '@/lib/supabase/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { Pencil, Trash2, Plus, Package, Upload, X, ImageIcon, Tag } from 'lucide-react';
import { cn } from '@/lib/utils';
import { ImageCropModal } from './image-crop-modal';

const TYPE_LABELS: Record<RackEquipmentType, string> = {
  processor: 'Processor',
  power: 'Power',
  network: 'Network',
  utility: 'Utility',
  media: 'Media',
  other: 'Other',
};

const MOUNTABLE_LABELS: Record<MountableAt, string> = {
  front: 'Front only',
  rear: 'Rear only',
  both: 'Front & Rear',
};

const schema = z.object({
  name: z.string().min(1, 'Name is required'),
  model: z.string().optional(),
  ru: z.coerce.number().min(1).max(42),
  categoryId: z.string().min(1, 'Category is required'),
  wattage: z.coerce.number().min(0).optional(),
  mountableAt: z.enum(['front', 'rear', 'both']),
  isActive: z.boolean(),
});

type FormValues = z.infer<typeof schema>;

const LEGACY_CATEGORY_SLUGS = new Set(['processor', 'power', 'network', 'utility', 'media', 'other']);

function slugifyCategoryName(name: string): string {
  return name.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'category';
}

const STORAGE_BUCKET = 'rack-equipment-images';

async function uploadEquipmentImage(equipmentId: string, side: 'front' | 'rear', dataUrl: string): Promise<string | null> {
  const res = await fetch(dataUrl);
  const blob = await res.blob();
  const ext = blob.type === 'image/png' ? 'png' : 'jpg';
  const path = `${equipmentId}-${side}.${ext}`;
  const { error } = await supabase.storage.from(STORAGE_BUCKET).upload(path, blob, { upsert: true, contentType: blob.type });
  if (error) return null;
  const { data } = supabase.storage.from(STORAGE_BUCKET).getPublicUrl(path);
  return data.publicUrl;
}

function ImageUploadField({
  label,
  imageUrl,
  equipmentId,
  side,
  aspectRatio,
  onUploaded,
  onClear,
}: {
  label: string;
  imageUrl: string | null;
  equipmentId: string | null;
  side: 'front' | 'rear';
  aspectRatio: number;
  onUploaded: (url: string) => void;
  onClear: () => void;
}) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [cropSrc, setCropSrc] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const handleFile = (file: File) => {
    const reader = new FileReader();
    reader.onload = () => setCropSrc(reader.result as string);
    reader.readAsDataURL(file);
  };

  const handleCropConfirm = useCallback(async (dataUrl: string) => {
    setCropSrc(null);
    if (!equipmentId) { onUploaded(dataUrl); return; }
    setBusy(true);
    try {
      const url = await uploadEquipmentImage(equipmentId, side, dataUrl);
      if (url) onUploaded(url);
    } finally {
      setBusy(false);
    }
  }, [equipmentId, side, onUploaded]);

  return (
    <div className="space-y-1.5">
      <Label className="text-xs">{label}</Label>
      <div className="flex items-center gap-2">
        <div
          className="w-16 h-16 rounded-md border border-border overflow-hidden bg-muted flex items-center justify-center flex-shrink-0"
        >
          {imageUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={imageUrl} alt={label} className="w-full h-full object-contain" />
          ) : (
            <ImageIcon className="h-5 w-5 text-muted-foreground/40" />
          )}
        </div>
        <div className="flex flex-col gap-1">
          <input
            ref={fileRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={e => { const f = e.target.files?.[0]; if (f) handleFile(f); e.target.value = ''; }}
          />
          <Button type="button" variant="outline" size="sm" onClick={() => fileRef.current?.click()} disabled={busy}>
            <Upload className="h-3.5 w-3.5 mr-1" /> {imageUrl ? 'Replace' : 'Upload'}
          </Button>
          {imageUrl && (
            <Button type="button" variant="ghost" size="sm" onClick={onClear} disabled={busy}>
              <X className="h-3.5 w-3.5 mr-1" /> Remove
            </Button>
          )}
        </div>
      </div>
      {busy && <p className="text-xs text-muted-foreground">Uploading...</p>}
      <ImageCropModal
        open={cropSrc !== null}
        imageSrc={cropSrc}
        aspectRatio={aspectRatio}
        onCancel={() => setCropSrc(null)}
        onConfirm={handleCropConfirm}
      />
    </div>
  );
}

// Keyed by editTarget.id (or 'new') so useForm fully remounts for each edit target
function EquipmentForm({
  defaultValues,
  editTarget,
  onSubmit,
  onCancel,
  loading,
  categories,
}: {
  defaultValues: FormValues;
  editTarget: RackEquipment | null;
  onSubmit: (data: FormValues, frontImageUrl: string | null, rearImageUrl: string | null) => Promise<void>;
  onCancel: () => void;
  loading: boolean;
  categories: RackEquipmentCategory[];
}) {
  const { register, handleSubmit, watch, setValue, formState: { errors } } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues,
  });

  const selectedCategoryId = watch('categoryId');
  const selectedRu = Number(watch('ru')) || 1;
  const selectedMountableAt = watch('mountableAt');
  const selectedIsActive = watch('isActive');
  const imageAspectRatio = Math.max(2.7, 8.1 / selectedRu);

  const [frontImageUrl, setFrontImageUrl] = useState<string | null>(editTarget?.frontImageUrl ?? null);
  const [rearImageUrl, setRearImageUrl] = useState<string | null>(editTarget?.rearImageUrl ?? null);

  const onFormSubmit = (data: FormValues) => onSubmit(data, frontImageUrl, rearImageUrl);

  return (
    <form onSubmit={handleSubmit(onFormSubmit)} className="space-y-4">
      <div className="grid grid-cols-2 gap-3">
        <div className="col-span-2 space-y-1.5">
          <Label className="text-xs">Display Name *</Label>
          <Input {...register('name')} placeholder="e.g. Brompton S8" />
          {errors.name && <p className="text-xs text-destructive">{errors.name.message}</p>}
        </div>
        <div className="col-span-2 space-y-1.5">
          <Label className="text-xs">Model / Description</Label>
          <Input {...register('model')} placeholder="e.g. S8 Processor" />
        </div>
        <div className="space-y-1.5">
          <Label className="text-xs">Equipment Category *</Label>
          <Select value={selectedCategoryId} onValueChange={value => setValue('categoryId', value)}>
            <SelectTrigger><SelectValue placeholder="Select a category" /></SelectTrigger>
            <SelectContent>
              {categories.map(category => (
                <SelectItem key={category.id} value={category.id}>{category.name}</SelectItem>
              ))}
            </SelectContent>
          </Select>
          {errors.categoryId && <p className="text-xs text-destructive">{errors.categoryId.message}</p>}
        </div>
        <div className="space-y-1.5">
          <Label className="text-xs">Rack Units (U) *</Label>
          <Input {...register('ru')} type="number" min={1} max={42} />
          {errors.ru && <p className="text-xs text-destructive">{errors.ru.message}</p>}
        </div>
        <div className="space-y-1.5">
          <Label className="text-xs">Wattage (W)</Label>
          <Input {...register('wattage')} type="number" min={0} placeholder="0" />
        </div>
        <div className="space-y-1.5">
          <Label className="text-xs">Mount Position</Label>
          <Select
            value={selectedMountableAt}
            onValueChange={v => setValue('mountableAt', v as MountableAt)}
          >
            <SelectTrigger><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="front">Front only</SelectItem>
              <SelectItem value="rear">Rear only</SelectItem>
              <SelectItem value="both">Front & Rear</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-1.5">
          <Label className="text-xs">Status</Label>
          <Select
            value={selectedIsActive ? 'true' : 'false'}
            onValueChange={v => setValue('isActive', v === 'true')}
          >
            <SelectTrigger><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="true">Active</SelectItem>
              <SelectItem value="false">Inactive</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      <div className="border-t pt-3">
        <p className="text-xs font-semibold text-muted-foreground mb-2">Equipment Images</p>
        <div className="grid grid-cols-2 gap-3">
          <ImageUploadField
            label="Front Image"
            imageUrl={frontImageUrl}
            equipmentId={editTarget?.id ?? null}
            side="front"
            aspectRatio={imageAspectRatio}
            onUploaded={setFrontImageUrl}
            onClear={() => setFrontImageUrl(null)}
          />
          <ImageUploadField
            label="Rear Image"
            imageUrl={rearImageUrl}
            equipmentId={editTarget?.id ?? null}
            side="rear"
            aspectRatio={imageAspectRatio}
            onUploaded={setRearImageUrl}
            onClear={() => setRearImageUrl(null)}
          />
        </div>
        {!editTarget && (
          <p className="text-xs text-amber-500/80 mt-2">
            Save the equipment first, then upload images. (Images need a record to attach to.)
          </p>
        )}
      </div>

      <DialogFooter>
        <Button type="button" variant="ghost" onClick={onCancel}>Cancel</Button>
        <Button type="submit" disabled={loading}>{loading ? 'Saving...' : 'Save'}</Button>
      </DialogFooter>
    </form>
  );
}

export function RackEquipmentAdmin({ equipment: initial, categories: initialCategories }: {
  equipment: RackEquipment[];
  categories: RackEquipmentCategory[];
}) {
  const [equipment, setEquipment] = useState(initial);
  const [categories, setCategories] = useState(initialCategories);
  const [dialogMode, setDialogMode] = useState<'add' | 'edit' | null>(null);
  const [editTarget, setEditTarget] = useState<RackEquipment | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [categoryDialogMode, setCategoryDialogMode] = useState<'add' | 'edit' | null>(null);
  const [editingCategory, setEditingCategory] = useState<RackEquipmentCategory | null>(null);
  const [categoryName, setCategoryName] = useState('');
  const [categoryColor, setCategoryColor] = useState('#64748b');
  const [categoryError, setCategoryError] = useState<string | null>(null);

  const openAdd = () => { setEditTarget(null); setDialogMode('add'); setError(null); };
  const openEdit = (item: RackEquipment) => { setEditTarget(item); setDialogMode('edit'); setError(null); };
  const closeDialog = () => { setDialogMode(null); setEditTarget(null); };

  const openAddCategory = () => {
    setEditingCategory(null);
    setCategoryName('');
    setCategoryColor('#64748b');
    setCategoryError(null);
    setCategoryDialogMode('add');
  };

  const openEditCategory = (category: RackEquipmentCategory) => {
    setEditingCategory(category);
    setCategoryName(category.name);
    setCategoryColor(category.color);
    setCategoryError(null);
    setCategoryDialogMode('edit');
  };

  const getDefaultValues = (item?: RackEquipment | null): FormValues => ({
    name: item?.name ?? '',
    model: item?.model ?? '',
    ru: item?.ru ?? 1,
    categoryId: item?.categoryId ?? categories.find(category => category.slug === item?.type)?.id ?? categories.find(category => category.slug === 'other')?.id ?? '',
    wattage: item?.wattage ?? 0,
    mountableAt: item?.mountableAt ?? 'both',
    isActive: item?.isActive ?? true,
  });

  const handleSubmit = async (data: FormValues, frontImageUrl: string | null, rearImageUrl: string | null) => {
    const category = categories.find(candidate => candidate.id === data.categoryId);
    if (!category) {
      setError('Please select a valid equipment category.');
      return;
    }
    const legacyType = LEGACY_CATEGORY_SLUGS.has(category.slug)
      ? category.slug as RackEquipmentType
      : 'other';
    setLoading(true);
    setError(null);
    try {
      const payload = {
        name: data.name,
        model: data.model || null,
        ru: data.ru,
        type: legacyType,
        category_id: data.categoryId,
        color: category.color,
        wattage: data.wattage ?? null,
        mountable_at: data.mountableAt,
        is_active: data.isActive,
        front_image_url: frontImageUrl,
        rear_image_url: rearImageUrl,
        updated_at: new Date().toISOString(),
      };

      if (dialogMode === 'add') {
        const { data: inserted, error: err } = await supabase
          .from('rack_equipment_library')
          .insert(payload)
          .select()
          .single();

        if (err) { setError(err.message); return; }
        setEquipment(prev => [...prev, {
          id: inserted.id,
          name: inserted.name,
          model: inserted.model,
          ru: inserted.ru,
          type: inserted.type as RackEquipmentType,
          categoryId: data.categoryId,
          categoryName: category.name,
          categoryColor: category.color,
          color: category.color,
          wattage: inserted.wattage,
          mountableAt: inserted.mountable_at as MountableAt,
          isActive: inserted.is_active,
          frontImageUrl: inserted.front_image_url,
          rearImageUrl: inserted.rear_image_url,
          createdAt: inserted.created_at,
          updatedAt: inserted.updated_at,
        }]);
      } else if (editTarget) {
        const { error: err } = await supabase
          .from('rack_equipment_library')
          .update(payload)
          .eq('id', editTarget.id);

        if (err) { setError(err.message); return; }
        setEquipment(prev => prev.map(e =>
          e.id === editTarget.id
            ? {
                ...e,
                name: data.name,
                model: data.model || null,
                ru: data.ru,
                type: legacyType,
                categoryId: data.categoryId,
                categoryName: category.name,
                categoryColor: category.color,
                color: category.color,
                wattage: data.wattage ?? null,
                mountableAt: data.mountableAt,
                isActive: data.isActive,
                frontImageUrl,
                rearImageUrl,
              }
            : e
        ));
      }
      closeDialog();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'An unknown error occurred');
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async (id: string) => {
    const { error: err } = await supabase.from('rack_equipment_library').delete().eq('id', id);
    if (!err) setEquipment(prev => prev.filter(e => e.id !== id));
  };

  const handleSaveCategory = async () => {
    const trimmedName = categoryName.trim();
    const normalizedColor = categoryColor.trim().toLowerCase();
    if (!trimmedName) {
      setCategoryError('Category name is required.');
      return;
    }
    if (!/^#[0-9a-f]{6}$/i.test(normalizedColor)) {
      setCategoryError('Use a six-digit hex color, such as #3b82f6.');
      return;
    }
    if (categories.some(category => category.id !== editingCategory?.id && category.color.toLowerCase() === normalizedColor)) {
      setCategoryError('That color is already assigned to another category.');
      return;
    }

    setCategoryError(null);
    const now = new Date().toISOString();
    if (editingCategory) {
      const { error: updateError } = await supabase
        .from('rack_equipment_categories')
        .update({ name: trimmedName, color: normalizedColor, updated_at: now })
        .eq('id', editingCategory.id);
      if (updateError) {
        setCategoryError('Could not update this category. Please try again.');
        return;
      }
      setCategories(prev => prev.map(category => category.id === editingCategory.id
        ? { ...category, name: trimmedName, color: normalizedColor, updatedAt: now }
        : category
      ));
      setEquipment(prev => prev.map(item => item.categoryId === editingCategory.id
        ? { ...item, categoryName: trimmedName, categoryColor: normalizedColor, color: normalizedColor }
        : item
      ));
    } else {
      const { data: inserted, error: insertError } = await supabase
        .from('rack_equipment_categories')
        .insert({ name: trimmedName, slug: slugifyCategoryName(trimmedName), color: normalizedColor })
        .select()
        .single();
      if (insertError || !inserted) {
        setCategoryError('Could not add this category. The name or color may already be in use.');
        return;
      }
      setCategories(prev => [...prev, {
        id: inserted.id,
        name: inserted.name,
        slug: inserted.slug,
        color: inserted.color,
        isActive: inserted.is_active,
        createdAt: inserted.created_at,
        updatedAt: inserted.updated_at,
      }].sort((a, b) => a.name.localeCompare(b.name)));
    }
    setCategoryDialogMode(null);
    setEditingCategory(null);
  };

  return (
    <div className="container mx-auto p-4 sm:p-6 md:p-8 max-w-5xl">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <Package className="h-6 w-6" />
            Rack Equipment Library
          </h1>
          <p className="text-muted-foreground text-sm mt-0.5">
            Manage equipment available in the Rack Drawing tool.
          </p>
        </div>
        <Button onClick={openAdd}>
          <Plus className="mr-1.5 h-4 w-4" />
          Add Equipment
        </Button>
      </div>

      <section className="border rounded-lg p-4 mb-6">
        <div className="flex items-start justify-between gap-4 mb-4">
          <div>
            <h2 className="font-semibold flex items-center gap-2">
              <Tag className="h-4 w-4" />
              Equipment Categories
            </h2>
            <p className="text-xs text-muted-foreground mt-1">
              Categories organize the rack library and provide its visual color system.
            </p>
          </div>
          <Button variant="outline" size="sm" onClick={openAddCategory}>
            <Plus className="mr-1.5 h-3.5 w-3.5" />
            Add Category
          </Button>
        </div>
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {categories.map(category => {
            const itemCount = equipment.filter(item => item.categoryId === category.id).length;
            return (
              <div key={category.id} className="flex items-center justify-between gap-3 rounded-md border px-3 py-2.5">
                <div className="flex items-center gap-2 min-w-0">
                  <span className="h-3 w-3 rounded-full flex-shrink-0" style={{ backgroundColor: category.color }} />
                  <div className="min-w-0">
                    <p className="text-sm font-medium truncate">{category.name}</p>
                    <p className="text-xs text-muted-foreground">{itemCount} {itemCount === 1 ? 'item' : 'items'}</p>
                  </div>
                </div>
                <Button variant="ghost" size="icon" className="h-8 w-8 flex-shrink-0" onClick={() => openEditCategory(category)} title={`Edit ${category.name}`}>
                  <Pencil className="h-3.5 w-3.5" />
                </Button>
              </div>
            );
          })}
        </div>
      </section>

      <div className="border rounded-lg overflow-hidden">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Name</TableHead>
              <TableHead>Category</TableHead>
              <TableHead className="text-center">U</TableHead>
              <TableHead className="text-center">W</TableHead>
              <TableHead>Mounts</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {equipment.map(item => (
              <TableRow key={item.id} className={cn(!item.isActive && 'opacity-50')}>
                <TableCell>
                  <div className="flex items-center gap-2">
                    <div className="w-3 h-3 rounded-full flex-shrink-0" style={{ backgroundColor: item.categoryColor ?? item.color }} />
                    <div>
                      <p className="font-medium text-sm">{item.name}</p>
                      {item.model && <p className="text-xs text-muted-foreground">{item.model}</p>}
                    </div>
                  </div>
                </TableCell>
                <TableCell><span className="text-xs">{item.categoryName ?? TYPE_LABELS[item.type]}</span></TableCell>
                <TableCell className="text-center font-mono text-sm">{item.ru}U</TableCell>
                <TableCell className="text-center font-mono text-sm">{item.wattage ?? 0}W</TableCell>
                <TableCell><span className="text-xs text-muted-foreground">{MOUNTABLE_LABELS[item.mountableAt]}</span></TableCell>
                <TableCell>
                  <Badge variant={item.isActive ? 'default' : 'secondary'} className="text-xs">
                    {item.isActive ? 'Active' : 'Inactive'}
                  </Badge>
                </TableCell>
                <TableCell className="text-right">
                  <div className="flex items-center justify-end gap-1">
                    <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => openEdit(item)}>
                      <Pencil className="h-3.5 w-3.5" />
                    </Button>
                    <AlertDialog>
                      <AlertDialogTrigger asChild>
                        <Button variant="ghost" size="icon" className="h-8 w-8 text-destructive hover:text-destructive">
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </AlertDialogTrigger>
                      <AlertDialogContent>
                        <AlertDialogHeader>
                          <AlertDialogTitle>Delete {item.name}?</AlertDialogTitle>
                          <AlertDialogDescription>
                            This permanently removes it from the library. Existing rack layouts are not affected.
                          </AlertDialogDescription>
                        </AlertDialogHeader>
                        <AlertDialogFooter>
                          <AlertDialogCancel>Cancel</AlertDialogCancel>
                          <AlertDialogAction
                            onClick={() => handleDelete(item.id)}
                            className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                          >
                            Delete
                          </AlertDialogAction>
                        </AlertDialogFooter>
                      </AlertDialogContent>
                    </AlertDialog>
                  </div>
                </TableCell>
              </TableRow>
            ))}
            {equipment.length === 0 && (
              <TableRow>
                <TableCell colSpan={7} className="text-center text-muted-foreground py-10">
                  No equipment yet. Click "Add Equipment" to get started.
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>

      <Dialog open={dialogMode !== null} onOpenChange={open => !open && closeDialog()}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>{dialogMode === 'add' ? 'Add Equipment' : 'Edit Equipment'}</DialogTitle>
          </DialogHeader>
          {error && (
            <p className="text-sm text-destructive bg-destructive/10 rounded px-3 py-2">{error}</p>
          )}
          {/* key forces full remount when switching between add / different edit targets */}
          <EquipmentForm
            key={editTarget?.id ?? 'new'}
            defaultValues={getDefaultValues(editTarget)}
            editTarget={editTarget}
            onSubmit={handleSubmit}
            onCancel={closeDialog}
            loading={loading}
            categories={categories}
          />
        </DialogContent>
      </Dialog>

      <Dialog open={categoryDialogMode !== null} onOpenChange={open => !open && setCategoryDialogMode(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>{categoryDialogMode === 'add' ? 'Add Equipment Category' : 'Edit Equipment Category'}</DialogTitle>
          </DialogHeader>
          {categoryError && <p className="text-sm text-destructive bg-destructive/10 rounded px-3 py-2">{categoryError}</p>}
          <div className="space-y-4">
            <div className="space-y-1.5">
              <Label className="text-xs">Category Name *</Label>
              <Input value={categoryName} onChange={event => setCategoryName(event.target.value)} placeholder="e.g. Video Routing" />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs">Category Color *</Label>
              <div className="flex gap-2">
                <input type="color" value={categoryColor} onChange={event => setCategoryColor(event.target.value)} className="w-10 h-9 rounded border border-input cursor-pointer p-0.5" />
                <Input value={categoryColor} onChange={event => setCategoryColor(event.target.value)} placeholder="#3b82f6" />
              </div>
              <p className="text-xs text-muted-foreground">Each category must use a unique color.</p>
            </div>
          </div>
          <DialogFooter>
            <Button type="button" variant="ghost" onClick={() => setCategoryDialogMode(null)}>Cancel</Button>
            <Button type="button" onClick={handleSaveCategory}>{categoryDialogMode === 'add' ? 'Add Category' : 'Save Changes'}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
