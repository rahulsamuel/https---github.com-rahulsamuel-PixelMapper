import type { ActiveBounds, Screen } from "@/contexts/pixel-map-types";
import { isColorDark } from "@/lib/utils";

interface ColumnLayout {
  x: number;
  width: number;
  sectionIndex: number;
  localIndex: number;
  tileOffset: number;
  sectionColumns: number;
}

export interface ScreenSvgResult {
  width: number;
  height: number;
  markup: string;
}

export function escapeXml(value: string): string {
  return value.replace(/[&<>"']/g, (character) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&apos;",
  })[character] ?? character);
}

function getCropOffset(screen: Screen, bounds: ActiveBounds): { x: number; y: number } {
  const effectiveWidth = screen.dimensions.screenWidth + (screen.leftHalfTile ? 1 : 0) + (screen.rightHalfTile ? 1 : 0);
  const effectiveHeight = screen.dimensions.screenHeight + (screen.topHalfTile ? 1 : 0) + (screen.bottomHalfTile ? 1 : 0);
  let x = 0;
  let y = 0;
  for (let index = 0; index < bounds.minX; index += 1) {
    const isHalf = (screen.leftHalfTile && index === 0) || (screen.rightHalfTile && index === effectiveWidth - 1);
    x += isHalf ? screen.dimensions.tileWidth / 2 : screen.dimensions.tileWidth;
  }
  for (let index = 0; index < bounds.minY; index += 1) {
    const isHalf = (screen.topHalfTile && index === 0) || (screen.bottomHalfTile && index === effectiveHeight - 1);
    y += isHalf ? screen.dimensions.tileHeight / 2 : screen.dimensions.tileHeight;
  }
  return { x, y };
}

function getTileColor(screen: Screen, tileIndex: number, x: number, y: number): string {
  const tile = screen.tiles[tileIndex];
  if (!tile || tile.deleted) return "#000000";
  if (screen.onOffMode) return "#ffffff";
  if (tile.color) return tile.color;
  return (x + y) % 2 === 0 ? screen.tileColor : screen.tileColorTwo;
}

function getLabel(screen: Screen, tileIndex: number, x: number, y: number, activeIndexes: number[]): string | null {
  if (!screen.showLabels || screen.labelFormat === "none") return null;
  const start = screen.labelStartNumber || 1;
  if (screen.labelFormat === "row-col") return `${y + start}-${x + 1}`;
  if (screen.labelFormat === "row-letter-col-number") return `${String.fromCharCode(65 + y + start - 1)}${x + 1}`;
  if (screen.labelFormat === "sequential") {
    const position = activeIndexes.indexOf(tileIndex);
    return position < 0 ? null : String(position + start);
  }
  if (screen.labelFormat === "dmx-style") {
    const position = activeIndexes.indexOf(tileIndex);
    if (position < 0) return null;
    const universeSize = 170;
    const universe = String.fromCharCode(65 + Math.floor((position + start - 1) / universeSize));
    return `${universe}${((position + start - 1) % universeSize) + 1}`;
  }
  return `${String.fromCharCode(65 + y + start - 1)}${x + 1}`;
}

