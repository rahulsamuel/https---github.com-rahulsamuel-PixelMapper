export type SignalFlowExportFormat = "html" | "pdf" | "png";
export type SignalFlowExportMode = "color" | "mono";

type ExportBounds = {
  x: number;
  y: number;
  width: number;
  height: number;
};

type RenderedDiagram = {
  dataUrl: string;
  width: number;
  height: number;
};

const EXPORT_MARGIN = 32;
const PX_PER_MM = 7.2;
const PDF_TITLE_HEIGHT = 10;
const PDF_MARGIN = 10;
const COLOR_BACKGROUND = "#0a0a0a";
const MONO_BACKGROUND = "#ffffff";
const MONO_INK = "#111827";

const MONO_STYLES = `
[data-export-mode="mono"] div[style*="background-color"] { background-color: #ffffff !important; box-shadow: inset 0 0 0 1.5px ${MONO_INK} !important; }
[data-export-mode="mono"] button[style*="background-color"] { background-color: #ffffff !important; border: 1.5px solid ${MONO_INK} !important; }
[data-export-mode="mono"] [class*="text-white"] { color: ${MONO_INK} !important; }
[data-export-mode="mono"] svg path:not([stroke="transparent"]) { stroke: ${MONO_INK} !important; }
[data-export-mode="mono"] svg text { fill: ${MONO_INK} !important; }
[data-export-mode="mono"] svg text[data-cable-label] { stroke: #ffffff !important; fill: ${MONO_INK} !important; }
[data-export-mode="mono"] svg rect[data-cable-label-bg] { fill: #ffffff !important; stroke: ${MONO_INK} !important; }
`;

function toFileSlug(title: string): string {
  return title.trim().replace(/[^a-z0-9]+/gi, "-").replace(/^-|-$/g, "").toLowerCase() || "signal-flow";
}

function modeSuffix(mode: SignalFlowExportMode): string {
  return mode === "color" ? "color" : "no-color";
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function downloadUrl(url: string, filename: string): void {
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
}

function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  downloadUrl(url, filename);
  URL.revokeObjectURL(url);
}

function getRootScale(source: HTMLElement): number {
  const match = source.style.transform.match(/scale\(([^,)]+)/);
  const scale = match ? Number(match[1]) : 1;
  return Number.isFinite(scale) && scale > 0 ? scale : 1;
}

function getExportBounds(source: HTMLElement): ExportBounds {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  const addBounds = (x: number, y: number, width: number, height: number) => {
    if (![x, y, width, height].every(Number.isFinite) || width < 0 || height < 0) return;
    minX = Math.min(minX, x);
    minY = Math.min(minY, y);
    maxX = Math.max(maxX, x + width);
    maxY = Math.max(maxY, y + height);
  };

  const rootRect = source.getBoundingClientRect();
  const scale = getRootScale(source);
  source.querySelectorAll<HTMLElement>("[data-export-device], [data-export-port]").forEach((element) => {
    const rect = element.getBoundingClientRect();
    addBounds(
      (rect.left - rootRect.left) / scale,
      (rect.top - rootRect.top) / scale,
      rect.width / scale,
      rect.height / scale,
    );
  });

  source.querySelectorAll<SVGGraphicsElement>("svg path, svg circle, svg rect, svg text, svg line, svg polyline, svg polygon, svg ellipse").forEach((element) => {
    try {
      const box = element.getBBox();
      // getBBox is in local coordinates: include any translate offset on ancestor groups.
      let offsetX = 0;
      let offsetY = 0;
      for (let parent = element.parentElement; parent; parent = parent.parentElement) {
        const match = parent.getAttribute?.("transform")?.match(/translate\(\s*([-\d.]+)[\s,]+([-\d.]+)\s*\)/);
        if (match) {
          offsetX += Number(match[1]);
          offsetY += Number(match[2]);
        }
      }
      addBounds(box.x + offsetX, box.y + offsetY, box.width, box.height);
    } catch {
      // Some SVG elements do not expose a box until they are rendered.
    }
  });

  if (!Number.isFinite(minX)) {
    return { x: 0, y: 0, width: 320, height: 240 };
  }

  return {
    x: minX,
    y: minY,
    width: Math.max(1, maxX - minX),
    height: Math.max(1, maxY - minY),
  };
}

