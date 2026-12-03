'use client';

import { useDrag } from 'react-dnd';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import type { EquipmentItem, RackSide } from '@/lib/rack-data';
import { EQUIPMENT_TYPE_LABELS } from '@/lib/rack-data';
import { supabase } from '@/lib/supabase/client';
import { Search, GripVertical, Plus } from 'lucide-react';
import { useState, useMemo, type ReactNode } from 'react';
import { cn } from '@/lib/utils';

function mountLabel(mountableAt: string | undefined, side: RackSide): string {
  if (!mountableAt || mountableAt === 'both') return '';
  if (mountableAt === side) return '';
  return mountableAt === 'front' ? 'Front only' : 'Rear only';
}

function canMount(mountableAt: string | undefined, side: RackSide): boolean {
  if (!mountableAt || mountableAt === 'both') return true;
  return mountableAt === side;
}

function DraggableEquipment({ item, activeSide, showImages = true }: { item: EquipmentItem; activeSide: RackSide; showImages?: boolean }) {
  const allowed = canMount(item.mountableAt, activeSide);
  const notAllowedLabel = mountLabel(item.mountableAt, activeSide);

  const [{ isDragging }, drag] = useDrag(() => ({
    type: 'equipment',
    item: item,
    canDrag: () => allowed,
    collect: monitor => ({
      isDragging: !!monitor.isDragging(),
    }),
  }), [item, allowed]);

  return (
    <div
      ref={drag as unknown as React.Ref<HTMLDivElement>}
      className={cn(
        'group flex items-center gap-2 p-2 rounded-md border bg-card transition-all',
        allowed
          ? 'cursor-grab active:cursor-grabbing hover:border-primary/50 hover:bg-accent/30'
          : 'cursor-not-allowed opacity-40',
        isDragging && 'opacity-30 scale-95',
      )}
      title={notAllowedLabel ? `This item is ${notAllowedLabel.toLowerCase()} — switch view to place it` : undefined}
    >
      <div className="w-1 self-stretch rounded-full flex-shrink-0" style={{ backgroundColor: item.color }} />
      <div className="w-8 h-8 rounded flex-shrink-0 overflow-hidden border border-border/50 flex items-center justify-center bg-muted">
        {(() => {
          const img = showImages
            ? (activeSide === 'front' ? item.frontImageUrl : item.rearImageUrl)
            : null;
          return img ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={img} alt={item.name} className="w-full h-full object-cover" draggable={false} />
          ) : (
            <div className="w-full h-full" style={{ background: `linear-gradient(135deg, ${item.color}ee, ${item.color}99)` }} />
          );
        })()}
      </div>
      <div className="flex-1 min-w-0">
        <p className="font-medium text-xs leading-tight truncate">{item.name}</p>
        <div className="flex items-center gap-1 mt-0.5">
          <p className="text-xs text-muted-foreground leading-tight">{item.ru}U</p>
          {notAllowedLabel && (
            <span className="text-xs text-amber-500/80 leading-tight">{notAllowedLabel}</span>
          )}
        </div>
      </div>
      {allowed && (
        <GripVertical className="h-3.5 w-3.5 text-muted-foreground/50 flex-shrink-0 group-hover:text-muted-foreground transition-colors" />
      )}
    </div>
  );
}

interface SidebarCategory {
  id: string;
  name: string;
  slug: string;
  color: string;
}