function drawTile(
  screen: Screen,
  tileIndex: number,
  x: number,
  y: number,
  drawX: number,
  drawY: number,
  width: number,
  height: number,
  activeIndexes: number[],
): string {
  const tile = screen.tiles[tileIndex];
  if (!tile) return "";
  if (tile.deleted) return `<rect x="${drawX}" y="${drawY}" width="${width}" height="${height}" fill="#000000"/>`;

  const background = getTileColor(screen, tileIndex, x, y);
  const moduleCountX = Math.max(1, Math.floor(width / Math.max(1, screen.dimensions.moduleWidth)));
  const moduleCountY = Math.max(1, Math.floor(height / Math.max(1, screen.dimensions.moduleHeight)));
  const moduleWidth = width / moduleCountX;
  const moduleHeight = height / moduleCountY;
  const parts: string[] = [];

  if (screen.randomizeModuleColors) {
    for (let moduleY = 0; moduleY < moduleCountY; moduleY += 1) {
      for (let moduleX = 0; moduleX < moduleCountX; moduleX += 1) {
        const moduleIndex = moduleY * moduleCountX + moduleX;
        const moduleColor = screen.moduleColors[tileIndex]?.[moduleIndex] ?? background;
        parts.push(`<rect x="${drawX + moduleX * moduleWidth}" y="${drawY + moduleY * moduleHeight}" width="${moduleWidth}" height="${moduleHeight}" fill="${escapeXml(screen.alternatingPixels ? background : moduleColor)}"/>`);
        if (screen.showModules) {
          parts.push(`<rect x="${drawX + moduleX * moduleWidth}" y="${drawY + moduleY * moduleHeight}" width="${moduleWidth}" height="${moduleHeight}" fill="none" stroke="${escapeXml(screen.moduleBorderColor)}" stroke-width="1"/>`);
        }
      }
    }
  } else {
    parts.push(`<rect x="${drawX}" y="${drawY}" width="${width}" height="${height}" fill="${escapeXml(background)}"/>`);
    if (screen.showModules) {
      for (let moduleY = 0; moduleY < moduleCountY; moduleY += 1) {
        for (let moduleX = 0; moduleX < moduleCountX; moduleX += 1) {
          parts.push(`<rect x="${drawX + moduleX * moduleWidth}" y="${drawY + moduleY * moduleHeight}" width="${moduleWidth}" height="${moduleHeight}" fill="none" stroke="${escapeXml(screen.moduleBorderColor)}" stroke-width="1"/>`);
        }
      }
    }
  }

  if (screen.borderWidth > 0) {
    parts.push(`<rect x="${drawX + screen.borderWidth / 2}" y="${drawY + screen.borderWidth / 2}" width="${Math.max(0, width - screen.borderWidth)}" height="${Math.max(0, height - screen.borderWidth)}" fill="none" stroke="${escapeXml(screen.borderColor)}" stroke-width="${screen.borderWidth}"/>`);
  }

  const label = getLabel(screen, tileIndex, x, y, activeIndexes);
  if (label) {
    const labelColor = screen.labelColorMode === "auto" ? (isColorDark(background) ? "#ffffff" : "#000000") : screen.labelColor;
    const anchor = screen.labelPosition.endsWith("left") ? "start" : screen.labelPosition.endsWith("right") ? "end" : "middle";
    const labelX = anchor === "start" ? drawX + 8 : anchor === "end" ? drawX + width - 8 : drawX + width / 2;
    const labelY = screen.labelPosition.startsWith("top") ? drawY + 4 + screen.labelFontSize : screen.labelPosition.startsWith("bottom") ? drawY + height - 4 : drawY + height / 2 + screen.labelFontSize * 0.35;
    parts.push(`<text x="${labelX}" y="${labelY}" fill="${escapeXml(labelColor)}" font-family="sans-serif" font-size="${screen.labelFontSize}" font-weight="700" text-anchor="${anchor}">${escapeXml(label)}</text>`);
  }

  return parts.join("");
}

