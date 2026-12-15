"use client";

import { useEffect, useMemo, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Zap, GitBranch, Trash2, Pencil, GripVertical, Link2 } from "lucide-react";
import { usePixelMap } from "@/contexts/pixel-map-context";
import { freehandDefaultColor } from "@/contexts/pixel-map-types";
import { getMaxWattsPerTile } from "@/lib/led-power";
import { loadPowerDataSettings } from "@/lib/project-tab-saves";
import { getCachedProcessors, setCachedProcessors } from "@/lib/data-cache";
import { getProcessorsAction } from "@/app/power-data/actions";
import type { FreehandPath, LedProduct as ContextLedProduct } from "@/contexts/pixel-map-types";

interface PathLoad {
  path: FreehandPath;
  tileCount: number;
  loadWatts: number;
  ampsAt120: number;
  ampsAt208: number;
  products: string[];
  pixelCount: number;
  capacityPercent: number | null;
}

// Power circuits are sized for worst-case load, so this uses the product's
// maximum watts-per-tile figure; the average is a running-load metric.
const maxWattsFor = (product: ContextLedProduct | null | undefined): number => {
  if (!product) return 0;
  return getMaxWattsPerTile({
    wattsPerTile: Number(product.wattsPerTile ?? 0),
    maxPowerWPerSqm: product.maxPowerWPerSqm,
    tileWidthMm: Number(product.tileWidthMm ?? 0),
    tileHeightMm: Number(product.tileHeightMm ?? 0),
  });
};

const TILE_KIND_COLORS: Record<'data' | 'power', string> = {
  data: 'bg-blue-500/15 text-blue-700 dark:text-blue-300 border-blue-500/30',
  power: 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30',
};