function AddEquipmentDialog({ open, onOpenChange, onAdded, categories }: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onAdded: () => void;
  categories: SidebarCategory[];
}) {
  const [name, setName] = useState('');
  const [model, setModel] = useState('');
  const [ru, setRu] = useState('1');
  const [categoryId, setCategoryId] = useState(categories[0]?.id ?? '');
  const [wattage, setWattage] = useState('0');
  const [mountableAt, setMountableAt] = useState<'front' | 'rear' | 'both'>('both');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const reset = () => {
    setName(''); setModel(''); setRu('1'); setCategoryId(categories[0]?.id ?? '');
    setWattage('0'); setMountableAt('both');
    setError(null);
  };

  const handleSubmit = async () => {
    if (!name.trim()) { setError('Name is required'); return; }
    const category = categories.find(candidate => candidate.id === categoryId);
    if (!category) { setError('Select an equipment category'); return; }
    const legacyType = ['processor', 'power', 'network', 'utility', 'media', 'other'].includes(category.slug)
      ? category.slug
      : 'other';
    setLoading(true); setError(null);
    try {
      const { error: err } = await supabase.from('rack_equipment_library').insert({
        name: name.trim(),
        model: model.trim() || null,
        ru: Math.max(1, Math.min(42, parseInt(ru) || 1)),
        type: legacyType,
        category_id: category.id,
        color: category.color,
        wattage: parseInt(wattage) || 0,
        mountable_at: mountableAt,
        is_active: true,
      });
      if (err) { setError(err.message); return; }
      reset();
      onOpenChange(false);
      onAdded();
    } catch {
      setError('An unexpected error occurred');
    } finally {
      setLoading(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Add Custom Equipment</DialogTitle>
        </DialogHeader>
        {error && <p className="text-sm text-destructive bg-destructive/10 rounded px-3 py-2">{error}</p>}
        <div className="space-y-3">
          <div className="space-y-1.5">
            <Label className="text-xs">Display Name *</Label>
            <Input value={name} onChange={e => setName(e.target.value)} placeholder="e.g. Custom Switch" />
          </div>
          <div className="space-y-1.5">
            <Label className="text-xs">Model / Description</Label>
            <Input value={model} onChange={e => setModel(e.target.value)} placeholder="optional" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label className="text-xs">Equipment Category</Label>
              <Select value={categoryId} onValueChange={setCategoryId}>
                <SelectTrigger><SelectValue placeholder="Select a category" /></SelectTrigger>
                <SelectContent>
                  {categories.map(category => <SelectItem key={category.id} value={category.id}>{category.name}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs">Rack Units (U)</Label>
              <Input type="number" min={1} max={42} value={ru} onChange={e => setRu(e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs">Wattage (W)</Label>
              <Input type="number" min={0} value={wattage} onChange={e => setWattage(e.target.value)} />
            </div>
          </div>
          <div className="space-y-1.5">
            <Label className="text-xs">Mount Position</Label>
            <Select value={mountableAt} onValueChange={v => setMountableAt(v as 'front' | 'rear' | 'both')}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="front">Front only</SelectItem>
                <SelectItem value="rear">Rear only</SelectItem>
                <SelectItem value="both">Front & Rear</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>
        <DialogFooter>
          <Button variant="ghost" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button onClick={handleSubmit} disabled={loading}>{loading ? 'Saving...' : 'Add Equipment'}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export function EquipmentSidebar({
  equipment,
  activeSide,
  showImages = true,
  onEquipmentAdded,
  projectPicker,
}: {
  equipment: EquipmentItem[];
  activeSide: RackSide;
  showImages?: boolean;
  onEquipmentAdded?: () => void;
  projectPicker?: ReactNode;
}) {
  const [search, setSearch] = useState('');
  const [activeCategory, setActiveCategory] = useState<string>('all');
  const [addOpen, setAddOpen] = useState(false);

  const categories = useMemo(() => {
    const categoryMap = new Map<string, SidebarCategory>();
    for (const item of equipment) {
      const id = item.categoryId ?? item.type;
      if (!categoryMap.has(id)) {
        categoryMap.set(id, {
          id,
          name: item.categoryName ?? EQUIPMENT_TYPE_LABELS[item.type],
          slug: item.type,
          color: item.color,
        });
      }
    }
    return [...categoryMap.values()].sort((a, b) => a.name.localeCompare(b.name));
  }, [equipment]);

  const filtered = useMemo(() => {
    return equipment.filter(item => {
      const matchesSearch =
        search === '' ||
        item.name.toLowerCase().includes(search.toLowerCase()) ||
        (item.model?.toLowerCase().includes(search.toLowerCase()) ?? false);
      const matchesCategory = activeCategory === 'all' || (item.categoryId ?? item.type) === activeCategory;
      return matchesSearch && matchesCategory;
    });
  }, [equipment, search, activeCategory]);

  const grouped = useMemo(() => {
    const groups: Record<string, EquipmentItem[]> = {};
    for (const item of filtered) {
      const key = item.categoryId ?? item.type;
      if (!groups[key]) groups[key] = [];
      groups[key].push(item);
    }
    return groups;
  }, [filtered]);

  const sideLabel = activeSide === 'front' ? 'Front' : 'Rear';
  const sideColor = activeSide === 'front' ? '#6ee7b7' : '#fcd34d';

  return (
    <aside className="w-72 border-r bg-sidebar flex flex-col overflow-hidden">
      {projectPicker && (
        <div className="flex-shrink-0 px-4 pt-4 pb-4 border-b">{projectPicker}</div>
      )}
      <div className="flex-shrink-0 px-4 pt-4 pb-3 border-b space-y-3">
        <div>
          <h2 className="font-semibold text-sm">Equipment Library</h2>
          <p className="text-xs mt-0.5" style={{ color: sideColor }}>
            Dragging to <strong>{sideLabel} View</strong>
          </p>
        </div>
        <div className="relative">
          <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
          <Input
            placeholder="Search equipment..."
            value={search}
            onChange={e => setSearch(e.target.value)}
            className="pl-8 h-8 text-xs"
          />
        </div>
        <div className="flex flex-wrap gap-1">
          <button
            onClick={() => setActiveCategory('all')}
            className={cn(
              'px-2 py-0.5 rounded-full text-xs font-medium transition-colors',
              activeCategory === 'all'
                ? 'bg-primary text-primary-foreground'
                : 'bg-muted text-muted-foreground hover:bg-muted/70',
            )}
          >
            All
          </button>
          {categories.map(category => (
            <button
              key={category.id}
              onClick={() => setActiveCategory(activeCategory === category.id ? 'all' : category.id)}
              className={cn(
                'px-2 py-0.5 rounded-full text-xs font-medium transition-colors',
                activeCategory === category.id ? 'text-white' : 'bg-muted text-muted-foreground hover:bg-muted/70',
              )}
              style={activeCategory === category.id ? { backgroundColor: category.color } : {}}
            >
              {category.name}
            </button>
          ))}
        </div>
      </div>

      <ScrollArea className="flex-1">
        <div className="p-3 space-y-4">
          {categories.filter(category => grouped[category.id]?.length).map(category => (
            <div key={category.id}>
              <div className="flex items-center gap-2 mb-1.5">
                <div className="w-2 h-2 rounded-full flex-shrink-0" style={{ backgroundColor: category.color }} />
                <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">
                  {category.name}
                </span>
              </div>
              <div className="space-y-1">
                {grouped[category.id].map(item => (
                  <DraggableEquipment key={item.id} item={item} activeSide={activeSide} showImages={showImages} />
                ))}
              </div>
            </div>
          ))}
          {filtered.length === 0 && (
            <p className="text-xs text-muted-foreground text-center py-8">
              No equipment matches your search.
            </p>
          )}
        </div>
      </ScrollArea>

      <div className="flex-shrink-0 p-3 border-t">
        <Button variant="outline" size="sm" className="w-full" onClick={() => setAddOpen(true)}>
          <Plus className="mr-1.5 h-3.5 w-3.5" />
          Add Custom Equipment
        </Button>
        <AddEquipmentDialog
          open={addOpen}
          onOpenChange={setAddOpen}
          onAdded={() => onEquipmentAdded?.()}
          categories={categories}
        />
      </div>
    </aside>
  );
}