export function createScreenSvg(screen: Screen, activeBounds: ActiveBounds, includeTextOverlays = true, includeLogo = true): ScreenSvgResult {
  const columns: ColumnLayout[] = [];
  const rowOffsets: number[] = [0];
  const effectiveHeight = screen.dimensions.screenHeight + (screen.topHalfTile ? 1 : 0) + (screen.bottomHalfTile ? 1 : 0);
  let tileOffset = 0;
  let xOffset = 0;

  if (screen.sections.length > 0) {
    screen.sections.forEach((section, sectionIndex) => {
      const sectionColumns = section.columnCount + (sectionIndex === 0 && screen.leftHalfTile ? 1 : 0) + (sectionIndex === screen.sections.length - 1 && screen.rightHalfTile ? 1 : 0);
      for (let localIndex = 0; localIndex < sectionColumns; localIndex += 1) {
        const isLeftHalf = sectionIndex === 0 && screen.leftHalfTile && localIndex === 0;
        const isRightHalf = sectionIndex === screen.sections.length - 1 && screen.rightHalfTile && localIndex === sectionColumns - 1;
        const width = (isLeftHalf || isRightHalf) ? section.tileWidthPx / 2 : section.tileWidthPx;
        columns.push({ x: xOffset, width, sectionIndex, localIndex, tileOffset, sectionColumns });
        xOffset += width;
      }
      tileOffset += sectionColumns * effectiveHeight;
    });
  } else {
    const effectiveWidth = screen.dimensions.screenWidth + (screen.leftHalfTile ? 1 : 0) + (screen.rightHalfTile ? 1 : 0);
    for (let x = 0; x < effectiveWidth; x += 1) {
      const isHalf = (screen.leftHalfTile && x === 0) || (screen.rightHalfTile && x === effectiveWidth - 1);
      const width = isHalf ? screen.dimensions.tileWidth / 2 : screen.dimensions.tileWidth;
      columns.push({ x: xOffset, width, sectionIndex: 0, localIndex: x, tileOffset: 0, sectionColumns: effectiveWidth });
      xOffset += width;
    }
  }

  for (let y = 0; y < effectiveHeight; y += 1) {
    const isHalf = (screen.topHalfTile && y === 0) || (screen.bottomHalfTile && y === effectiveHeight - 1);
    const rowHeight = (isHalf ? (screen.sections[0]?.tileHeightPx ?? screen.dimensions.tileHeight) / 2 : screen.sections[0]?.tileHeightPx ?? screen.dimensions.tileHeight);
    rowOffsets.push(rowOffsets[y] + rowHeight);
  }

  const minColumn = Math.max(0, activeBounds.minX);
  const maxColumn = Math.min(columns.length - 1, activeBounds.maxX);
  const minRow = Math.max(0, activeBounds.minY);
  const maxRow = Math.min(effectiveHeight - 1, activeBounds.maxY);
  const cropX = columns[minColumn]?.x ?? 0;
  const cropY = rowOffsets[minRow] ?? 0;
  const width = Math.max(1, (columns[maxColumn]?.x ?? 0) + (columns[maxColumn]?.width ?? 0) - cropX);
  const height = Math.max(1, (rowOffsets[maxRow + 1] ?? 0) - cropY);
  const activeIndexes = screen.tiles.map((tile, index) => tile.deleted ? -1 : index).filter((index) => index >= 0);
  const parts: string[] = [`<rect width="${width}" height="${height}" fill="#000000"/>`];

  for (let y = minRow; y <= maxRow; y += 1) {
    for (let columnIndex = minColumn; columnIndex <= maxColumn; columnIndex += 1) {
      const column = columns[columnIndex];
      if (!column) continue;
      const tileIndex = screen.sections.length > 0
        ? column.tileOffset + y * column.sectionColumns + column.localIndex
        : y * column.sectionColumns + column.localIndex;
      parts.push(drawTile(screen, tileIndex, columnIndex, y, column.x - cropX, rowOffsets[y] - cropY, column.width, rowOffsets[y + 1] - rowOffsets[y], activeIndexes));
    }
  }

  if (includeTextOverlays) {
    parts.push(createOverlaySvg(screen, activeBounds));
  }

  if (screen.showScreenName) {
    const position = screen.screenNameLabelPosition;
    const anchor = position.endsWith("left") ? "start" : position.endsWith("right") ? "end" : "middle";
    const textX = anchor === "start" ? 16 : anchor === "end" ? width - 16 : width / 2;
    const textY = position.startsWith("top") ? 8 + screen.screenNameLabelFontSize : position.startsWith("bottom") ? height - 12 : height / 2 + screen.screenNameLabelFontSize * 0.35;
    const nameColor = screen.screenNameLabelColorMode === "auto" ? "#ffffff" : screen.screenNameLabelColor;
    parts.push(`<text x="${textX}" y="${textY}" fill="${escapeXml(nameColor)}" font-family="sans-serif" font-size="${screen.screenNameLabelFontSize}" font-weight="700" text-anchor="${anchor}">${escapeXml(screen.name)}</text>`);
  }

  if (includeLogo && screen.logoOverlay && screen.showLogoOverlay !== false) {
    const cropOffset = getCropOffset(screen, activeBounds);
    const logo = screen.logoOverlay;
    const logoHref = logo.imageData.startsWith("/") ? `${window.location.origin}${logo.imageData}` : logo.imageData;
    parts.push(`<image href="${escapeXml(logoHref)}" x="${logo.x - cropOffset.x}" y="${logo.y - cropOffset.y}" width="${logo.width}" height="${logo.height}" opacity="${logo.opacity ?? 1}" preserveAspectRatio="none"/>
`);
  }

  return { width, height, markup: parts.join("") };
}

export function createOverlaySvg(screen: Screen, activeBounds: ActiveBounds): string {
  const cropOffset = getCropOffset(screen, activeBounds);
  const parts: string[] = [];
  for (const overlay of screen.textOverlays ?? []) {
    const x = overlay.x - cropOffset.x;
    const y = overlay.y - cropOffset.y;
    const background = overlay.showBackground ? `<rect x="${x - 10}" y="${y - 4}" width="${Math.max(overlay.fontSize, overlay.text.length * overlay.fontSize * 0.6) + 20}" height="${overlay.fontSize * 1.2 + 8}" rx="4" fill="${escapeXml(overlay.backgroundColor)}"/>` : "";
    parts.push(`<g transform="rotate(${overlay.rotation} ${x} ${y})">${background}<text x="${x}" y="${y + overlay.fontSize}" fill="${escapeXml(overlay.colorMode === "auto" ? "#ffffff" : overlay.color)}" font-family="sans-serif" font-size="${overlay.fontSize}" font-weight="${overlay.fontWeight}">${escapeXml(overlay.text)}</text></g>`);
  }
  return parts.join("");
}

export function wrapSvg(width: number, height: number, content: string): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">${content}</svg>`;
}
