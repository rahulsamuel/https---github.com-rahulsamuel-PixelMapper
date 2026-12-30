import type { Screen, ScreenSection, Tile } from "@/contexts/pixel-map-types";
import { computeGridLayout, type GridLayout } from "@/components/pixel-map/canvas-grid-renderer";
import { isColorDark } from "@/lib/utils";
import { getPathOrder } from "@/lib/wiring";

export interface PaintPixelMapResult {
  canvas: HTMLCanvasElement;
  totalGridPixelWidth: number;
  totalGridPixelHeight: number;
}

const MAX_TEXTURE_SIZE = 2048;

function getTileBgColor(
  tile: Tile,
  x: number,
  y: number,
  tileColor: string,
  tileColorTwo: string,
  onOffMode: boolean,
): string {
  if (onOffMode) return tile.deleted ? "#000000" : "#FFFFFF";
  if (tile.deleted) return "#000000";
  if (tile.color) return tile.color;
  return (x + y) % 2 === 0 ? tileColor : tileColorTwo;
}

function formatFractionalInch(inches: number): string {
  const whole = Math.floor(inches);
  const frac = inches - whole;
  const denominators = [2, 4, 8, 16, 32];
  let bestNumerator = 0;
  let bestDenominator = 1;
  let bestDiff = frac;
  for (const denom of denominators) {
    const numerator = Math.round(frac * denom);
    const diff = Math.abs(frac - numerator / denom);
    if (diff < bestDiff) {
      bestDiff = diff;
      bestNumerator = numerator;
      bestDenominator = denom;
    }
  }
  if (bestNumerator === 0) return `${whole}`;
  const gcf = (a: number, b: number): number => (b === 0 ? a : gcf(b, a % b));
  const divisor = gcf(bestNumerator, bestDenominator);
  return `${bestNumerator / divisor}/${bestDenominator / divisor}`;
}

function formatDimensionLabel(mm: number, unit: Screen["dimensionUnit"], tiles: number): string {
  switch (unit) {
    case "mm": return `${Math.round(mm)}mm`;
    case "meters": return `${(mm / 1000).toFixed(3)}m`;
    case "inches": return `${(mm / 25.4).toFixed(2)}"`;
    case "decimal-feet": return `${(mm / 304.8).toFixed(2)}ft`;
    case "feet-inches": {
      const totalInches = mm / 25.4;
      const feet = Math.floor(totalInches / 12);
      return `${feet}' ${formatFractionalInch(totalInches - feet * 12)}"`;
    }
    case "tiles": return `${tiles} tiles`;
    default: {
      const totalInches = mm / 25.4;
      const feet = Math.floor(totalInches / 12);
      return `${feet}' ${formatFractionalInch(totalInches - feet * 12)}" / ${Math.round(mm)}mm`;
    }
  }
}

