
"use client";

import { usePixelMap } from "@/contexts/pixel-map-context";
import { useEffect, useRef, useMemo, useCallback } from "react";
import { isColorDark } from "@/lib/utils";

export interface DataPortAnchor {
  dataLabel: string;
  backupLabel: string;
  x: number;
  y: number;
}

export function WiringDiagram({
  layer,
  readOnly = false,
  onDataPortAnchors,
}: {
  layer?: "data" | "power";
  readOnly?: boolean;
  onDataPortAnchors?: (anchors: DataPortAnchor[]) => void;
} = {}) {
  const {
    dimensions,
    tiles,
    tileColor,
    tileColorTwo,
    onOffMode,
    zoom,
    showDataLabels,
    showPowerLabels,
    labels,
    showLabels,
    labelFontSize,
    labelColor,
    labelColorMode,
    arrowheadSize,
    arrowheadLength,
    arrowGap,
    powerArrowheadSize,
    powerArrowheadLength,
    powerArrowGap,
    wiringDiagramRef,
    isWiringMirrored,
    borderWidth,
    borderColor,
    dataLabelSize,
    powerLabelSize,
    dataLabelColor,
    backupDataPortColor,
    dataLabelTextColor,
    powerLabelColor,
    powerLabelTextColor,
    showSliceOffsetLabels,
    sliceOffsetLabels,
    labelPosition,
    showTextOverlaysInWiring,
    textOverlays,
    drawTextOverlaysOnCtx,
    topHalfTile,
    bottomHalfTile,
    leftHalfTile,
    rightHalfTile,
    effectiveScreenHeight,
    effectiveScreenWidth,
    sections,
    wiringData,
    handleTileClick,
    activeTool,
    freehandPaths,
    highlightedFreehandPathIds,
    drawingFreehandPath,
    drawingFreehandKind,
    handleFreehandMouseDown,
    handleFreehandMouseMove,
    handleFreehandMouseUp,
    handleFreehandCancel,
  } = usePixelMap();

  const baseCanvasRef = useRef<HTMLCanvasElement>(null);
  const freehandHighlightCanvasRef = useRef<HTMLCanvasElement>(null);
  const freehandCanvasRef = useRef<HTMLCanvasElement>(null);
  const dataCanvasRef = useRef<HTMLCanvasElement>(null);
  const powerCanvasRef = useRef<HTMLCanvasElement>(null);
  const overlayCanvasRef = useRef<HTMLCanvasElement>(null);
  const onDataPortAnchorsRef = useRef(onDataPortAnchors);
  onDataPortAnchorsRef.current = onDataPortAnchors;
  const showDataLayer = layer ? layer === "data" : showDataLabels;
  const showPowerLayer = layer ? layer === "power" : showPowerLabels;

  const rowData = useMemo(() => {
    const data: { yPos: number; height: number }[] = [];
    let currentY = 0;
    const sectionHeight = sections[0]?.tileHeightPx ?? dimensions.tileHeight;
    for (let i = 0; i < effectiveScreenHeight; i++) {
      const isTopHalfRow = topHalfTile && i === 0;
      const isBottomHalfRow = bottomHalfTile && i === effectiveScreenHeight - 1;
      const rowHeight = (isTopHalfRow || isBottomHalfRow) ? sectionHeight / 2 : sectionHeight;
      data.push({ yPos: currentY, height: rowHeight });
      currentY += rowHeight;
    }
    return data;
  }, [dimensions, topHalfTile, bottomHalfTile, effectiveScreenHeight, sections]);

  const colData = useMemo(() => {
    const data: { xPos: number; width: number }[] = [];
    let currentX = 0;
    if (sections.length > 0) {
      for (const section of sections) {
        for (let i = 0; i < section.columnCount; i++) {
          data.push({ xPos: currentX, width: section.tileWidthPx });
          currentX += section.tileWidthPx;
        }
      }
      return data;
    }
    for (let i = 0; i < effectiveScreenWidth; i++) {
      const isLeftHalf = leftHalfTile && i === 0;
      const isRightHalf = rightHalfTile && i === effectiveScreenWidth - 1;
      const colWidth = (isLeftHalf || isRightHalf) ? dimensions.tileWidth / 2 : dimensions.tileWidth;
      data.push({ xPos: currentX, width: colWidth });
      currentX += colWidth;
    }
    return data;
  }, [dimensions, leftHalfTile, rightHalfTile, effectiveScreenWidth, sections]);

  const totalGridPixelWidth = useMemo(
    () => colData.reduce((acc, c) => acc + c.width, 0),
    [colData],
  );
  const totalGridPixelHeight = useMemo(
    () => rowData.reduce((acc, r) => acc + r.height, 0),
    [rowData],
  );

  const visualTileCoordinates = useMemo(() => {
    const coordinates: { x: number; y: number }[] = [];
    if (sections.length === 0) {
      for (let index = 0; index < tiles.length; index++) coordinates.push({ x: index % effectiveScreenWidth, y: Math.floor(index / effectiveScreenWidth) });
      return coordinates;
    }
    let tileOffset = 0;
    let columnOffset = 0;
    for (const section of sections) {
      for (let y = 0; y < effectiveScreenHeight; y++) {
        for (let x = 0; x < section.columnCount; x++) {
          coordinates[tileOffset + y * section.columnCount + x] = { x: columnOffset + x, y };
        }
      }
      tileOffset += section.columnCount * effectiveScreenHeight;
      columnOffset += section.columnCount;
    }
    return coordinates;
  }, [sections, tiles.length, effectiveScreenWidth, effectiveScreenHeight]);

  const tileIndexForVisualCoordinate = useCallback((x: number, y: number) => {
    const coordinateIndex = visualTileCoordinates.findIndex(coordinate => coordinate?.x === x && coordinate?.y === y);
    return coordinateIndex >= 0 ? coordinateIndex : null;
  }, [visualTileCoordinates]);

  const getTileCenter = useCallback(
    (tileIndex: number) => {
      const coord = visualTileCoordinates[tileIndex];
      if (!coord) return null;
      const col = colData[coord.x];
      const row = rowData[coord.y];
      if (!col || !row) return null;
      const cx = isWiringMirrored
        ? totalGridPixelWidth - col.xPos - col.width / 2
        : col.xPos + col.width / 2;
      const cy = row.yPos + row.height / 2;
      return { cx, cy };
    },
    [colData, rowData, isWiringMirrored, totalGridPixelWidth, visualTileCoordinates],
  );

  // ── Draw base layer (tiles, borders, custom labels) ────────────────────
  useEffect(() => {
    const canvas = baseCanvasRef.current;
    if (!canvas || tiles.length === 0) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = totalGridPixelWidth;
    const h = totalGridPixelHeight;

    canvas.width = w * dpr;
    canvas.height = h * dpr;
    canvas.style.width = `${w}px`;
    canvas.style.height = `${h}px`;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.scale(dpr, dpr);

    ctx.fillStyle = '#000000';
    ctx.fillRect(0, 0, w, h);

    wiringData.forEach(({ x, y, isDeleted }, index) => {
      const originalIndex = index;
      const coordinate = visualTileCoordinates[originalIndex];
      if (!coordinate) return;
      const visualX = coordinate.x;
      const tile = tiles[originalIndex];
      if (!tile) return;

      const row = rowData[coordinate.y];
      const col = colData[visualX];
      if (!row || !col) return;

      const drawX = isWiringMirrored ? totalGridPixelWidth - col.xPos - col.width : col.xPos;
      const drawY = row.yPos;
      const tw = col.width;
      const th = row.height;

      let bgColor: string;
      if (onOffMode) {
        bgColor = isDeleted ? '#000000' : '#FFFFFF';
      } else {
        if (isDeleted) {
          bgColor = '#000000';
        } else if (tile.color) {
          bgColor = tile.color;
        } else {
          bgColor = (x + y) % 2 === 0 ? tileColor : tileColorTwo;
        }
      }

      ctx.fillStyle = bgColor;
      ctx.fillRect(drawX, drawY, tw, th);

      if (!isDeleted && borderWidth > 0) {
        ctx.strokeStyle = borderColor;
        ctx.lineWidth = borderWidth;
        ctx.strokeRect(drawX + borderWidth / 2, drawY + borderWidth / 2, tw - borderWidth, th - borderWidth);
      }

      if (!isDeleted) {
        const currentLabelColor = labelColorMode === 'auto'
          ? isColorDark(bgColor) ? '#FFFFFF' : '#000000'
          : labelColor;

        if (showLabels && labels[originalIndex]) {
          ctx.fillStyle = currentLabelColor;
          ctx.globalAlpha = 0.7;
          ctx.font = `bold ${labelFontSize}px sans-serif`;
          ctx.textAlign = 'left';
          ctx.textBaseline = 'alphabetic';
          const padX = 4;
          switch (labelPosition) {
            case 'top-left':
              ctx.fillText(labels[originalIndex], drawX + padX, drawY + labelFontSize + 2);
              break;
            case 'top-right':
              ctx.textAlign = 'right';
              ctx.fillText(labels[originalIndex], drawX + tw - padX, drawY + labelFontSize + 2);
              ctx.textAlign = 'left';
              break;
            case 'center':
              ctx.textAlign = 'center';
              ctx.textBaseline = 'middle';
              ctx.fillText(labels[originalIndex], drawX + tw / 2, drawY + th / 2);
              ctx.textAlign = 'left';
              ctx.textBaseline = 'alphabetic';
              break;
            case 'bottom-left':
              ctx.textBaseline = 'bottom';
              ctx.fillText(labels[originalIndex], drawX + padX, drawY + th - 4);
              ctx.textBaseline = 'alphabetic';
              break;
            case 'bottom-right':
              ctx.textAlign = 'right';
              ctx.textBaseline = 'bottom';
              ctx.fillText(labels[originalIndex], drawX + tw - padX, drawY + th - 4);
              ctx.textAlign = 'left';
              ctx.textBaseline = 'alphabetic';
              break;
          }
          ctx.globalAlpha = 1;
        }

        if (showSliceOffsetLabels && sliceOffsetLabels[originalIndex]) {
          ctx.fillStyle = 'rgba(0,0,0,0.6)';
          ctx.fillRect(drawX + 2, drawY + 2, 40, 14);
          ctx.fillStyle = '#ffffff';
          ctx.font = 'bold 9px monospace';
          ctx.textBaseline = 'top';
          ctx.fillText(sliceOffsetLabels[originalIndex], drawX + 4, drawY + 3);
        }
      }
    });
  }, [
    tiles, wiringData, rowData, colData, totalGridPixelWidth, totalGridPixelHeight,
    onOffMode, tileColor, tileColorTwo, borderWidth, borderColor,
    showLabels, labels, labelFontSize, labelColor, labelColorMode,
    isWiringMirrored, showSliceOffsetLabels, sliceOffsetLabels, effectiveScreenWidth, visualTileCoordinates,
    labelPosition,
  ]);

  // ── Draw data layer (data labels + data arrows) ────────────────────────
  useEffect(() => {
    const canvas = dataCanvasRef.current;
    if (!canvas || tiles.length === 0) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = totalGridPixelWidth;
    const h = totalGridPixelHeight;

    canvas.width = w * dpr;
    canvas.height = h * dpr;
    canvas.style.width = `${w}px`;
    canvas.style.height = `${h}px`;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.scale(dpr, dpr);
    ctx.clearRect(0, 0, w, h);

    if (!showDataLayer) {
      onDataPortAnchorsRef.current?.([]);
      return;
    }

    const anchors: DataPortAnchor[] = [];
    // Data label circles
    wiringData.forEach((entry, index) => {
      const { dataLabel, backupLabel, isDeleted } = entry;
      if (isDeleted || (!backupLabel && !dataLabel)) return;
      const coord = visualTileCoordinates[index];
      if (!coord) return;
      const row = rowData[coord.y];
      const col = colData[coord.x];
      if (!row || !col) return;

      const drawX = isWiringMirrored ? totalGridPixelWidth - col.xPos - col.width : col.xPos;
      const cx = drawX + col.width / 2;
      const cy = row.yPos + row.height / 2;
      const offset = showPowerLayer ? (dataLabelSize / 2) + 2 : 0;
      const labelY = cy - offset;
      anchors.push({ dataLabel: dataLabel || "", backupLabel: backupLabel || "", x: cx, y: labelY });

      const label = backupLabel || dataLabel;
      const r = dataLabelSize / 2;
      ctx.beginPath();
      ctx.arc(cx, labelY, r, 0, Math.PI * 2);
      ctx.fillStyle = backupLabel ? backupDataPortColor : dataLabelColor;
      ctx.fill();
      ctx.fillStyle = dataLabelTextColor;
      ctx.font = `bold ${Math.max(8, dataLabelSize * 0.4)}px sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(label, cx, labelY);
      ctx.textAlign = 'left';
    });

    onDataPortAnchorsRef.current?.(anchors);

    // Data arrows
    ctx.strokeStyle = dataLabelColor;
    ctx.fillStyle = dataLabelColor;
    ctx.lineWidth = 3;
    wiringData.forEach((entry, index) => {
      const { nextTile, isDeleted } = entry;
      if (isDeleted || !nextTile) return;
      const nextIndex = visualTileCoordinates.findIndex(c => c && c.x === nextTile.x && c.y === nextTile.y);
      if (nextIndex < 0) return;
      const start = getTileCenter(index);
      const end = getTileCenter(nextIndex);
      if (!start || !end) return;

      const dx = end.cx - start.cx;
      const dy = end.cy - start.cy;
      const dist = Math.sqrt(dx * dx + dy * dy);
      if (dist <= arrowGap * 2) return;

      const nx = dx / dist;
      const ny = dy / dist;
      const x1 = start.cx + nx * arrowGap;
      const y1 = start.cy + ny * arrowGap;
      const x2 = end.cx - nx * arrowGap;
      const y2 = end.cy - ny * arrowGap;

      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();

      const baseCX = x2 - nx * arrowheadLength;
      const baseCY = y2 - ny * arrowheadLength;
      ctx.beginPath();
      ctx.moveTo(x2, y2);
      ctx.lineTo(baseCX - ny * (arrowheadSize / 2), baseCY + nx * (arrowheadSize / 2));
      ctx.lineTo(baseCX + ny * (arrowheadSize / 2), baseCY - nx * (arrowheadSize / 2));
      ctx.closePath();
      ctx.fill();
    });
  }, [
    wiringData, rowData, colData, totalGridPixelWidth, totalGridPixelHeight,
    showDataLayer, showPowerLayer, dataLabelSize, dataLabelColor, backupDataPortColor, dataLabelTextColor,
    arrowheadSize, arrowheadLength, arrowGap, isWiringMirrored, getTileCenter, visualTileCoordinates,
  ]);

  // ── Draw power layer (power labels + power arrows) ─────────────────────
  useEffect(() => {
    const canvas = powerCanvasRef.current;
    if (!canvas || tiles.length === 0) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = totalGridPixelWidth;
    const h = totalGridPixelHeight;

    canvas.width = w * dpr;
    canvas.height = h * dpr;
    canvas.style.width = `${w}px`;
    canvas.style.height = `${h}px`;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.scale(dpr, dpr);
    ctx.clearRect(0, 0, w, h);

    if (!showPowerLayer) return;

    // Power label circles
    wiringData.forEach((entry, index) => {
      const { powerPortLabel, isDeleted } = entry;
      if (isDeleted || !powerPortLabel) return;
      const coord = visualTileCoordinates[index];
      if (!coord) return;
      const row = rowData[coord.y];
      const col = colData[coord.x];
      if (!row || !col) return;

      const drawX = isWiringMirrored ? totalGridPixelWidth - col.xPos - col.width : col.xPos;
      const cx = drawX + col.width / 2;
      const cy = row.yPos + row.height / 2;
      const dataInfo = showDataLayer ? entry : null;
      const offset = (dataInfo && (dataInfo.backupLabel || dataInfo.dataLabel))
        ? (powerLabelSize / 2) + 2
        : 0;
      const labelY = cy + offset;

      const r = powerLabelSize / 2;
      ctx.beginPath();
      ctx.arc(cx, labelY, r, 0, Math.PI * 2);
      ctx.fillStyle = powerLabelColor;
      ctx.fill();
      ctx.fillStyle = powerLabelTextColor;
      ctx.font = `bold ${Math.max(8, powerLabelSize * 0.4)}px sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(powerPortLabel, cx, labelY);
      ctx.textAlign = 'left';
    });

    // Power arrows
    ctx.strokeStyle = powerLabelColor;
    ctx.fillStyle = powerLabelColor;
    ctx.lineWidth = 2;
    wiringData.forEach((entry, index) => {
      const { nextPowerTile, isDeleted } = entry;
      if (isDeleted || !nextPowerTile) return;
      const nextIndex = visualTileCoordinates.findIndex(c => c && c.x === nextPowerTile.x && c.y === nextPowerTile.y);
      if (nextIndex < 0) return;
      const start = getTileCenter(index);
      const end = getTileCenter(nextIndex);
      if (!start || !end) return;

      const dx = end.cx - start.cx;
      const dy = end.cy - start.cy;
      const dist = Math.sqrt(dx * dx + dy * dy);
      if (dist <= powerArrowGap * 2) return;

      const nx = dx / dist;
      const ny = dy / dist;
      const x1 = start.cx + nx * powerArrowGap;
      const y1 = start.cy + ny * powerArrowGap;
      const x2 = end.cx - nx * powerArrowGap;
      const y2 = end.cy - ny * powerArrowGap;

      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();

      const baseCX = x2 - nx * powerArrowheadLength;
      const baseCY = y2 - ny * powerArrowheadLength;
      ctx.beginPath();
      ctx.moveTo(x2, y2);
      ctx.lineTo(baseCX - ny * (powerArrowheadSize / 2), baseCY + nx * (powerArrowheadSize / 2));
      ctx.lineTo(baseCX + ny * (powerArrowheadSize / 2), baseCY - nx * (powerArrowheadSize / 2));
      ctx.closePath();
      ctx.fill();
    });
  }, [
    wiringData, rowData, colData, totalGridPixelWidth, totalGridPixelHeight,
    showPowerLayer, showDataLayer, powerLabelSize, powerLabelColor, powerLabelTextColor,
    powerArrowheadSize, powerArrowheadLength, powerArrowGap, isWiringMirrored,
    getTileCenter, visualTileCoordinates,
  ]);

  // ── Draw text overlay layer ──────────────────────────────────────────
  useEffect(() => {
    const canvas = overlayCanvasRef.current;
    if (!canvas || tiles.length === 0) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = totalGridPixelWidth;
    const h = totalGridPixelHeight;

    canvas.width = w * dpr;
    canvas.height = h * dpr;
    canvas.style.width = `${w}px`;
    canvas.style.height = `${h}px`;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.scale(dpr, dpr);
    ctx.clearRect(0, 0, w, h);

    if (!showTextOverlaysInWiring) return;
    if (!textOverlays || textOverlays.length === 0) return;

    drawTextOverlaysOnCtx(ctx, textOverlays, w, h);
  }, [
    tiles, totalGridPixelWidth, totalGridPixelHeight,
    showTextOverlaysInWiring, textOverlays, drawTextOverlaysOnCtx,
  ]);

  // ── Freehand path overlay (drawn data/power lines) ────────────────────
  const isFreehandMode = !readOnly && (activeTool === 'freehand-power' || activeTool === 'freehand-data');

  const freehandIndexById = useMemo(() => {
    const map = new Map<number, number>();
    tiles.forEach((tile, index) => map.set(tile.id, index));
    return map;
  }, [tiles]);

  useEffect(() => {
    const canvas = freehandCanvasRef.current;
    const highlightCanvas = freehandHighlightCanvasRef.current;
    if (!canvas || !highlightCanvas || tiles.length === 0) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = totalGridPixelWidth;
    const h = totalGridPixelHeight;
    for (const target of [canvas, highlightCanvas]) {
      target.width = w * dpr;
      target.height = h * dpr;
      target.style.width = `${w}px`;
      target.style.height = `${h}px`;
    }

    const ctx = canvas.getContext('2d');
    const highlightCtx = highlightCanvas.getContext('2d');
    if (!ctx || !highlightCtx) return;
    ctx.scale(dpr, dpr);
    highlightCtx.scale(dpr, dpr);
    ctx.clearRect(0, 0, w, h);
    highlightCtx.clearRect(0, 0, w, h);

    const drawLabelBadge = (label: string, kind: 'data' | 'power', center: { cx: number; cy: number }, backgroundOverride?: string) => {
      if (!label) return;
      const badgeSize = kind === 'data' ? dataLabelSize : powerLabelSize;
      const background = backgroundOverride ?? (kind === 'data' ? dataLabelColor : powerLabelColor);
      const foreground = kind === 'data' ? dataLabelTextColor : powerLabelTextColor;
      const isCompactLabel = label.trim().length <= 3;
      const fontSize = Math.max(8, badgeSize * 0.4);
      ctx.font = `bold ${fontSize}px sans-serif`;
      const width = isCompactLabel ? badgeSize : Math.max(badgeSize, ctx.measureText(label).width + badgeSize * 0.7);
      const height = badgeSize;
      const left = center.cx - width / 2;
      const top = center.cy - height / 2;
      ctx.fillStyle = background;
      ctx.beginPath();
      ctx.roundRect(left, top, width, height, height / 2);
      ctx.fill();
      ctx.fillStyle = foreground;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(label, center.cx, center.cy);
      ctx.textAlign = 'left';
    };

    const drawPath = (tileIds: number[], kind: 'data' | 'power', isHighlighted: boolean, label?: string, backupLabel?: string, showSelection = false, pathColor?: string) => {
      const rgb = kind === 'data' ? '59,130,246' : '234,179,8';
      if (showSelection) {
        for (const tileId of tileIds) {
          const index = freehandIndexById.get(tileId);
          const coord = index !== undefined ? visualTileCoordinates[index] : undefined;
          if (!coord) continue;
          const row = rowData[coord.y];
          const col = colData[coord.x];
          if (!row || !col) continue;
          const drawX = isWiringMirrored ? totalGridPixelWidth - col.xPos - col.width : col.xPos;
          highlightCtx.fillStyle = `rgba(${rgb},${drawingFreehandPath ? 0.35 : 0.3})`;
          highlightCtx.fillRect(drawX, row.yPos, col.width, row.height);
          highlightCtx.strokeStyle = `rgba(${rgb},0.95)`;
          highlightCtx.lineWidth = isHighlighted ? 3 : 2;
          highlightCtx.strokeRect(drawX + highlightCtx.lineWidth / 2, row.yPos + highlightCtx.lineWidth / 2, col.width - highlightCtx.lineWidth, row.height - highlightCtx.lineWidth);
        }
      }

      const arrowColor = pathColor ?? (kind === 'data' ? dataLabelColor : powerLabelColor);
      const configuredGap = kind === 'data' ? arrowGap : powerArrowGap;
      const configuredSize = kind === 'data' ? arrowheadSize : powerArrowheadSize;
      const configuredLength = kind === 'data' ? arrowheadLength : powerArrowheadLength;
      ctx.strokeStyle = arrowColor;
      ctx.fillStyle = arrowColor;
      ctx.lineWidth = isHighlighted ? 5 : 4;
      for (let pathIndex = 1; pathIndex < tileIds.length; pathIndex++) {
        const startIndex = freehandIndexById.get(tileIds[pathIndex - 1]);
        const endIndex = freehandIndexById.get(tileIds[pathIndex]);
        if (startIndex === undefined || endIndex === undefined) continue;
        const start = getTileCenter(startIndex);
        const end = getTileCenter(endIndex);
        if (!start || !end) continue;

        const dx = end.cx - start.cx;
        const dy = end.cy - start.cy;
        const distance = Math.sqrt(dx * dx + dy * dy);
        if (distance === 0) continue;
        const nx = dx / distance;
        const ny = dy / distance;
        const gap = Math.min(configuredGap, distance / 3);
        const x1 = start.cx + nx * gap;
        const y1 = start.cy + ny * gap;
        const x2 = end.cx - nx * gap;
        const y2 = end.cy - ny * gap;

        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(x2, y2);
        ctx.stroke();

        const baseX = x2 - nx * configuredLength;
        const baseY = y2 - ny * configuredLength;
        ctx.beginPath();
        ctx.moveTo(x2, y2);
        ctx.lineTo(baseX - ny * (configuredSize / 2), baseY + nx * (configuredSize / 2));
        ctx.lineTo(baseX + ny * (configuredSize / 2), baseY - nx * (configuredSize / 2));
        ctx.closePath();
        ctx.fill();
      }

      const firstIndex = tileIds.map(tileId => freehandIndexById.get(tileId)).find(index => index !== undefined);
      if (label && firstIndex !== undefined) {
        const center = getTileCenter(firstIndex);
        if (!center) return;
        const lastIndex = tileIds
          .slice()
          .reverse()
          .map(tileId => freehandIndexById.get(tileId))
          .find(index => index !== undefined);
        const backupCenter = lastIndex === undefined ? null : getTileCenter(lastIndex);
        if (kind === 'data' && backupLabel && backupCenter) {
          if (lastIndex === firstIndex) {
            const offset = (dataLabelSize + 4) / 2;
            drawLabelBadge(label, kind, { cx: center.cx - offset, cy: center.cy }, pathColor);
            drawLabelBadge(backupLabel, kind, { cx: center.cx + offset, cy: center.cy }, backupDataPortColor);
          } else {
            drawLabelBadge(label, kind, center, pathColor);
            drawLabelBadge(backupLabel, kind, backupCenter, backupDataPortColor);
          }
        } else {
          drawLabelBadge(label, kind, center, pathColor);
        }
      }
    };

    for (const path of freehandPaths) {
      const isVisible = path.kind === 'data' ? showDataLayer : showPowerLayer;
      if (!isVisible) continue;
      const isHighlighted = highlightedFreehandPathIds.includes(path.id);
      drawPath(path.tileIds, path.kind, isHighlighted, path.label, path.backupLabel, isHighlighted, path.color);
    }
    if (drawingFreehandPath && drawingFreehandKind) {
      drawPath(drawingFreehandPath, drawingFreehandKind, true, undefined, undefined, true);
    }
  }, [
    tiles, freehandPaths, highlightedFreehandPathIds, drawingFreehandPath, drawingFreehandKind,
    freehandIndexById, visualTileCoordinates, rowData, colData, isWiringMirrored,
    totalGridPixelWidth, totalGridPixelHeight, getTileCenter, showDataLayer, showPowerLayer, dataLabelColor, powerLabelColor,
    dataLabelTextColor, backupDataPortColor, powerLabelTextColor, dataLabelSize, powerLabelSize,
    arrowGap, powerArrowGap, arrowheadSize, powerArrowheadSize, arrowheadLength, powerArrowheadLength,
  ]);

  // ── Click handling ─────────────────────────────────────────────────────
  const handleCanvasClick = useCallback(    (e: React.MouseEvent<HTMLCanvasElement>) => {
      const canvas = baseCanvasRef.current;
      if (!canvas) return;
      const rect = canvas.getBoundingClientRect();
      const scaleX = totalGridPixelWidth / rect.width;
      const scaleY = totalGridPixelHeight / rect.height;
      const canvasX = (e.clientX - rect.left) * scaleX;
      const canvasY = (e.clientY - rect.top) * scaleY;

      for (let yi = 0; yi < rowData.length; yi++) {
        const row = rowData[yi];
        if (canvasY < row.yPos || canvasY >= row.yPos + row.height) continue;
        for (let xi = 0; xi < colData.length; xi++) {
          const col = colData[xi];
          const drawX = isWiringMirrored
            ? totalGridPixelWidth - col.xPos - col.width
            : col.xPos;
          if (canvasX >= drawX && canvasX < drawX + col.width) {
            const tileIndex = tileIndexForVisualCoordinate(xi, yi);
            if (tileIndex !== null) {
              const tile = tiles[tileIndex];
              if (tile) handleTileClick(tile.id);
            }
            return;
          }
        }
      }
    },
    [rowData, colData, tiles, handleTileClick, isWiringMirrored, totalGridPixelWidth, totalGridPixelHeight, tileIndexForVisualCoordinate],
  );

  if (tiles.length === 0) {
    return (
      <div className="flex h-full w-full items-center justify-center text-muted-foreground p-4">
        <p>Set dimensions and apply to see the wiring diagram.</p>
      </div>
    );
  }

  return (
    <div
      ref={wiringDiagramRef}
      style={{
        width: totalGridPixelWidth * zoom,
        height: totalGridPixelHeight * zoom,
        flexShrink: 0,
        position: 'relative',
      }}
    >
      <canvas
        ref={baseCanvasRef}
        onClick={readOnly || isFreehandMode ? undefined : handleCanvasClick}
        onMouseDown={isFreehandMode ? handleFreehandMouseDown : undefined}
        onMouseMove={isFreehandMode ? handleFreehandMouseMove : undefined}
        onMouseUp={isFreehandMode ? handleFreehandMouseUp : undefined}
        onMouseLeave={isFreehandMode ? handleFreehandCancel : undefined}
        style={{
          display: 'block',
          transform: `scale(${zoom})`,
          transformOrigin: 'top left',
          cursor: readOnly ? 'default' : isFreehandMode ? 'crosshair' : 'pointer',
          imageRendering: zoom < 1 ? 'auto' : 'pixelated',
        }}
      />
      <canvas
        ref={dataCanvasRef}
        data-wiring-type="data"
        style={{
          position: 'absolute',
          top: 0,
          left: 0,
          display: layer === 'power' ? 'none' : 'block',
          transform: `scale(${zoom})`,
          transformOrigin: 'top left',
          pointerEvents: 'none',
          imageRendering: zoom < 1 ? 'auto' : 'pixelated',
        }}
      />
      <canvas
        ref={powerCanvasRef}
        data-wiring-type="power"
        style={{
          position: 'absolute',
          top: 0,
          left: 0,
          display: layer === 'data' ? 'none' : 'block',
          transform: `scale(${zoom})`,
          transformOrigin: 'top left',
          pointerEvents: 'none',
          imageRendering: zoom < 1 ? 'auto' : 'pixelated',
        }}
      />
      <canvas
        ref={freehandHighlightCanvasRef}
        data-wiring-type="freehand-selection"
        style={{
          position: 'absolute',
          top: 0,
          left: 0,
          display: 'block',
          transform: `scale(${zoom})`,
          transformOrigin: 'top left',
          pointerEvents: 'none',
          imageRendering: zoom < 1 ? 'auto' : 'pixelated',
        }}
      />
      <canvas
        ref={freehandCanvasRef}
        data-wiring-type="freehand"
        style={{
          position: 'absolute',
          top: 0,
          left: 0,
          display: 'block',
          transform: `scale(${zoom})`,
          transformOrigin: 'top left',
          pointerEvents: 'none',
          imageRendering: zoom < 1 ? 'auto' : 'pixelated',
        }}
      />
      <canvas
        ref={overlayCanvasRef}
        data-wiring-type="overlay"
        style={{
          position: 'absolute',
          top: 0,
          left: 0,
          display: 'block',
          transform: `scale(${zoom})`,
          transformOrigin: 'top left',
          pointerEvents: 'none',
          imageRendering: zoom < 1 ? 'auto' : 'pixelated',
        }}
      />
    </div>
  );
}
