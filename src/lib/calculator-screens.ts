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