function computeLabels(screen: Screen, effectiveWidth: number, effectiveHeight: number): string[] {
  const totalTiles = screen.tiles.length;
  if (totalTiles <= 0) return [];
  const labels = Array<string>(totalTiles).fill("");
  const startNumber = screen.labelStartNumber || 1;
  const hasSections = screen.sections.length > 0;

  if (hasSections) {
    let tileOffset = 0;
    let colOffset = 0;
    for (const section of screen.sections) {
      for (let localIndex = 0; localIndex < section.columnCount * effectiveHeight; localIndex++) {
        const index = tileOffset + localIndex;
        const tile = screen.tiles[index];
        if (!tile || tile.deleted) continue;
        const x = localIndex % section.columnCount;
        const y = Math.floor(localIndex / section.columnCount);
        if (screen.labelFormat === "sequential") {
          labels[index] = String(index + startNumber);
        } else if (screen.labelFormat === "dmx-style") {
          const universeSize = 170;
          const dmxIndex = index + startNumber - 1;
          const universe = String.fromCharCode("A".charCodeAt(0) + Math.floor(dmxIndex / universeSize));
          labels[index] = `${universe}${(dmxIndex % universeSize) + 1}`;
        } else if (screen.labelFormat === "row-col") {
          labels[index] = `${y + startNumber}-${x + 1 + colOffset}`;
        } else if (screen.labelFormat === "row-letter-col-number") {
          labels[index] = `${String.fromCharCode("A".charCodeAt(0) + y + startNumber - 1)}${x + 1 + colOffset}`;
        }
      }
      tileOffset += section.columnCount * effectiveHeight;
      colOffset += section.columnCount;
    }
    return labels;
  }

  if (screen.labelFormat === "sequential" || screen.labelFormat === "dmx-style") {
    const activeTileIndices = screen.tiles.map((_, i) => i).filter(i => !screen.tiles[i].deleted);
    const pathOrder = getPathOrder(activeTileIndices, screen.wiringPattern, effectiveWidth, effectiveHeight);
    pathOrder.forEach((originalIndex, pathIndex) => {
      if (screen.labelFormat === "sequential") {
        labels[originalIndex] = String(pathIndex + startNumber);
      } else {
        const universeSize = 170;
        const dmxIndex = pathIndex + startNumber - 1;
        const universe = String.fromCharCode("A".charCodeAt(0) + Math.floor(dmxIndex / universeSize));
        labels[originalIndex] = `${universe}${(dmxIndex % universeSize) + 1}`;
      }
    });
  } else if (screen.labelFormat !== "none") {
    for (let i = 0; i < totalTiles; i++) {
      if (screen.tiles[i] && !screen.tiles[i].deleted) {
        const x = i % effectiveWidth;
        const y = Math.floor(i / effectiveWidth);
        if (screen.labelFormat === "row-col") {
          labels[i] = `${y + startNumber}-${x + 1}`;
        } else if (screen.labelFormat === "row-letter-col-number") {
          labels[i] = `${String.fromCharCode("A".charCodeAt(0) + y + startNumber - 1)}${x + 1}`;
        }
      }
    }
  }
  return labels;
}

function drawTileLabel(
  ctx: CanvasRenderingContext2D,
  text: string,
  drawX: number,
  drawY: number,
  w: number,
  h: number,
  fontSize: number,
  color: string,
  position: string,
) {
  ctx.font = `bold ${fontSize}px sans-serif`;
  let textX = drawX + w / 2;
  let textY = drawY + h / 2;
  switch (position) {
    case "top-left": ctx.textAlign = "left"; ctx.textBaseline = "top"; textX = drawX + 8; textY = drawY + 4; break;
    case "top-center": ctx.textAlign = "center"; ctx.textBaseline = "top"; textY = drawY + 4; break;
    case "top-right": ctx.textAlign = "right"; ctx.textBaseline = "top"; textX = drawX + w - 8; textY = drawY + 4; break;
    case "bottom-left": ctx.textAlign = "left"; ctx.textBaseline = "bottom"; textX = drawX + 8; textY = drawY + h - 4; break;
    case "bottom-center": ctx.textAlign = "center"; ctx.textBaseline = "bottom"; textY = drawY + h - 4; break;
    case "bottom-right": ctx.textAlign = "right"; ctx.textBaseline = "bottom"; textX = drawX + w - 8; textY = drawY + h - 4; break;
    default: ctx.textAlign = "center"; ctx.textBaseline = "middle";
  }
  ctx.fillText(text, textX, textY);
}