async function renderDiagramPng(source: HTMLElement, mode: SignalFlowExportMode): Promise<RenderedDiagram> {
  const background = mode === "color" ? COLOR_BACKGROUND : MONO_BACKGROUND;
  const bounds = getExportBounds(source);
  const width = Math.ceil(bounds.width + EXPORT_MARGIN * 2);
  const height = Math.ceil(bounds.height + EXPORT_MARGIN * 2);
  const stage = document.createElement("div");
  stage.style.cssText = `position:fixed;left:-${width + 200}px;top:0;width:${width}px;height:${height}px;overflow:hidden;pointer-events:none;`;

  const node = source.cloneNode(true) as HTMLElement;
  node.dataset.exportMode = mode;
  node.style.transform = "none";
  node.style.width = `${width}px`;
  node.style.height = `${height}px`;
  node.style.minWidth = `${width}px`;
  node.style.minHeight = `${height}px`;
  node.style.backgroundColor = background;

  const content = document.createElement("div");
  content.style.cssText = `position:absolute;left:${EXPORT_MARGIN - bounds.x}px;top:${EXPORT_MARGIN - bounds.y}px;width:${width}px;height:${height}px;`;
  while (node.firstChild) content.appendChild(node.firstChild);
  node.appendChild(content);

  if (mode === "mono") {
    const style = document.createElement("style");
    style.textContent = MONO_STYLES;
    node.prepend(style);
  }

  stage.appendChild(node);
  document.body.appendChild(stage);
  try {
    await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
    const { toPng } = await import("html-to-image");
    return {
      dataUrl: await toPng(node, {
        backgroundColor: background,
        width,
        height,
        pixelRatio: 2,
        cacheBust: true,
      }),
      width,
      height,
    };
  } finally {
    stage.remove();
  }
}

function buildHtmlDocument(title: string, imageUrl: string, mode: SignalFlowExportMode, width: number, height: number): string {
  const safeTitle = escapeHtml(title);
  const background = mode === "color" ? "#0a0a0a" : "#ffffff";
  const foreground = mode === "color" ? "#e5e7eb" : "#1f2937";
  const muted = mode === "color" ? "#9ca3af" : "#6b7280";
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${safeTitle}</title>
<style>html,body{margin:0;min-width:100%;min-height:100%;background:${background};color:${foreground};font-family:Arial,sans-serif}main{padding:32px;box-sizing:border-box}h1{font-size:20px;margin:0 0 8px}p{color:${muted};font-size:13px;margin:0 0 24px}img{display:block;width:${width}px;height:${height}px;max-width:100%;object-fit:contain;object-position:left top}</style>
</head>
<body><main><h1>${safeTitle}</h1><p>Signal Flow Diagram</p><img src="${imageUrl}" width="${width}" height="${height}" alt="${safeTitle}"></main></body>
</html>`;
}

async function exportHtml(node: HTMLElement, title: string, mode: SignalFlowExportMode): Promise<void> {
  const rendered = await renderDiagramPng(node, mode);
  const html = buildHtmlDocument(title, rendered.dataUrl, mode, rendered.width, rendered.height);
  const filename = `${toFileSlug(title)}-${modeSuffix(mode)}.html`;
  downloadBlob(new Blob([html], { type: "text/html;charset=utf-8" }), filename);
}

async function exportPdf(node: HTMLElement, title: string, mode: SignalFlowExportMode): Promise<void> {
  const rendered = await renderDiagramPng(node, mode);
  const { jsPDF } = await import("jspdf");
  const imageWidth = rendered.width / PX_PER_MM;
  const imageHeight = rendered.height / PX_PER_MM;
  const pageWidth = imageWidth + PDF_MARGIN * 2;
  const pageHeight = imageHeight + PDF_MARGIN * 2 + PDF_TITLE_HEIGHT;
  const pdf = new jsPDF({
    orientation: pageWidth >= pageHeight ? "landscape" : "portrait",
    unit: "mm",
    format: [pageWidth, pageHeight],
  });
  const isColor = mode === "color";
  const [bgR, bgG, bgB] = isColor ? [10, 10, 10] : [255, 255, 255];
  const [inkR, inkG, inkB] = isColor ? [229, 231, 235] : [31, 41, 55];

  pdf.setFillColor(bgR, bgG, bgB);
  pdf.rect(0, 0, pageWidth, pageHeight, "F");
  pdf.setTextColor(inkR, inkG, inkB);
  pdf.setFontSize(14);
  pdf.text(title, PDF_MARGIN, PDF_MARGIN + 4);
  pdf.addImage(rendered.dataUrl, "PNG", PDF_MARGIN, PDF_MARGIN + PDF_TITLE_HEIGHT, imageWidth, imageHeight);
  pdf.save(`${toFileSlug(title)}-${modeSuffix(mode)}.pdf`);
}

async function exportPng(node: HTMLElement, title: string, mode: SignalFlowExportMode): Promise<void> {
  const rendered = await renderDiagramPng(node, mode);
  downloadUrl(rendered.dataUrl, `${toFileSlug(title)}-${modeSuffix(mode)}.png`);
}

export async function downloadSignalFlow(
  format: SignalFlowExportFormat,
  mode: SignalFlowExportMode,
  node: HTMLElement,
  title: string
): Promise<void> {
  const safeTitle = title.trim() || "Signal Flow Diagram";
  if (format === "html") return exportHtml(node, safeTitle, mode);
  if (format === "pdf") return exportPdf(node, safeTitle, mode);
  return exportPng(node, safeTitle, mode);
}
