import type { Screen } from "@/contexts/pixel-map-types";
import type { LedProduct } from "@/services/supabase";
import { getCloudProject, updateCloudProject } from "@/lib/cloud-projects";

export function getScreenProductId(screen: Screen): string | null {
  const sectionProductId = screen.sections.find((s) => s.productId && s.productId !== "custom")?.productId;
  if (sectionProductId) return sectionProductId;
  return screen.selectedProductId && screen.selectedProductId !== "custom" ? screen.selectedProductId : null;
}

export function getScreenSetupNotice(screen: Screen, productId: string | null): string | null {
  if (!productId) return "This screen has no LED product yet. Finish setting it up in the Pixel Map.";
  if (!(screen.dimensions.screenWidth > 0 && screen.dimensions.screenHeight > 0)) {
    return "This screen has no size yet. Finish setting it up in the Pixel Map.";
  }
  return null;
}

export function buildCalculatorTitle(projectName: string, _screenName?: string | null): string {
  return projectName.trim() || "LED Calculator";
}

export interface CalculatorTileMetrics {
  fullWidthTiles: number;
  fullHeightTiles: number;
  effectiveWidthTiles: number;
  effectiveHeightTiles: number;
  effectiveGridWidth: number;
  effectiveGridHeight: number;
  fullTileCount: number;
  halfWidthTileCount: number;
  halfHeightTileCount: number;
  totalTileCount: number;
  halfEquivalentTileCount: number;
  halfTilePieceCount: number;
  hasHalfTiles: boolean;
}

export interface CalculatorTileMetricsInput {
  dimensions?: { screenWidth?: number; screenHeight?: number };
  topHalfTile?: boolean;
  bottomHalfTile?: boolean;
  leftHalfTile?: boolean;
  rightHalfTile?: boolean;
}

export function getCalculatorTileMetrics(
  screen: CalculatorTileMetricsInput | null,
  fallbackWidth: number,
  fallbackHeight: number,
): CalculatorTileMetrics {
  const fullWidthTiles = screen?.dimensions?.screenWidth ?? fallbackWidth;
  const fullHeightTiles = screen?.dimensions?.screenHeight ?? fallbackHeight;
  const leftHalf = screen?.leftHalfTile ? 1 : 0;
  const rightHalf = screen?.rightHalfTile ? 1 : 0;
  const topHalf = screen?.topHalfTile ? 1 : 0;
  const bottomHalf = screen?.bottomHalfTile ? 1 : 0;
  const widthHalfCount = leftHalf + rightHalf;
  const heightHalfCount = topHalf + bottomHalf;
  const effectiveGridWidth = fullWidthTiles + widthHalfCount;
  const effectiveGridHeight = fullHeightTiles + heightHalfCount;
  const effectiveWidthTiles = fullWidthTiles + widthHalfCount * 0.5;
  const effectiveHeightTiles = fullHeightTiles + heightHalfCount * 0.5;
  const fullTileCount = fullWidthTiles * fullHeightTiles;
  const halfWidthTileCount = widthHalfCount * effectiveGridHeight;
  const halfHeightTileCount = heightHalfCount * effectiveGridWidth;
  const totalTileCount = effectiveGridWidth * effectiveGridHeight;
  const halfTilePieceCount = halfWidthTileCount + halfHeightTileCount;
  const halfEquivalentTileCount = effectiveWidthTiles * effectiveHeightTiles - fullTileCount;

  return {
    fullWidthTiles,
    fullHeightTiles,
    effectiveWidthTiles,
    effectiveHeightTiles,
    effectiveGridWidth,
    effectiveGridHeight,
    fullTileCount,
    halfWidthTileCount,
    halfHeightTileCount,
    totalTileCount,
    halfEquivalentTileCount,
    halfTilePieceCount,
    hasHalfTiles: widthHalfCount > 0 || heightHalfCount > 0,
  };
}

export interface TileSpecSource {
  manufacturer: string;
  productName: string;
  pixelPitchMm?: number | null;
  tileWidthPx?: number | null;
  tileHeightPx?: number | null;
  tileWidthMm?: number | null;
  tileHeightMm?: number | null;
  tileWeightKg?: number | null;
}