function drawDimensionOverlay(
  ctx: CanvasRenderingContext2D,
  gridWidth: number,
  gridHeight: number,
  widthLabel: string,
  heightLabel: string,
  fontSize: number,
  color: string,
) {
  const padding = fontSize * 1.5;
  const arrowSize = Math.max(6, fontSize * 0.4);
  ctx.save();
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = 2;
  ctx.font = `bold ${fontSize}px sans-serif`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";

  // width arrow along the bottom
  ctx.beginPath();
  ctx.moveTo(0, gridHeight);
  ctx.lineTo(0, gridHeight - padding - arrowSize);
  ctx.moveTo(gridWidth, gridHeight);
  ctx.lineTo(gridWidth, gridHeight - padding - arrowSize);
  ctx.moveTo(arrowSize, gridHeight - padding);
  ctx.lineTo(gridWidth - arrowSize, gridHeight - padding);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(0, gridHeight - padding);
  ctx.lineTo(arrowSize, gridHeight - padding - arrowSize / 2);
  ctx.lineTo(arrowSize, gridHeight - padding + arrowSize / 2);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(gridWidth, gridHeight - padding);
  ctx.lineTo(gridWidth - arrowSize, gridHeight - padding - arrowSize / 2);
  ctx.lineTo(gridWidth - arrowSize, gridHeight - padding + arrowSize / 2);
  ctx.closePath();
  ctx.fill();
  if (widthLabel) ctx.fillText(widthLabel, gridWidth / 2, gridHeight - padding - fontSize * 0.7);

  // height arrow along the right
  if (heightLabel) {
    ctx.beginPath();
    ctx.moveTo(gridWidth, 0);
    ctx.lineTo(gridWidth - padding - arrowSize, 0);
    ctx.moveTo(gridWidth, gridHeight);
    ctx.lineTo(gridWidth - padding - arrowSize, gridHeight);
    ctx.moveTo(gridWidth - padding, arrowSize);
    ctx.lineTo(gridWidth - padding, gridHeight - arrowSize);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(gridWidth - padding, 0);
    ctx.lineTo(gridWidth - padding - arrowSize / 2, arrowSize);
    ctx.lineTo(gridWidth - padding + arrowSize / 2, arrowSize);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(gridWidth - padding, gridHeight);
    ctx.lineTo(gridWidth - padding - arrowSize / 2, gridHeight - arrowSize);
    ctx.lineTo(gridWidth - padding + arrowSize / 2, gridHeight - arrowSize);
    ctx.closePath();
    ctx.fill();
    ctx.save();
    ctx.translate(gridWidth - padding - fontSize * 0.7, gridHeight / 2);
    ctx.rotate(-Math.PI / 2);
    ctx.fillText(heightLabel, 0, 0);
    ctx.restore();
  }
  ctx.restore();
}

function drawTextOverlay(
  ctx: CanvasRenderingContext2D,
  overlay: NonNullable<Screen["textOverlays"]>[number],
  averageBgColor: string,
) {
  if (!overlay.text) return;
  ctx.save();
  ctx.translate(overlay.x, overlay.y);
  ctx.translate(overlay.fontSize / 2, overlay.fontSize / 2);
  ctx.rotate((overlay.rotation * Math.PI) / 180);
  ctx.translate(-overlay.fontSize / 2, -overlay.fontSize / 2);
  ctx.font = `bold ${overlay.fontSize}px sans-serif`;
  ctx.textBaseline = "top";
  ctx.textAlign = "left";
  if (overlay.showBackground) {
    const textWidth = ctx.measureText(overlay.text).width;
    ctx.fillStyle = overlay.backgroundColor;
    ctx.fillRect(-4, -4, textWidth + 16, overlay.fontSize + 8);
  }
  ctx.fillStyle = overlay.colorMode === "auto"
    ? (isColorDark(averageBgColor) ? "#FFFFFF" : "#000000")
    : overlay.color;
  ctx.fillText(overlay.text, 4, 0);
  ctx.restore();
}

