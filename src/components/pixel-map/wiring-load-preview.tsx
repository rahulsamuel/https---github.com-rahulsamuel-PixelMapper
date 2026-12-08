"use client";

import { useMemo } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Zap, GitBranch, Trash2, Pencil, GripVertical } from "lucide-react";
import { usePixelMap } from "@/contexts/pixel-map-context";
import type { FreehandPath, LedProduct as ContextLedProduct } from "@/contexts/pixel-map-types";

interface PathLoad {
  path: FreehandPath;
  tileCount: number;
  loadWatts: number;
  products: string[];
}

const wattsFor = (product: ContextLedProduct | null | undefined): number => {
  if (!product) return 0;
  const avg = product.avgWattsPerTile;
  const per = product.wattsPerTile;
  const avgNum = typeof avg === 'number' ? avg : Number(avg);
  const perNum = typeof per === 'number' ? per : Number(per);
  const avgOk = Number.isFinite(avgNum) && avgNum > 0;
  const perOk = Number.isFinite(perNum) && perNum > 0;
  if (avgOk) return avgNum;
  if (perOk) return perNum;
  return 0;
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
  } = usePixelMap();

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

  const wattsForTile = (index: number): number => wattsFor(productByTileIndex.get(index));

  const dataPaths = freehandPaths.filter(p => p.kind === 'data');
  const powerPaths = freehandPaths.filter(p => p.kind === 'power');

  const dataLoads: PathLoad[] = useMemo(() => dataPaths.map(path => {
    let count = 0;
    const productNames = new Set<string>();
    for (const tileId of path.tileIds) {
      const index = tiles.findIndex(t => t.id === tileId);
      if (index === -1 || tiles[index].deleted) continue;
      count++;
      const product = productByTileIndex.get(index);
      if (product?.productName) productNames.add(product.productName);
    }
    return { path, tileCount: count, loadWatts: 0, products: Array.from(productNames) };
  }), [dataPaths, tiles, productByTileIndex]);

  const powerLoads: PathLoad[] = useMemo(() => powerPaths.map(path => {
    let count = 0;
    let watts = 0;
    const productNames = new Set<string>();
    for (const tileId of path.tileIds) {
      const index = tiles.findIndex(t => t.id === tileId);
      if (index === -1 || tiles[index].deleted) continue;
      count++;
      watts += wattsForTile(index);
      const product = productByTileIndex.get(index);
      if (product?.productName) productNames.add(product.productName);
    }
    return { path, tileCount: count, loadWatts: watts, products: Array.from(productNames) };
  }), [powerPaths, tiles, productByTileIndex]);

  const totalWatts = powerLoads.reduce((sum, l) => sum + l.loadWatts, 0);
  const totalDataTiles = dataLoads.reduce((sum, l) => sum + l.tileCount, 0);
  const totalPowerTiles = powerLoads.reduce((sum, l) => sum + l.tileCount, 0);

  const hasAny = freehandPaths.length > 0;

  const renderPathRow = (load: PathLoad) => {
    const isHighlighted = highlightedFreehandPathIds.includes(load.path.id);
    return (
      <div
        key={load.path.id}
        className={`flex items-center gap-2 rounded-md border px-3 py-2 text-sm transition-colors cursor-pointer hover:bg-muted/50 ${isHighlighted ? 'border-primary bg-primary/5' : ''}`}
        onClick={() => setHighlightedFreehandPathIds(ids => ids.includes(load.path.id) ? ids.filter(id => id !== load.path.id) : [load.path.id])}
      >
        <GripVertical className="size-3.5 text-muted-foreground shrink-0" />
        <Badge variant="outline" className={`shrink-0 font-medium ${TILE_KIND_COLORS[load.path.kind]}`}>
          {load.path.label}
        </Badge>
        <span className="text-muted-foreground shrink-0">{load.tileCount} tiles</span>
        {load.path.kind === 'power' && (
          <span className="font-medium shrink-0">{load.loadWatts > 0 ? `${Math.round(load.loadWatts)} W` : '—'}</span>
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
            onClick={(e) => { e.stopPropagation(); const name = window.prompt('New label', load.path.label); if (name && name.trim()) updateFreehandPath(load.path.id, { label: name.trim() }); }}
          >
            <Pencil className="size-3.5" />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            className="size-7 text-destructive hover:text-destructive"
            onClick={(e) => { e.stopPropagation(); if (window.confirm(`Remove ${load.path.label}?`)) removeFreehandPath(load.path.id); }}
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
              {totalWatts > 0 && ` · ${Math.round(totalWatts)} W across power circuits`}
            </span>
          )}
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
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
            Use the &ldquo;Data (Draw)&rdquo; or &ldquo;Power (Draw)&rdquo; tools on the Wiring Diagram tab to drag a path across tiles. Each drag becomes one line or circuit and shows its load here.
          </p>
        )}
      </CardContent>
    </Card>
  );
}