function trimNum(n: number): string {
  return Number.isInteger(n) ? String(n) : String(Math.round(n * 100) / 100);
}

export function findHalfTileProduct<T extends TileSpecSource & { id?: string; halfTileProductId?: string | null }>(products: T[], full: T, orientation: 'width' | 'height'): T | null {
  const linked = products.find((p) => p.id && p.halfTileProductId && p.id !== full.id && p.halfTileProductId === full.id);
  if (linked) return linked;
  const fullWm = full.tileWidthMm ?? null;
  const fullHm = full.tileHeightMm ?? null;
  if (!fullWm || !fullHm) return null;
  const targetW = orientation === 'width' ? fullWm / 2 : fullWm;
  const targetH = orientation === 'width' ? fullHm : fullHm / 2;
  const close = (a: number, b: number) => Math.abs(a - b) <= 0.5;
  const candidates = products.filter(
    (p) => p !== full
      && p.tileWidthMm != null && p.tileHeightMm != null
      && close(p.tileWidthMm, targetW) && close(p.tileHeightMm, targetH),
  );
  if (candidates.length === 0) return null;
  const score = (p: T) =>
    (p.manufacturer === full.manufacturer ? 0 : 2)
    + ((p.pixelPitchMm ?? null) === (full.pixelPitchMm ?? null) ? 0 : 1);
  return candidates.reduce((best, p) => (score(p) < score(best) ? p : best), candidates[0]);
}

export function formatFullTileSpec(full: TileSpecSource): string {
  return `${trimNum(full.tileWidthMm ?? 0)} x ${trimNum(full.tileHeightMm ?? 0)} mm · ${trimNum(full.tileWidthPx ?? 0)} x ${trimNum(full.tileHeightPx ?? 0)} px · ${trimNum(full.tileWeightKg ?? 0)} kg`;
}

export function formatHalfTileSpec(full: TileSpecSource, orientation: 'width' | 'height', half?: TileSpecSource | null): string {
  const isWidth = orientation === 'width';
  const wMm = isWidth ? (half?.tileWidthMm ?? (full.tileWidthMm ?? 0) / 2) : (half?.tileWidthMm ?? full.tileWidthMm ?? 0);
  const hMm = isWidth ? (half?.tileHeightMm ?? full.tileHeightMm ?? 0) : (half?.tileHeightMm ?? (full.tileHeightMm ?? 0) / 2);
  const wPx = isWidth ? (half?.tileWidthPx ?? (full.tileWidthPx ?? 0) / 2) : (half?.tileWidthPx ?? full.tileWidthPx ?? 0);
  const hPx = isWidth ? (half?.tileHeightPx ?? full.tileHeightPx ?? 0) : (half?.tileHeightPx ?? (full.tileHeightPx ?? 0) / 2);
  const kg = half?.tileWeightKg ?? (full.tileWeightKg ?? 0) / 2;
  return `${trimNum(wMm)} x ${trimNum(hMm)} mm · ${trimNum(wPx)} x ${trimNum(hPx)} px · ${trimNum(kg)} kg`;
}

export async function saveScreenProductToProject(
  projectId: string,
  screenId: string,
  product: LedProduct | null
): Promise<{ success: boolean; error: string | null }> {
  const { data, error } = await getCloudProject(projectId);
  if (error) return { success: false, error };
  if (!data) return { success: false, error: "This project no longer exists." };

  const screenExists = data.projectData.screens.some((s) => s.id === screenId);
  if (!screenExists) return { success: false, error: "This screen no longer exists in the project." };

  const screens = data.projectData.screens.map((s) => {
    if (s.id !== screenId) return s;
    if (!product) return { ...s, selectedProductId: null };
    return {
      ...s,
      selectedProductId: product.id,
      sections: s.sections.map((section) => ({
        ...section,
        productId: product.id,
        tileWidthPx: product.tileWidthPx,
        tileHeightPx: product.tileHeightPx,
        tileWidthMm: product.tileWidthMm ?? 0,
        tileHeightMm: product.tileHeightMm ?? 0,
      })),
    };
  });
  return updateCloudProject(projectId, data.projectName, { ...data.projectData, screens });
}