export function paintPixelMapTexture(
  screen: Screen,
  onLogoDrawn?: () => void,
): PaintPixelMapResult | null {
  const { dimensions, tiles, sections } = screen;
  if (!tiles.length || dimensions.screenWidth <= 0 || dimensions.screenHeight <= 0) return null;

  const hasSections = sections.length > 0;
  const effectiveScreenWidth =
    dimensions.screenWidth + (screen.leftHalfTile ? 1 : 0) + (screen.rightHalfTile ? 1 : 0);
  const effectiveScreenHeight =
    dimensions.screenHeight + (screen.topHalfTile ? 1 : 0) + (screen.bottomHalfTile ? 1 : 0);

  const layout: GridLayout = computeGridLayout(
    screen,
    sections as ScreenSection[],
    effectiveScreenWidth,
    effectiveScreenHeight,
    hasSections,
  );
  const gridW = layout.totalGridPixelWidth;
  const gridH = layout.totalGridPixelHeight;
  if (gridW <= 0 || gridH <= 0) return null;

  const scale = Math.min(1, MAX_TEXTURE_SIZE / Math.max(gridW, gridH));

  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(gridW * scale));
  canvas.height = Math.max(1, Math.round(gridH * scale));
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;

  ctx.fillStyle = "#0a0a0a";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.save();
  ctx.scale(scale, scale);

  const labels = screen.showLabels ? computeLabels(screen, effectiveScreenWidth, effectiveScreenHeight) : [];

  const drawTile = (
    tile: Tile | undefined,
    index: number,
    gx: number,
    gy: number,
    drawX: number,
    drawY: number,
    w: number,
    h: number,
  ) => {
    if (!tile) return;
    if (tile.deleted) {
      ctx.fillStyle = "#000000";
      ctx.fillRect(drawX, drawY, w, h);
      return;
    }
    const bgColor = getTileBgColor(tile, gx, gy, screen.tileColor, screen.tileColorTwo, screen.onOffMode);

    if (screen.randomizeModuleColors) {
      const numModulesX = Math.max(1, Math.floor(w / dimensions.moduleWidth));
      const numModulesY = Math.max(1, Math.floor(h / dimensions.moduleHeight));
      const modW = w / numModulesX;
      const modH = h / numModulesY;
      for (let my = 0; my < numModulesY; my++) {
        for (let mx = 0; mx < numModulesX; mx++) {
          const mi = my * numModulesX + mx;
          const modColor = screen.moduleColors[index]?.[mi] ?? bgColor;
          ctx.fillStyle = screen.alternatingPixels ? bgColor : modColor;
          ctx.fillRect(drawX + mx * modW, drawY + my * modH, modW, modH);
          if (screen.showModules) {
            ctx.strokeStyle = screen.moduleBorderColor;
            ctx.lineWidth = 1;
            ctx.strokeRect(drawX + mx * modW, drawY + my * modH, modW, modH);
          }
        }
      }
      if (screen.alternatingPixels) {
        // approximate the 1px checker with a fill pattern over the tile
        const patternCanvas = document.createElement("canvas");
        patternCanvas.width = 2;
        patternCanvas.height = 2;
        const pctx = patternCanvas.getContext("2d");
        if (pctx) {
          pctx.fillStyle = "#000000";
          pctx.fillRect(1, 0, 1, 1);
          pctx.fillRect(0, 1, 1, 1);
          const pattern = ctx.createPattern(patternCanvas, "repeat");
          if (pattern) {
            ctx.fillStyle = pattern;
            ctx.fillRect(drawX, drawY, w, h);
          }
        }
      }
    } else {
      ctx.fillStyle = bgColor;
      ctx.fillRect(drawX, drawY, w, h);
      if (screen.alternatingPixels) {
        const patternCanvas = document.createElement("canvas");
        patternCanvas.width = 2;
        patternCanvas.height = 2;
        const pctx = patternCanvas.getContext("2d");
        if (pctx) {
          pctx.fillStyle = "#000000";
          pctx.fillRect(1, 0, 1, 1);
          pctx.fillRect(0, 1, 1, 1);
          const pattern = ctx.createPattern(patternCanvas, "repeat");
          if (pattern) {
            ctx.fillStyle = pattern;
            ctx.fillRect(drawX, drawY, w, h);
          }
        }
      }
      if (screen.showModules) {
        const numModulesX = Math.max(1, Math.floor(w / dimensions.moduleWidth));
        const numModulesY = Math.max(1, Math.floor(h / dimensions.moduleHeight));
        const modW = w / numModulesX;
        const modH = h / numModulesY;
        ctx.strokeStyle = screen.moduleBorderColor;
        ctx.lineWidth = 1;
        for (let my = 0; my < numModulesY; my++) {
          for (let mx = 0; mx < numModulesX; mx++) {
            ctx.strokeRect(drawX + mx * modW, drawY + my * modH, modW, modH);
          }
        }
      }
    }

    if (screen.borderWidth > 0) {
      ctx.strokeStyle = screen.borderColor;
      ctx.lineWidth = screen.borderWidth;
      const half = screen.borderWidth / 2;
      ctx.strokeRect(drawX + half, drawY + half, w - screen.borderWidth, h - screen.borderWidth);
    }

    if (screen.showLabels && labels[index]) {
      const labelColor = screen.labelColorMode === "auto"
        ? (isColorDark(bgColor) ? "#FFFFFF" : "#000000")
        : screen.labelColor;
      ctx.fillStyle = labelColor;
      drawTileLabel(ctx, labels[index], drawX, drawY, w, h, screen.labelFontSize, labelColor, screen.labelPosition);
    }
  };

  if (hasSections) {
    let tileOffset = 0;
    let globalColOffset = 0;
    for (let si = 0; si < sections.length; si++) {
      const section = sections[si];
      const isFirstSection = si === 0;
      const isLastSection = si === sections.length - 1;
      const sectionColumns =
        section.columnCount +
        (isFirstSection && screen.leftHalfTile ? 1 : 0) +
        (isLastSection && screen.rightHalfTile ? 1 : 0);
      const sectionX = layout.sectionPixelXOffsets[si] ?? 0;
      for (let y = 0; y < effectiveScreenHeight; y++) {
        const isTopHalf = screen.topHalfTile && y === 0;
        const isBottomHalf = screen.bottomHalfTile && y === effectiveScreenHeight - 1;
        const rowH = (isTopHalf || isBottomHalf) ? section.tileHeightPx / 2 : section.tileHeightPx;
        const rowY = layout.sectionRowPixelOffsets[y] ?? 0;
        let columnX = sectionX;
        for (let x = 0; x < sectionColumns; x++) {
          const isLeftHalf = isFirstSection && screen.leftHalfTile && x === 0;
          const isRightHalf = isLastSection && screen.rightHalfTile && x === sectionColumns - 1;
          const colW = (isLeftHalf || isRightHalf) ? section.tileWidthPx / 2 : section.tileWidthPx;
          const index = tileOffset + y * sectionColumns + x;
          drawTile(tiles[index], index, globalColOffset + x, y, columnX, rowY, colW, rowH);
          columnX += colW;
        }
      }
      tileOffset += sectionColumns * effectiveScreenHeight;
      globalColOffset += sectionColumns;
    }
  } else {
    for (let y = 0; y < effectiveScreenHeight; y++) {
      const isTopHalf = screen.topHalfTile && y === 0;
      const isBottomHalf = screen.bottomHalfTile && y === effectiveScreenHeight - 1;
      const rowH = (isTopHalf || isBottomHalf) ? dimensions.tileHeight / 2 : dimensions.tileHeight;
      const rowY = layout.rowPixelOffsets[y] ?? 0;
      for (let x = 0; x < effectiveScreenWidth; x++) {
        const isLeftHalf = screen.leftHalfTile && x === 0;
        const isRightHalf = screen.rightHalfTile && x === effectiveScreenWidth - 1;
        const colW = (isLeftHalf || isRightHalf) ? dimensions.tileWidth / 2 : dimensions.tileWidth;
        const colX = layout.columnPixelOffsets[x] ?? 0;
        const index = y * effectiveScreenWidth + x;
        drawTile(tiles[index], index, x, y, colX, rowY, colW, rowH);
      }
    }
  }

  // Average background color for auto-contrast overlays (same rule as the grid view)
  const activeTiles = tiles.filter(t => !t.deleted);
  const averageBgColor = activeTiles.length === 0 ? screen.tileColor : (tiles[0]?.color || screen.tileColor);

  if (screen.showScreenName) {
    const fs = screen.screenNameLabelFontSize;
    ctx.font = `bold ${fs}px sans-serif`;
    ctx.fillStyle = screen.screenNameLabelColorMode === "auto"
      ? (isColorDark(averageBgColor) ? "#FFFFFF" : "#000000")
      : screen.screenNameLabelColor;
    const inset = 16;
    ctx.textBaseline = "top";
    switch (screen.screenNameLabelPosition) {
      case "top-left": ctx.textAlign = "left"; ctx.fillText(screen.name, inset, inset); break;
      case "top-right": ctx.textAlign = "right"; ctx.fillText(screen.name, gridW - inset, inset); break;
      case "bottom-left": ctx.textAlign = "left"; ctx.textBaseline = "bottom"; ctx.fillText(screen.name, inset, gridH - inset); break;
      case "bottom-right": ctx.textAlign = "right"; ctx.textBaseline = "bottom"; ctx.fillText(screen.name, gridW - inset, gridH - inset); break;
      default: {
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(screen.name, gridW / 2, gridH / 2);
      }
    }
  }

  if (screen.showResolution) {
    const resolutionText = `Pixel: ${gridW} x ${gridH}`;
    const maxByWidth = Math.floor((gridW - 32) / (resolutionText.length * 0.55));
    const fs = Math.max(8, Math.min(screen.resolutionLabelFontSize, maxByWidth, Math.floor(gridH * 0.9)));
    ctx.font = `bold ${fs}px sans-serif`;
    ctx.fillStyle = screen.resolutionLabelColorMode === "auto"
      ? (isColorDark(averageBgColor) ? "#FFFFFF" : "#000000")
      : screen.resolutionLabelColor;
    const inset = 16;
    ctx.textBaseline = "top";
    const pos = screen.resolutionLabelPosition;
    if (pos === "center") {
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(resolutionText, gridW / 2, gridH / 2);
    } else {
      ctx.textAlign = pos.endsWith("left") ? "left" : pos.endsWith("right") ? "right" : "center";
      const cx = pos.endsWith("left") ? inset : pos.endsWith("right") ? gridW - inset : gridW / 2;
      const cy = pos.startsWith("top") ? inset : pos.startsWith("bottom") ? gridH - inset : gridH / 2;
      ctx.textBaseline = pos.startsWith("top") ? "top" : pos.startsWith("bottom") ? "bottom" : "middle";
      ctx.fillText(resolutionText, cx, cy);
    }
  }

  if (screen.showDimensions) {
    const hasSectionsForDim = sections.length > 0;
    const effectiveScreenWidthFromSections = hasSectionsForDim
      ? sections.reduce((sum, s) => sum + s.columnCount, 0)
      : effectiveScreenWidth;
    const tileWmm = hasSectionsForDim
      ? sections.reduce((sum, s) => sum + (s.tileWidthMm || 0) * s.columnCount, 0) / Math.max(1, effectiveScreenWidthFromSections)
      : screen.customTileWidthMm || 0;
    const tileHmm = hasSectionsForDim
      ? (sections[0]?.tileHeightMm || 0)
      : screen.customTileHeightMm || 0;
    const screenWmm = hasSectionsForDim
      ? sections.reduce((sum, s) => sum + (s.tileWidthMm || 0) * s.columnCount, 0)
      : tileWmm * effectiveScreenWidth;
    const screenHmm = tileHmm * effectiveScreenHeight;
    const widthLabel = screen.dimensionUnit === "tiles"
      ? `${effectiveScreenWidthFromSections} tiles`
      : (screenWmm ? formatDimensionLabel(screenWmm, screen.dimensionUnit, effectiveScreenWidthFromSections) : "");
    const heightLabel = screen.dimensionUnit === "tiles"
      ? `${effectiveScreenHeight} tiles`
      : (screenHmm ? formatDimensionLabel(screenHmm, screen.dimensionUnit, effectiveScreenHeight) : "");
    if ((screenWmm > 0 && screenHmm > 0) || screen.dimensionUnit === "tiles") {
      drawDimensionOverlay(ctx, gridW, gridH, widthLabel, heightLabel, screen.dimensionLabelSize, screen.dimensionLabelColor);
    }
  }

  for (const overlay of screen.textOverlays ?? []) {
    drawTextOverlay(ctx, overlay, averageBgColor);
  }

  if (screen.logoOverlay && screen.showLogoOverlay && screen.logoOverlay.imageData) {
    const logo = screen.logoOverlay;
    let drawn = false;
    const drawLogo = (img: HTMLImageElement) => {
      if (drawn) return;
      drawn = true;
      ctx.save();
      ctx.globalAlpha = logo.opacity ?? 1;
      ctx.drawImage(img, logo.x, logo.y, logo.width, logo.height);
      ctx.restore();
      onLogoDrawn?.();
    };
    const img = new Image();
    img.onload = () => drawLogo(img);
    img.src = logo.imageData;
    if (img.complete) drawLogo(img);
  }

  ctx.restore();
  return { canvas, totalGridPixelWidth: gridW, totalGridPixelHeight: gridH };
}