export function WiringLoadPreview() {
  const {
    freehandPaths,
    removeFreehandPath,
    updateFreehandPath,
    clearFreehandPaths,
    setHighlightedFreehandPathIds,
    highlightedFreehandPathIds,
    tiles,
    products,
    sections,
    currentScreen,
    selectedProductId,
    activeTool,
    activeProjectId,
  } = usePixelMap();

  const [pixelsPerDataPort, setPixelsPerDataPort] = useState<number | null>(null);

  useEffect(() => {
    let cancelled = false;

    const loadCapacity = async () => {
      const saved = activeProjectId
        ? (await loadPowerDataSettings(activeProjectId, currentScreen.id)).data
        : null;
      const processorId = saved?.processorId ?? window.localStorage.getItem('power-data:selectedProcessorId') ?? '';
      const refreshRate = Number(saved?.refreshRate ?? window.localStorage.getItem('power-data:refreshRate') ?? 60);
      const bitDepth = Number(saved?.bitDepth ?? window.localStorage.getItem('power-data:bitDepth') ?? 8);
      if (!processorId) {
        if (!cancelled) setPixelsPerDataPort(null);
        return;
      }

      let processors = getCachedProcessors();
      if (!processors) {
        const result = await getProcessorsAction();
        processors = result.data ?? [];
        if (processors.length > 0) setCachedProcessors('default', processors);
      }
      const processor = processors.find(item => item.id === processorId);
      const baseRefreshRate = Number(processor?.baseRefreshRateHz) || 60;
      const rawPixelsPerPort = Number(processor?.pixelsPerPort) || 0;
      const capacity = rawPixelsPerPort > 0 && refreshRate > 0 && bitDepth > 0
        ? Math.floor(rawPixelsPerPort * (baseRefreshRate / refreshRate) * (8 / bitDepth))
        : null;
      if (!cancelled) setPixelsPerDataPort(capacity);
    };

    loadCapacity();
    return () => { cancelled = true; };
  }, [activeProjectId, currentScreen.id]);

  // Resolve per-tile product (tile.productId -> section productId -> screen default)
  const productByTileIndex = useMemo(() => {
    const map = new Map<number, ContextLedProduct | null>();
    const sectionByRange: { start: number; end: number; productId: string }[] = [];
    let offset = 0;
    for (const section of sections) {
      const start = offset;
      const end = offset + section.columnCount * (currentScreen.dimensions.screenHeight) - 1;
      sectionByRange.push({ start, end, productId: section.productId });
      offset += section.columnCount * currentScreen.dimensions.screenHeight;
    }
    for (let i = 0; i < tiles.length; i++) {
      const tile = tiles[i];
      const pid = tile.productId
        ?? sectionByRange.find(r => i >= r.start && i <= r.end)?.productId
        ?? selectedProductId
        ?? null;
      map.set(i, pid ? products.find(p => p.id === pid) ?? null : null);
    }
    return map;
  }, [tiles, sections, currentScreen.dimensions.screenHeight, products, selectedProductId]);

  const dataPaths = freehandPaths.filter(p => p.kind === 'data');
  const powerPaths = freehandPaths.filter(p => p.kind === 'power');

  const computeLoad = (path: FreehandPath): PathLoad => {
    let count = 0;
    let watts = 0;
    let pixelCount = 0;
    const productNames = new Set<string>();
    for (const tileId of path.tileIds) {
      const index = tiles.findIndex(t => t.id === tileId);
      if (index === -1 || tiles[index].deleted) continue;
      count++;
      const product = productByTileIndex.get(index);
      if (path.kind === 'power') watts += maxWattsFor(product);
      if (path.kind === 'data' && product) {
        pixelCount += (Number(product.tileWidthPx) || 0) * (Number(product.tileHeightPx) || 0);
      }
      if (product?.productName) productNames.add(product.productName);
    }
    return {
      path,
      tileCount: count,
      loadWatts: watts,
      ampsAt120: watts > 0 ? watts / 120 : 0,
      ampsAt208: watts > 0 ? watts / 208 : 0,
      products: Array.from(productNames),
      pixelCount,
      capacityPercent: path.kind === 'data' && pixelsPerDataPort && pixelsPerDataPort > 0
        ? (pixelCount / pixelsPerDataPort) * 100
        : null,
    };
  };

  const dataLoads = useMemo(() => dataPaths.map(computeLoad), [dataPaths, tiles, productByTileIndex, pixelsPerDataPort]);
  const powerLoads = useMemo(() => powerPaths.map(computeLoad), [powerPaths, tiles, productByTileIndex, pixelsPerDataPort]);

  const totalWatts = powerLoads.reduce((sum, l) => sum + l.loadWatts, 0);
  const totalAmps120 = powerLoads.reduce((sum, l) => sum + l.ampsAt120, 0);
  const totalAmps208 = powerLoads.reduce((sum, l) => sum + l.ampsAt208, 0);
  const totalDataTiles = dataLoads.reduce((sum, l) => sum + l.tileCount, 0);
  const totalPowerTiles = powerLoads.reduce((sum, l) => sum + l.tileCount, 0);

  const hasAny = freehandPaths.length > 0;
  const canMerge = highlightedFreehandPathIds.length >= 2
    && freehandPaths.filter(p => highlightedFreehandPathIds.includes(p.id)).every(p => p.kind === freehandPaths.find(x => x.id === highlightedFreehandPathIds[0])?.kind);
  const [editingPath, setEditingPath] = useState<FreehandPath | null>(null);
  const [editLabel, setEditLabel] = useState('');
  const [editBackupLabel, setEditBackupLabel] = useState('');
  const [editColor, setEditColor] = useState('#3b82f6');
  const [deletingPath, setDeletingPath] = useState<FreehandPath | null>(null);

  const openEditDialog = (path: FreehandPath) => {
    setEditingPath(path);
    setEditLabel(path.label);
    setEditBackupLabel(path.backupLabel ?? '');
    setEditColor(path.color ?? freehandDefaultColor(path.kind, 0));
  };

  const closeEditDialog = () => setEditingPath(null);

  const saveEditedPath = () => {
    if (!editingPath) return;
    const label = editLabel.trim();
    if (!label) return;
    updateFreehandPath(editingPath.id, {
      label,
      backupLabel: editingPath.kind === 'data' ? editBackupLabel.trim() || undefined : undefined,
      color: editColor,
    });
    closeEditDialog();
  };

  const mergeHighlighted = () => {
    const paths = freehandPaths.filter(p => highlightedFreehandPathIds.includes(p.id));
    if (paths.length < 2) return;
    const kind = paths[0].kind;
    if (!paths.every(p => p.kind === kind)) return;
    const ordered = [...paths].sort((a, b) => {
      const firstA = a.tileIds[0], firstB = b.tileIds[0];
      return tiles.findIndex(t => t.id === firstA) - tiles.findIndex(t => t.id === firstB);
    });
    const mergedTileIds = ordered.flatMap(p => p.tileIds.filter(id => !ordered.some(other => other !== p && other.tileIds.includes(id))));
    const target = ordered[0];
    const label = window.prompt('Name the combined line:', target.label);
    if (label === null) return;
    const finalLabel = label.trim() || target.label;
    const backupLabel = paths.find(p => p.backupLabel)?.backupLabel;
    updateFreehandPath(target.id, { label: finalLabel, backupLabel, tileIds: mergedTileIds });
    paths.slice(1).forEach(p => removeFreehandPath(p.id));
    setHighlightedFreehandPathIds([]);
  };

  const renderPathRow = (load: PathLoad) => {
    const isHighlighted = highlightedFreehandPathIds.includes(load.path.id);
    return (
      <div
        key={load.path.id}
        className={`flex items-center gap-2 rounded-md border px-3 py-2 text-sm transition-colors cursor-pointer hover:bg-muted/50 ${isHighlighted ? 'border-primary bg-primary/5' : ''}`}
        onClick={() => setHighlightedFreehandPathIds(ids => ids.includes(load.path.id) ? ids.filter(id => id !== load.path.id) : [...ids, load.path.id])}
      >
        <GripVertical className="size-3.5 text-muted-foreground shrink-0" />
        <span
          className="size-3 rounded-full border border-black/20 shrink-0"
          style={{ backgroundColor: load.path.color ?? (load.path.kind === 'data' ? '#3b82f6' : '#f59e0b') }}
          aria-hidden="true"
        />
        <Badge variant="outline" className={`shrink-0 font-medium ${TILE_KIND_COLORS[load.path.kind]}`}>
          {load.path.label}
        </Badge>
        <span className="text-muted-foreground shrink-0">{load.tileCount} tiles</span>
        {load.path.kind === 'data' && (
          <span className={`shrink-0 font-medium ${load.capacityPercent !== null && load.capacityPercent > 100 ? 'text-destructive' : 'text-muted-foreground'}`}>
            {load.pixelCount.toLocaleString()} px · {load.capacityPercent !== null ? `${Math.round(load.capacityPercent)}% port capacity` : 'capacity unavailable'}
          </span>
        )}
        {load.path.kind === 'power' && (
          <span className="font-medium shrink-0">
            {load.loadWatts > 0
              ? `${Math.round(load.loadWatts)} W · ${load.ampsAt120.toFixed(1)} A @ 120 V · ${load.ampsAt208.toFixed(1)} A @ 208 V`
              : '—'}
          </span>
        )}
        {load.path.backupLabel && (
          <span className="text-muted-foreground shrink-0">bk: {load.path.backupLabel}</span>
        )}
        {load.products.length > 0 && (
          <span className="text-xs text-muted-foreground truncate hidden md:inline">{load.products.join(', ')}</span>
        )}
        <span className="ml-auto flex items-center gap-1 shrink-0">
          <Button
            variant="ghost"
            size="icon"
            className="size-7"
            onClick={(e) => { e.stopPropagation(); openEditDialog(load.path); }}
          >
            <Pencil className="size-3.5" />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            className="size-7 text-destructive hover:text-destructive"
            onClick={(e) => { e.stopPropagation(); setDeletingPath(load.path); }}
          >
            <Trash2 className="size-3.5" />
          </Button>
        </span>
      </div>
    );
  };

  if (!hasAny && activeTool !== 'freehand-data' && activeTool !== 'freehand-power') return null;

  return (
    <Card className="mt-6 w-full max-w-3xl">
      <CardHeader className="pb-3">
        <CardTitle className="flex items-center gap-2 text-base">
          <Zap className="size-4" />
          Wiring Load Preview
          {hasAny && (
            <span className="ml-auto text-sm font-normal text-muted-foreground">
              Screen total: {totalDataTiles + totalPowerTiles} tiles wired
              {totalWatts > 0 && ` · ${Math.round(totalWatts)} W · ${totalAmps120.toFixed(1)} A @ 120 V · ${totalAmps208.toFixed(1)} A @ 208 V`}
            </span>
          )}
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {canMerge && (
          <div className="flex items-center gap-2 rounded-md border border-primary/30 bg-primary/5 px-3 py-2">
            <Link2 className="size-4 text-primary shrink-0" />
            <span className="text-sm">{highlightedFreehandPathIds.length} selected — combine into one line?</span>
            <Button size="sm" className="ml-auto" onClick={mergeHighlighted}>Combine</Button>
            <Button size="sm" variant="ghost" onClick={() => setHighlightedFreehandPathIds([])}>Cancel</Button>
          </div>
        )}
        {hasAny ? (
          <>
            <div className="space-y-2">
              <div className="flex items-center gap-2 text-sm font-medium">
                <GitBranch className="size-4 text-blue-600" />
                Data lines
                {dataLoads.length > 0 && <span className="text-muted-foreground font-normal">({totalDataTiles} tiles total)</span>}
                {dataLoads.length > 0 && (
                  <Button variant="ghost" size="sm" className="ml-auto h-7 text-xs text-destructive hover:text-destructive" onClick={() => clearFreehandPaths('data')}>
                    Clear all
                  </Button>
                )}
              </div>
              {dataLoads.length === 0 ? (
                <p className="text-sm text-muted-foreground">No drawn data lines yet.</p>
              ) : (
                dataLoads.map(renderPathRow)
              )}
            </div>
            <div className="space-y-2">
              <div className="flex items-center gap-2 text-sm font-medium">
                <Zap className="size-4 text-amber-600" />
                Power circuits
                {powerLoads.length > 0 && <span className="text-muted-foreground font-normal">({totalPowerTiles} tiles · {Math.round(totalWatts)} W total)</span>}
                {powerLoads.length > 0 && (
                  <Button variant="ghost" size="sm" className="ml-auto h-7 text-xs text-destructive hover:text-destructive" onClick={() => clearFreehandPaths('power')}>
                    Clear all
                  </Button>
                )}
              </div>
              {powerLoads.length === 0 ? (
                <p className="text-sm text-muted-foreground">No drawn power circuits yet.</p>
              ) : (
                powerLoads.map(renderPathRow)
              )}
            </div>
          </>
        ) : (
          <p className="text-sm text-muted-foreground">
            Use the &ldquo;Data (Draw)&rdquo; or &ldquo;Power (Draw)&rdquo; tools on the LED Grid tab to drag a path across tiles. Each drag becomes one line or circuit and shows its load here.
          </p>
        )}
      </CardContent>
      <Dialog open={editingPath !== null} onOpenChange={(open) => { if (!open) closeEditDialog(); }}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Edit {editingPath?.kind === 'data' ? 'data line' : 'power circuit'}</DialogTitle>
            <DialogDescription>
              Update the labels used on the wiring diagram and in the wiring preview.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="space-y-2">
              <Label htmlFor="edit-freehand-main-label">
                {editingPath?.kind === 'data' ? 'Main label' : 'Power circuit label'}
              </Label>
              <Input
                id="edit-freehand-main-label"
                autoFocus
                value={editLabel}
                onChange={(event) => setEditLabel(event.target.value)}
                placeholder={editingPath?.kind === 'data' ? 'e.g. A1' : 'e.g. P1'}
              />
            </div>
            {editingPath?.kind === 'data' && (
              <div className="space-y-2">
                <Label htmlFor="edit-freehand-backup-label">Backup label</Label>
                <Input
                  id="edit-freehand-backup-label"
                  value={editBackupLabel}
                  onChange={(event) => setEditBackupLabel(event.target.value)}
                  placeholder="e.g. B1"
                />
              </div>
            )}
            <div className="space-y-2">
              <Label htmlFor="edit-freehand-color">Line color</Label>
              <div className="flex items-center gap-2">
                <input
                  id="edit-freehand-color"
                  type="color"
                  value={editColor}
                  onChange={(event) => setEditColor(event.target.value)}
                  className="h-8 w-10 cursor-pointer rounded border border-input bg-transparent p-0.5"
                />
                <span className="text-sm text-muted-foreground">
                  Used for the arrow line and its label badge on the wiring diagram.
                </span>
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={closeEditDialog}>Cancel</Button>
            <Button onClick={saveEditedPath} disabled={!editLabel.trim()}>Save changes</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      <AlertDialog open={deletingPath !== null} onOpenChange={(open) => { if (!open) setDeletingPath(null); }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Remove {deletingPath?.kind === 'data' ? 'data line' : 'power circuit'}?</AlertDialogTitle>
            <AlertDialogDescription>
              {deletingPath
                ? `"${deletingPath.label}" will be removed from the wiring diagram along with its labels. This cannot be undone.`
                : 'This line will be removed from the wiring diagram.'}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-white hover:bg-destructive/90"
              onClick={() => {
                if (deletingPath) removeFreehandPath(deletingPath.id);
                setDeletingPath(null);
              }}
            >
              Delete line
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Card>
  );
}
