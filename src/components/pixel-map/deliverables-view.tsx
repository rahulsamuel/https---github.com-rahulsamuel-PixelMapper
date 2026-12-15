
"use client";

import { usePixelMap } from "@/contexts/pixel-map-context";
import type { RasterMapConfig, Screen, ActiveBounds } from "@/contexts/pixel-map-context";
import { Button } from "@/components/ui/button";
import { FileDown, FileCode, Printer, Monitor, Video, Music, Image, Layers, Cpu, Download, List, LayoutGrid } from "lucide-react";
import { useRef, useState, useMemo, useCallback, useEffect } from "react";
import { useToast } from "@/hooks/use-toast";
import { showFeedbackPrompt } from "@/components/feedback/feedback-prompt";
import { usePersistentState } from "@/hooks/use-persistent-state";
import { useDebouncedValue } from "@/hooks/use-debounced-value";

interface LedProduct {
  id: string;
  manufacturer: string;
  productName: string;
  tileWidthPx: number;
  tileHeightPx: number;
  tileWidthMm?: number | null;
  tileHeightMm?: number | null;
  [key: string]: any;
}

interface ScreenProductInfo {
  key: string;
  manufacturer: string;
  productName: string;
  dimensions: string;
}

function gcd(a: number, b: number): number {
  return b === 0 ? a : gcd(b, a % b);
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
  const gcf = (a: number, b: number): number => b === 0 ? a : gcf(b, a % b);
  const divisor = gcf(bestNumerator, bestDenominator);
  return `${whole} ${bestNumerator / divisor}/${bestDenominator / divisor}`;
}

function fmtFeetInches(mm: number): string {
  const totalInches = mm / 25.4;
  const feet = Math.floor(totalInches / 12);
  const remainingInches = totalInches - feet * 12;
  return `${feet}' ${formatFractionalInch(remainingInches)}"`;
}

function formatPhysicalDimensions(widthMm: number, heightMm: number): string {
  if (!widthMm || !heightMm) return 'N/A';
  const metricMm = `${Math.round(widthMm).toLocaleString()} × ${Math.round(heightMm).toLocaleString()} mm`;
  const metricM = `${(widthMm / 1000).toFixed(2)} × ${(heightMm / 1000).toFixed(2)} m`;
  const imperialIn = `${(widthMm / 25.4).toFixed(1)}" × ${(heightMm / 25.4).toFixed(1)}"`;
  const imperialFt = `${fmtFeetInches(widthMm)} × ${fmtFeetInches(heightMm)}`;
  return `${metricMm} (${metricM}) | ${imperialFt} (${imperialIn})`;
}

export function DeliverablesView() {
  const {
    screens,
    currentScreen,
    projectNumber,
    versionNumber,
    projectNotes,
    projectName,
    mediaServer,
    preferredCodec,
    videoContainer,
    frameRate,
    audioEmbedded,
    samplingRate,
    audioBitRate,
    imageFormat,
    products,
    createScreenContentCanvas,
    includeTextOverlaysInDownload,
    deliverablesScreenIds,
    setDeliverablesScreenIds,
  } = usePixelMap();

  const { toast } = useToast();
  const contentRef = useRef<HTMLDivElement>(null);
  const [isExporting, setIsExporting] = useState(false);
  const [pixelMapImages, setPixelMapImages] = useState<Record<string, string>>({});
  const [showScreenSelector, setShowScreenSelector] = useState(false);
  const [screenPreviewMode, setScreenPreviewMode] = usePersistentState<'list' | 'cards'>('deliverables:screenPreviewMode', 'list');

  const selectedScreens = useMemo(() => {
    if (deliverablesScreenIds.length === 0) return screens;
    return screens.filter(s => deliverablesScreenIds.includes(s.id));
  }, [screens, deliverablesScreenIds]);

  const toggleScreenInclusion = (screenId: string) => {
    setDeliverablesScreenIds(prev =>
      prev.length === 0
        ? screens.filter(s => s.id !== screenId).map(s => s.id)
        : prev.includes(screenId)
          ? prev.filter(id => id !== screenId)
          : [...prev, screenId]
    );
  };

  const selectAllScreens = () => setDeliverablesScreenIds([]);
  const deselectAllScreens = () => setDeliverablesScreenIds(screens.map(s => s.id));

  const safeFileName = useMemo(() => {
    const name = (projectName || currentScreen.name || 'Untitled').replace(/[^a-zA-Z0-9_-]/g, '_');
    const num = (projectNumber || 'NA').replace(/[^a-zA-Z0-9_-]/g, '_');
    const ver = (versionNumber || '1.0').replace(/[^a-zA-Z0-9_-]/g, '_');
    return `CONTENT_DELIVERABLES_${name}_${num}_${ver}`;
  }, [projectName, currentScreen.name, projectNumber, versionNumber]);

  const debouncedSelectedScreens = useDebouncedValue(selectedScreens, 150);

  // Generate per-screen pixel map previews using the canvas renderer
  useEffect(() => {
    const generatePreviews = () => {
      const images: Record<string, string> = {};
      for (const screen of debouncedSelectedScreens) {
        const effectiveWidth = screen.sections.length > 0
          ? screen.sections.reduce((total, section) => total + section.columnCount, 0)
            + (screen.leftHalfTile ? 1 : 0) + (screen.rightHalfTile ? 1 : 0)
          : screen.dimensions.screenWidth + (screen.leftHalfTile ? 1 : 0) + (screen.rightHalfTile ? 1 : 0);
        const effectiveHeight = screen.dimensions.screenHeight + (screen.topHalfTile ? 1 : 0) + (screen.bottomHalfTile ? 1 : 0);
        const fullBounds = { minX: 0, minY: 0, maxX: effectiveWidth - 1, maxY: effectiveHeight - 1 };
        const canvas = createScreenContentCanvas?.(screen, fullBounds, includeTextOverlaysInDownload);
        if (canvas) {
          images[screen.id] = canvas.toDataURL('image/png');
        }
      }
      setPixelMapImages(images);
    };
    generatePreviews();
  }, [debouncedSelectedScreens, createScreenContentCanvas, includeTextOverlaysInDownload]);

  const screenData = useMemo(() => {
    return selectedScreens.map((screen, idx) => {
      const activeTileCount = screen.tiles.filter(t => !t.deleted).length;
      const hasSections = screen.sections.length > 0;
      const halfColumns = (screen.leftHalfTile ? 0.5 : 0) + (screen.rightHalfTile ? 0.5 : 0);
      const halfRows = (screen.topHalfTile ? 0.5 : 0) + (screen.bottomHalfTile ? 0.5 : 0);
      const effectiveHeightTiles = screen.dimensions.screenHeight + halfRows;
      const effectiveWidthTiles = screen.dimensions.screenWidth + halfColumns;
      const resWidth = hasSections
        ? screen.sections.reduce((total, section) => total + section.columnCount * section.tileWidthPx, 0)
          + halfColumns * (screen.sections[0]?.tileWidthPx ?? screen.dimensions.tileWidth)
        : effectiveWidthTiles * screen.dimensions.tileWidth;
      const resHeight = hasSections
        ? (screen.sections[0]?.tileHeightPx ?? screen.dimensions.tileHeight) * effectiveHeightTiles
        : effectiveHeightTiles * screen.dimensions.tileHeight;
      const totalPixels = resWidth * resHeight;
      const g = gcd(resWidth, resHeight);
      const aspectRatio = `${resWidth / g}:${resHeight / g}`;
      const sectionProducts = hasSections
        ? screen.sections.map(section => ({ section, product: products.find((p: LedProduct) => p.id === section.productId) }))
        : [{ section: null, product: products.find((p: LedProduct) => p.id === screen.selectedProductId) }];
      const ledProducts = sectionProducts.reduce<ScreenProductInfo[]>((result, entry) => {
        if (!entry.product) return result;
        const widthMm = entry.section?.tileWidthMm ?? entry.product.tileWidthMm;
        const heightMm = entry.section?.tileHeightMm ?? entry.product.tileHeightMm;
        const sizeLabel = widthMm && heightMm ? ` (${Math.round(widthMm)}x${Math.round(heightMm)})` : '';
        const key = `${entry.product.id}:${widthMm ?? ''}:${heightMm ?? ''}`;
        if (result.some(item => item.key === key)) return result;
        result.push({
          key,
          manufacturer: entry.product.manufacturer,
          productName: `${entry.product.productName}${sizeLabel}`,
          dimensions: `${entry.product.tileWidthPx} × ${entry.product.tileHeightPx} px`,
        });
        const halfWidthScale = (screen.leftHalfTile || screen.rightHalfTile) ? 0.5 : 1;
        const halfHeightScale = (screen.topHalfTile || screen.bottomHalfTile) ? 0.5 : 1;
        if (halfWidthScale < 1 || halfHeightScale < 1) {
          const halfWidthMm = (widthMm ?? 0) * halfWidthScale;
          const halfHeightMm = (heightMm ?? 0) * halfHeightScale;
          const halfSizeLabel = halfWidthMm && halfHeightMm ? ` (${Math.round(halfWidthMm)}x${Math.round(halfHeightMm)})` : '';
          result.push({
            key: `${key}:half`,
            manufacturer: entry.product.manufacturer,
            productName: `${entry.product.productName} Half Tile${halfSizeLabel}`,
            dimensions: `${Math.round(entry.product.tileWidthPx * halfWidthScale)} × ${Math.round(entry.product.tileHeightPx * halfHeightScale)} px`,
          });
        }
        return result;
      }, []);
      const ledProductDimensions = ledProducts.map(product => product.dimensions).join(' / ') || 'N/A';
      const ledManufacturer = Array.from(new Set(ledProducts.map(product => product.manufacturer))).join(' / ') || 'N/A';
      const ledProductName = ledProducts.map(product => product.productName).join(' / ') || 'N/A';
      const screenRes = `${resWidth.toLocaleString()} × ${resHeight.toLocaleString()} px`;
      let physWmm = 0;
      let physHmm = 0;
      if (hasSections) {
        physWmm = screen.sections.reduce((sum, section) => sum + (section.tileWidthMm || 0) * section.columnCount, 0)
          + halfColumns * (screen.sections[0]?.tileWidthMm || 0);
        physHmm = (screen.sections[0]?.tileHeightMm || 0) * effectiveHeightTiles;
      } else {
        const screenProduct = products.find((p: LedProduct) => p.id === screen.selectedProductId);
        const tileWmm = (screenProduct?.tileWidthMm as number | undefined) || screen.customTileWidthMm || 0;
        const tileHmm = (screenProduct?.tileHeightMm as number | undefined) || screen.customTileHeightMm || 0;
        physWmm = tileWmm * (screen.dimensions.screenWidth + halfColumns);
        physHmm = tileHmm * effectiveHeightTiles;
      }
      const physicalDimensions = formatPhysicalDimensions(physWmm, physHmm);
      const containerExtension = videoContainer.trim().toLowerCase().replace(/^\./, '') || 'mp4';
      const safeProjectName = (projectName || 'Untitled').replace(/[^a-zA-Z0-9_-]/g, '_');
      const safeScreenName = (screen.name || 'Screen').replace(/[^a-zA-Z0-9_-]/g, '_');
      const versionLabel = (versionNumber || '1').replace(/^v/i, '').replace(/\.0$/, '');
      const contentFileName = `${safeProjectName}_${safeScreenName}_V${versionLabel}.${containerExtension}`;
      const pixelMapFileName = `PIXEL_MAP_${safeScreenName}_${resWidth}x${resHeight}.png`;
      const previewImage = pixelMapImages[screen.id];

      return {
        screen, idx, activeTileCount, resWidth, resHeight, totalPixels, aspectRatio,
        ledProductDimensions, ledManufacturer, ledProductName,
        screenRes, contentFileName, pixelMapFileName, previewImage,
        physicalDimensions,
      };
    });
  }, [selectedScreens, products, projectNumber, projectName, versionNumber, videoContainer, pixelMapImages]);

  // Per-screen output info derived from user-selected output count and resolution
  const screenOutputs = useMemo(() => {
    return selectedScreens.map(screen => {
      const count = screen.outputCount ?? 1;
      const preset = screen.outputResolutionPreset ?? 'content';
      let resLabel = 'Match Content';
      if (preset === '1920x1080') resLabel = '1920 × 1080 px';
      else if (preset === '3840x2160') resLabel = '3840 × 2160 px';
      else if (preset === '4096x2160') resLabel = '4096 × 2160 px';
      else if (preset === 'custom') {
        const w = screen.outputResolutionWidth ?? 0;
        const h = screen.outputResolutionHeight ?? 0;
        resLabel = w && h ? `${w.toLocaleString()} × ${h.toLocaleString()} px` : 'Custom (not set)';
      }
      return { screenName: screen.name, outputCount: count, resolutionLabel: resLabel };
    });
  }, [selectedScreens]);

  const handleDownloadPdf = useCallback(async () => {
    if (!contentRef.current) return;
    setIsExporting(true);
    try {
      const { toCanvas } = await import("html-to-image");
      const { jsPDF } = await import("jspdf");
      const reportElement = contentRef.current.querySelector<HTMLElement>('[data-deliverables-report]') ?? contentRef.current;
      const canvas = await toCanvas(reportElement, {
        backgroundColor: '#FFFFFF',
        pixelRatio: 2,
        filter: (node) => !(node instanceof Element && node.classList.contains('no-print')),
      });

      const pdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
      const pageWidth = pdf.internal.pageSize.getWidth();
      const pageHeight = pdf.internal.pageSize.getHeight();
      const margin = 10;
      const footerHeight = 10;
      const imageWidth = pageWidth - margin * 2;
      const imageScale = imageWidth / canvas.width;
      const imageHeightPerPage = pageHeight - margin * 2 - footerHeight;
      const sourceHeightPerPage = Math.max(1, Math.floor(imageHeightPerPage / imageScale));
      const pageCount = Math.ceil(canvas.height / sourceHeightPerPage);

      for (let pageIndex = 0; pageIndex < pageCount; pageIndex += 1) {
        if (pageIndex > 0) pdf.addPage();
        const sourceY = pageIndex * sourceHeightPerPage;
        const sourceHeight = Math.min(sourceHeightPerPage, canvas.height - sourceY);
        const pageCanvas = document.createElement('canvas');
        pageCanvas.width = canvas.width;
        pageCanvas.height = sourceHeight;
        const pageContext = pageCanvas.getContext('2d');
        if (!pageContext) throw new Error('Could not prepare the PDF page.');
        pageContext.fillStyle = '#FFFFFF';
        pageContext.fillRect(0, 0, pageCanvas.width, pageCanvas.height);
        pageContext.drawImage(canvas, 0, sourceY, canvas.width, sourceHeight, 0, 0, canvas.width, sourceHeight);

        pdf.addImage(
          pageCanvas.toDataURL('image/png'),
          'PNG',
          margin,
          margin,
          imageWidth,
          sourceHeight * imageScale,
        );
        pdf.setDrawColor(226, 232, 240);
        pdf.line(margin, pageHeight - footerHeight, pageWidth - margin, pageHeight - footerHeight);
        pdf.setFontSize(8);
        pdf.setTextColor(100, 116, 139);
        pdf.text('Generated by www.MapMyLED.com · Content Deliverables', margin, pageHeight - 4);
        pdf.text(`Page ${pageIndex + 1} of ${pageCount}`, pageWidth - margin, pageHeight - 4, { align: 'right' });
      }

      pdf.save(`${safeFileName}.pdf`);
      showFeedbackPrompt('deliverables_pdf');
      toast({ title: "PDF Exported", description: "Your content deliverables have been downloaded." });
    } catch (error) {
      console.error("PDF Export failed", error);
      toast({ title: "Export Failed", description: "Could not generate PDF.", variant: "destructive" });
    } finally {
      setIsExporting(false);
    }
  }, [safeFileName, toast]);

  const handleDownloadHtml = useCallback(() => {
    const htmlContent = buildHtmlReport({
      projectName: projectName || currentScreen.name,
      projectNumber,
      versionNumber,
      projectNotes,
      mediaServer,
      preferredCodec,
      videoContainer,
      frameRate,
      audioEmbedded,
      samplingRate,
      audioBitRate,
      imageFormat,
      screenOutputs,
      screenData,
      screenPreviewMode,
    });
    const blob = new Blob([htmlContent], { type: 'text/html' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${safeFileName}.html`;
    link.click();
    URL.revokeObjectURL(url);
    showFeedbackPrompt('deliverables_html');
    toast({ title: "HTML Exported", description: "Standalone content deliverables downloaded." });
  }, [projectName, currentScreen.name, projectNumber, versionNumber, projectNotes, mediaServer, preferredCodec, videoContainer, frameRate, audioEmbedded, samplingRate, audioBitRate, imageFormat, screenOutputs, screenData, screenPreviewMode, safeFileName, toast]);

  const handleDownloadPixelMap = useCallback((sd: typeof screenData[number]) => {
    if (!sd.previewImage) return;
    const link = document.createElement('a');
    link.href = sd.previewImage;
    link.download = sd.pixelMapFileName;
    link.click();
    showFeedbackPrompt('deliverables_pixel_map');
    toast({ title: "Pixel Map Downloaded", description: `${sd.screen.name} pixel map saved as PNG.` });
  }, [toast]);

  const scrollToPixelMap = useCallback((screenId: string) => {
    document.getElementById(`pixel-map-${screenId}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }, []);

  return (
    <div className="w-[1000px] space-y-6 pb-20" style={{ background: '#13151d' }}>
      <div className="no-print flex flex-wrap items-center justify-end gap-3 bg-[#13151d] p-4">
        <Button variant="outline" size="sm" onClick={() => setShowScreenSelector(v => !v)} className="border-slate-500 bg-transparent text-white hover:bg-slate-800 hover:text-white">
          <Monitor className="mr-2 size-4" /> Screens ({selectedScreens.length}/{screens.length})
        </Button>
        <div className="flex items-center rounded-md border border-slate-500 bg-slate-800 p-0.5" role="group" aria-label="Screen preview layout">
          <button
            type="button"
            aria-pressed={screenPreviewMode === 'list'}
            onClick={() => setScreenPreviewMode('list')}
            className={`inline-flex items-center gap-1.5 rounded px-2.5 py-1.5 text-xs font-medium transition-colors ${screenPreviewMode === 'list' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-300 hover:bg-slate-700 hover:text-white'}`}
          >
            <List className="size-3.5" /> List
          </button>
          <button
            type="button"
            aria-pressed={screenPreviewMode === 'cards'}
            onClick={() => setScreenPreviewMode('cards')}
            className={`inline-flex items-center gap-1.5 rounded px-2.5 py-1.5 text-xs font-medium transition-colors ${screenPreviewMode === 'cards' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-300 hover:bg-slate-700 hover:text-white'}`}
          >
            <LayoutGrid className="size-3.5" /> Cards
          </button>
        </div>
        <Button variant="outline" size="sm" onClick={handleDownloadHtml} className="border-slate-500 bg-transparent text-white hover:bg-slate-800 hover:text-white">
          <FileCode className="mr-2 size-4" /> Export HTML
        </Button>
        <Button variant="outline" size="sm" onClick={handleDownloadPdf} disabled={isExporting} className="border-slate-500 bg-transparent text-white hover:bg-slate-800 hover:text-white">
          <FileDown className="mr-2 size-4" /> {isExporting ? 'Generating...' : 'Download PDF'}
        </Button>
        <Button variant="default" size="sm" onClick={() => window.print()}>
          <Printer className="mr-2 size-4" /> Print
        </Button>
      </div>
      <div ref={contentRef} className="rounded-2xl overflow-hidden" style={{ background: '#13151d' }}>
        <div data-deliverables-report className="max-w-[900px] mx-auto bg-white rounded-2xl overflow-hidden">
          {/* ─── Header with embedded project info ─── */}
          <div className="px-12 py-10 text-white" style={{ background: '#0F172A' }}>
            <div className="flex justify-between items-start mb-8">
              <div>
                <h1 className="font-headline text-3xl font-bold tracking-tight">Content Deliverables</h1>
                <p className="text-sm text-slate-400 mt-2">{projectName || currentScreen.name}</p>
              </div>
              <div className="text-right">
                <span className="inline-block text-sm font-semibold px-4 py-1.5 rounded-full" style={{ background: '#2563EB' }}>
                  v{versionNumber || '1.0'}
                </span>
              </div>
            </div>
            <div className="grid grid-cols-3 gap-6 pt-6 border-t border-slate-700">
              <HeaderField label="Project Number" value={projectNumber || 'Unassigned'} />
              <HeaderField label="Revision" value={`v${versionNumber || '1.0'}`} />
              <HeaderField label="Total Screens" value={String(selectedScreens.length)} />
            </div>
            {showScreenSelector && (
              <div className="no-print mt-4 rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
                <div className="mb-4 flex items-center justify-between">
                  <div>
                    <h3 className="font-headline text-sm font-bold text-slate-800">Screens in Content Deliverables</h3>
                    <p className="mt-1 text-xs text-slate-500">Select which screens to include in the deliverables report. Unchecked screens are hidden from all sections.</p>
                  </div>
                  <div className="flex gap-2">
                    <Button variant="ghost" size="sm" onClick={selectAllScreens} className="text-xs">Select All</Button>
                    <Button variant="ghost" size="sm" onClick={deselectAllScreens} className="text-xs">Deselect All</Button>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  {screens.map(screen => {
                    const included = deliverablesScreenIds.length === 0 || deliverablesScreenIds.includes(screen.id);
                    return (
                      <label key={screen.id} className="flex cursor-pointer items-center gap-3 rounded-lg border border-slate-200 px-4 py-3 transition-colors hover:bg-slate-50">
                        <input
                          type="checkbox"
                          checked={included}
                          onChange={() => toggleScreenInclusion(screen.id)}
                          className="size-4 rounded border-slate-300"
                        />
                        <span className="text-sm font-medium text-slate-700">{screen.name}</span>
                      </label>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          {/* ─── Body ─── */}
          <div className="p-12 space-y-10">
            {/* Section 1: LED Screen Configuration */}
            <ReportSection icon={<Monitor className="size-4" />} title="LED Screen Configuration">
              {screenPreviewMode === 'list' ? (
                <div className="border border-slate-200 rounded-lg overflow-hidden">
                  <div className="grid grid-cols-[minmax(180px,1.1fr)_minmax(180px,1.2fr)_minmax(130px,0.9fr)_minmax(130px,0.9fr)] bg-slate-50 border-b border-slate-200 px-4 py-3 text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                    <span>Map Preview</span>
                    <span>Screen Name</span>
                    <span>Resolution</span>
                    <span>Aspect Ratio</span>
                  </div>
                  {screenData.map((sd) => (
                    <div key={sd.screen.id} className="grid grid-cols-[minmax(180px,1.1fr)_minmax(180px,1.2fr)_minmax(130px,0.9fr)_minmax(130px,0.9fr)] items-center gap-4 border-b border-slate-100 px-4 py-4 last:border-b-0">
                      <button
                        type="button"
                        onClick={() => scrollToPixelMap(sd.screen.id)}
                        className="flex h-16 w-24 shrink-0 items-center justify-center overflow-hidden rounded bg-slate-900 ring-offset-2 transition hover:ring-2 hover:ring-blue-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
                        title={`Jump to ${sd.screen.name} pixel map`}
                      >
                        {sd.previewImage ? (
                          <img src={sd.previewImage} alt={`Pixel map ${sd.screen.name}`} className="h-full w-full object-contain" />
                        ) : (
                          <Layers className="size-5 text-slate-500" />
                        )}
                      </button>
                      <div className="min-w-0">
                        <p className="truncate text-sm font-bold text-slate-800">{sd.screen.name}</p>
                        <p className="mt-1 text-xs text-slate-500">{sd.activeTileCount} panels · {sd.totalPixels.toLocaleString()} pixels</p>
                      </div>
                      <p className="text-sm font-medium text-slate-700" style={{ fontVariantNumeric: 'tabular-nums' }}>{sd.screenRes}</p>
                      <p className="text-sm font-medium text-slate-700" style={{ fontVariantNumeric: 'tabular-nums' }}>{sd.aspectRatio} <span className="text-xs text-slate-400">({(sd.resWidth / sd.resHeight).toFixed(2)}:1)</span></p>
                    </div>
                  ))}
                </div>
              ) : (
                screenData.map((sd) => (
                  <div key={sd.screen.id} className="border border-slate-200 rounded-lg overflow-hidden">
                    <div className="grid grid-cols-2">
                      <button
                        type="button"
                        onClick={() => scrollToPixelMap(sd.screen.id)}
                        className="bg-slate-900 flex items-center justify-center p-6 min-h-[200px] transition hover:bg-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-blue-500"
                        title={`Jump to ${sd.screen.name} pixel map`}
                      >
                        {sd.previewImage ? (
                          <img src={sd.previewImage} alt={`Pixel map ${sd.screen.name}`} className="max-w-full max-h-[250px] object-contain" />
                        ) : (
                          <div className="text-slate-500 text-sm text-center">
                            <Layers className="size-8 mx-auto mb-2 opacity-50" />
                            No pixel map generated
                          </div>
                        )}
                      </button>
                      <div className="p-6 space-y-3">
                        <h4 className="font-headline text-sm font-bold text-slate-800 mb-3">{sd.screen.name}</h4>
                        <DataRow label="Screen Resolution" value={sd.screenRes} />
                        <DataRow label="Physical Dimensions" value={sd.physicalDimensions} />
                        <DataRow label="Aspect Ratio" value={sd.aspectRatio} />
                        <DataRow label="Total Pixels" value={sd.totalPixels.toLocaleString()} />
                        <DataRow label="Total Panels" value={String(sd.activeTileCount)} />
                      </div>
                    </div>
                  </div>
                ))
              )}
            </ReportSection>

            {/* Section 2: Media Server & Playback Requirements */}
            <ReportSection icon={<Video className="size-4" />} title="Media Server & Playback Requirements">
              <div className="grid grid-cols-2 gap-4 mb-4">
                <SpecCard label="Selected Media Server" value={mediaServer || 'None'} />
                <SpecCard label="Total Outputs" value={String(screenOutputs.reduce((sum, o) => sum + o.outputCount, 0))} />
              </div>

              {/* Per-screen output table */}
              <div className="border border-slate-200 rounded-lg overflow-hidden mb-4">
                <table className="w-full text-xs">
                  <thead className="bg-slate-50 border-b border-slate-200">
                    <tr>
                      <th className="text-left px-4 py-2 font-semibold text-slate-600">Screen</th>
                      <th className="text-right px-4 py-2 font-semibold text-slate-600">Number of Outputs</th>
                      <th className="text-right px-4 py-2 font-semibold text-slate-600">Output Resolution</th>
                    </tr>
                  </thead>
                  <tbody>
                    {screenOutputs.map((o, i) => (
                      <tr key={i} className="border-b border-slate-100 last:border-b-0">
                        <td className="px-4 py-2 text-slate-700 font-medium">{o.screenName}</td>
                        <td className="px-4 py-2 text-right text-slate-700" style={{ fontVariantNumeric: 'tabular-nums' }}>{o.outputCount}</td>
                        <td className="px-4 py-2 text-right text-slate-700" style={{ fontVariantNumeric: 'tabular-nums' }}>{o.resolutionLabel}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="grid grid-cols-3 gap-4">
                {/* Video */}
                <div className="border border-slate-200 rounded-lg p-5 space-y-3">
                  <div className="flex items-center gap-2 mb-2">
                    <Video className="size-4" style={{ color: '#2563EB' }} />
                    <h5 className="text-xs font-semibold uppercase tracking-wider" style={{ color: '#2563EB' }}>Video</h5>
                  </div>
                  <DataRow label="Frame Rate" value={`${frameRate} fps`} />
                  <DataRow label="Preferred Codec" value={preferredCodec} />
                  <DataRow label="Container" value={videoContainer} />
                </div>

                {/* Audio */}
                <div className="border border-slate-200 rounded-lg p-5 space-y-3">
                  <div className="flex items-center gap-2 mb-2">
                    <Music className="size-4" style={{ color: '#2563EB' }} />
                    <h5 className="text-xs font-semibold uppercase tracking-wider" style={{ color: '#2563EB' }}>Audio</h5>
                  </div>
                  <DataRow label="Delivery" value={audioEmbedded ? 'Embedded' : 'Separate'} />
                  <DataRow label="Sampling Rate" value={samplingRate} />
                  <DataRow label="Bit Rate" value={audioBitRate} />
                </div>

                {/* Image */}
                <div className="border border-slate-200 rounded-lg p-5 space-y-3">
                  <div className="flex items-center gap-2 mb-2">
                    <Image className="size-4" style={{ color: '#2563EB' }} />
                    <h5 className="text-xs font-semibold uppercase tracking-wider" style={{ color: '#2563EB' }}>Image</h5>
                  </div>
                  <DataRow label="File Format" value={imageFormat} />
                </div>
              </div>
            </ReportSection>

            {/* Section 3: Pixel Map Generator */}
            <ReportSection icon={<Cpu className="size-4" />} title="Pixel Map Generator">
              {screenData.map((sd) => (
                <div id={`pixel-map-${sd.screen.id}`} key={sd.screen.id} className="scroll-mt-6 border border-slate-200 rounded-lg overflow-hidden mb-4 last:mb-0">
                  <div className="grid grid-cols-2">
                    {/* Left: Pixel map preview (clickable to download) */}
                    <div className="bg-slate-900 flex flex-col items-center justify-center p-6 min-h-[200px] relative group">
                      {sd.previewImage ? (
                        <>
                          <img src={sd.previewImage} alt={`Pixel map ${sd.screen.name}`} className="max-w-full max-h-[250px] object-contain" />
                          <button
                            onClick={() => handleDownloadPixelMap(sd)}
                            className="no-print mt-3 flex items-center gap-1.5 text-xs bg-blue-600 text-white rounded px-3 py-1.5 hover:bg-blue-700 transition-colors"
                          >
                            <Download className="size-3" /> Download PNG
                          </button>
                        </>
                      ) : (
                        <div className="text-slate-500 text-sm text-center">
                          <Layers className="size-8 mx-auto mb-2 opacity-50" />
                          No preview available
                        </div>
                      )}
                    </div>
                    {/* Right: Screen info */}
                    <div className="p-6 space-y-3">
                      <h4 className="font-headline text-sm font-bold text-slate-800 mb-3">{sd.screen.name}</h4>
                      <DataRow label="Screen Resolution" value={sd.screenRes} />
                      <DataRow label="LED Manufacturer" value={sd.ledManufacturer} />
                      <DataRow label="LED Product" value={sd.ledProductName} />
                      <DataRow label="LED Product Dimensions" value={sd.ledProductDimensions} />
                      <DataRow label="Aspect Ratio" value={sd.aspectRatio} />
                      <DataRow label="Content File Name" value={sd.contentFileName} small />
                    </div>
                  </div>
                </div>
              ))}
            </ReportSection>

            {/* Delivery Instructions */}
            {projectNotes && (
              <ReportSection icon={<FileCode className="size-4" />} title="Delivery Instructions">
                <div className="bg-slate-50 border border-slate-200 rounded-lg p-5 text-sm leading-relaxed text-slate-600 whitespace-pre-wrap">
                  {projectNotes}
                </div>
              </ReportSection>
            )}
          </div>

          {/* Footer */}
          <div className="px-12 py-6 bg-slate-50 border-t border-slate-200 text-center">
            <p className="text-xs text-slate-400 font-medium">
              Generated by <a href="https://www.MapMyLED.com" className="font-semibold" style={{ color: '#2563EB' }}>www.MapMyLED.com</a> · {new Date().toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' })}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

// ─── Helper Components ────────────────────────────

function HeaderField({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="text-[10px] uppercase tracking-wider text-slate-500 font-semibold mb-1">{label}</p>
      <p className="text-sm font-semibold text-white">{value}</p>
    </div>
  );
}

function ReportSection({ icon, title, children }: { icon: React.ReactNode; title: string; children: React.ReactNode }) {
  return (
    <div>
      <div className="flex items-center gap-2 mb-4">
        <span style={{ color: '#2563EB' }}>{icon}</span>
        <h3 className="font-headline text-xs font-semibold uppercase tracking-wider" style={{ color: '#2563EB' }}>
          {title}
        </h3>
        <div className="flex-1 h-px bg-slate-200" />
      </div>
      <div className="space-y-3">{children}</div>
    </div>
  );
}

function DataRow({ label, value, small }: { label: string; value: string; small?: boolean }) {
  return (
    <div className="flex justify-between items-center text-xs py-1">
      <span className="text-slate-500">{label}</span>
      <span className={`font-semibold text-slate-800 text-right ${small ? 'text-[10px] break-all' : ''}`} style={{ fontVariantNumeric: 'tabular-nums' }}>
        {value}
      </span>
    </div>
  );
}

function SpecCard({ label, value }: { label: string; value: string }) {
  return (
    <div className="bg-slate-50 border border-slate-200 rounded-lg p-5">
      <p className="text-[10px] uppercase tracking-wider text-slate-500 font-semibold mb-2">{label}</p>
      <p className="font-bold text-slate-800 text-sm" style={{ fontVariantNumeric: 'tabular-nums' }}>{value}</p>
    </div>
  );
}

// ─── HTML Report Builder ────────────────────────────

function buildHtmlReport(opts: {
  projectName: string;
  projectNumber: string;
  versionNumber: string;
  projectNotes: string;
  mediaServer: string;
  preferredCodec: string;
  videoContainer: string;
  frameRate: string;
  audioEmbedded: boolean;
  samplingRate: string;
  audioBitRate: string;
  imageFormat: string;
  screenOutputs: { screenName: string; outputCount: number; resolutionLabel: string }[];
  screenData: any[];
  screenPreviewMode: 'list' | 'cards';
}): string {
  const { projectName, projectNumber, versionNumber, projectNotes, mediaServer, preferredCodec, videoContainer, frameRate, audioEmbedded, samplingRate, audioBitRate, imageFormat, screenOutputs, screenData, screenPreviewMode } = opts;

  const screenConfigHtml = screenPreviewMode === 'list'
    ? `
      <div class="screen-list">
        <div class="screen-list-header"><span>Map Preview</span><span>Screen Name</span><span>Resolution</span><span>Aspect Ratio</span></div>
        ${screenData.map(sd => `
          <div class="screen-list-row">
            <a href="#pixel-map-${sd.screen.id}" class="list-preview" title="Jump to ${sd.screen.name} pixel map">
              ${sd.previewImage ? `<img src="${sd.previewImage}" alt="Pixel map ${sd.screen.name}" />` : '<div class="empty-preview">No preview</div>'}
            </a>
            <div class="list-screen-name"><strong>${sd.screen.name}</strong><span>${sd.activeTileCount} panels · ${sd.totalPixels.toLocaleString()} pixels</span></div>
            <strong class="list-value">${sd.screenRes}</strong>
            <strong class="list-value">${sd.aspectRatio} <span class="muted-value">(${(sd.resWidth / sd.resHeight).toFixed(2)}:1)</span></strong>
          </div>`).join('')}
      </div>`
    : screenData.map(sd => `
    <div class="screen-card">
      <div class="screen-grid">
        <a href="#pixel-map-${sd.screen.id}" class="preview-block preview-jump" title="Jump to ${sd.screen.name} pixel map">${sd.previewImage ? `<img src="${sd.previewImage}" alt="Pixel map ${sd.screen.name}" />` : '<div class="empty-preview">No pixel map generated</div>'}</a>
        <div class="screen-info">
          <h4>${sd.screen.name}</h4>
          <div class="detail-row"><span>Screen Resolution</span><strong>${sd.screenRes}</strong></div>
          <div class="detail-row"><span>Aspect Ratio</span><strong>${sd.aspectRatio}</strong></div>
          <div class="detail-row"><span>Total Pixels</span><strong>${sd.totalPixels.toLocaleString()}</strong></div>
          <div class="detail-row"><span>Total Panels</span><strong>${sd.activeTileCount}</strong></div>
        </div>
      </div>
    </div>`).join('');

  const pixelMapHtml = screenData.map((sd, i) => `
    <div id="pixel-map-${sd.screen.id}" class="screen-card">
      <div class="screen-grid">
        <div class="preview-block">${sd.previewImage ? `<a href="${sd.previewImage}" download="${sd.pixelMapFileName}" class="pixel-map-download" title="Click to download pixel map"><img src="${sd.previewImage}" alt="${sd.screen.name}" /><span class="download-badge"><svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg> Download PNG</span></a>` : '<div class="empty-preview">No preview available</div>'}</div>
        <div class="screen-info">
          <h4>${sd.screen.name}</h4>
          <div class="detail-row"><span>Screen Resolution</span><strong>${sd.screenRes}</strong></div>
          <div class="detail-row"><span>LED Manufacturer</span><strong>${sd.ledManufacturer}</strong></div>
          <div class="detail-row"><span>LED Product</span><strong>${sd.ledProductName}</strong></div>
          <div class="detail-row"><span>LED Product Dimensions</span><strong>${sd.ledProductDimensions}</strong></div>
          <div class="detail-row"><span>Physical Dimensions</span><strong>${sd.physicalDimensions}</strong></div>
          <div class="detail-row"><span>Aspect Ratio</span><strong>${sd.aspectRatio}</strong></div>
          <div class="detail-row"><span>Content File Name</span><strong class="mono small">${sd.contentFileName}</strong></div>
        </div>
      </div>
    </div>`).join('');

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>Content Deliverables - ${projectName}</title>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=Space+Grotesk:wght@500;600;700&display=swap" rel="stylesheet">
<style>
  :root {
    --slate-900: #0F172A; --slate-800: #1E293B; --slate-700: #334155;
    --slate-600: #475569; --slate-500: #64748B; --slate-400: #94A3B8;
    --slate-300: #CBD5E1; --slate-200: #E2E8F0; --slate-100: #F1F5F9;
    --slate-50: #F8FAFC; --blue-600: #2563EB; --blue-500: #3B82F6;
  }
  * { margin: 0; padding: 0; box-sizing: border-box; }
  body { background: #CBD5E1; font-family: 'Inter', sans-serif; color: var(--slate-700); padding: 48px 24px; display: flex; justify-content: center; -webkit-font-smoothing: antialiased; }
  .report { width: 100%; max-width: 900px; background: white; border-radius: 16px; overflow: hidden; box-shadow: 0 25px 50px -12px rgba(0,0,0,0.6); }
  .report-header { background: var(--slate-900); color: white; padding: 40px 48px; }
  .header-top { display: flex; justify-content: space-between; align-items: flex-start; margin-bottom: 32px; }
  .header-top h1 { font-family: 'Space Grotesk', sans-serif; font-size: 28px; font-weight: 700; letter-spacing: -0.02em; }
  .header-top .subtitle { font-size: 14px; color: var(--slate-400); margin-top: 8px; }
  .version-badge { display: inline-block; background: var(--blue-600); color: white; font-size: 13px; font-weight: 600; padding: 6px 16px; border-radius: 999px; }
  .header-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 24px; padding-top: 24px; border-top: 1px solid var(--slate-700); }
  .header-field .label { font-size: 10px; text-transform: uppercase; letter-spacing: 0.06em; color: var(--slate-500); font-weight: 600; margin-bottom: 4px; }
  .header-field .value { font-size: 14px; font-weight: 600; color: white; }
  .report-body { padding: 48px; }
  .section { margin-bottom: 32px; }
  .section:last-child { margin-bottom: 0; }
  .section-label { font-family: 'Space Grotesk', sans-serif; font-size: 11px; font-weight: 600; text-transform: uppercase; letter-spacing: 0.08em; color: var(--blue-600); margin-bottom: 16px; display: flex; align-items: center; gap: 8px; }
  .section-label::after { content: ''; flex: 1; height: 1px; background: var(--slate-200); }
  html { scroll-behavior: smooth; }
  .screen-card { border: 1px solid var(--slate-200); border-radius: 10px; overflow: hidden; margin-bottom: 16px; }
  .screen-card:last-child { margin-bottom: 0; }
  .screen-grid { display: grid; grid-template-columns: 1fr 1fr; }
  .preview-block { background: var(--slate-900); display: flex; align-items: center; justify-content: center; padding: 24px; min-height: 200px; }
  .preview-jump { text-decoration: none; transition: background 0.2s; }
  .preview-jump:hover { background: var(--slate-800); }
  .screen-list { border: 1px solid var(--slate-200); border-radius: 10px; overflow: hidden; }
  .screen-list-header, .screen-list-row { display: grid; grid-template-columns: minmax(180px, 1.1fr) minmax(180px, 1.2fr) minmax(130px, 0.9fr) minmax(130px, 0.9fr); align-items: center; gap: 16px; }
  .screen-list-header { background: var(--slate-50); border-bottom: 1px solid var(--slate-200); padding: 12px 16px; color: var(--slate-500); font-size: 10px; font-weight: 600; letter-spacing: 0.08em; text-transform: uppercase; }
  .screen-list-row { border-bottom: 1px solid var(--slate-100); padding: 16px; }
  .screen-list-row:last-child { border-bottom: none; }
  .list-preview { display: flex; width: 96px; height: 64px; align-items: center; justify-content: center; overflow: hidden; border-radius: 6px; background: var(--slate-900); transition: box-shadow 0.2s, transform 0.2s; }
  .list-preview:hover { box-shadow: 0 0 0 2px var(--blue-500); transform: translateY(-1px); }
  .list-preview img { max-width: 100%; max-height: 100%; object-fit: contain; }
  .list-screen-name { min-width: 0; display: flex; flex-direction: column; gap: 4px; }
  .list-screen-name strong { overflow: hidden; color: var(--slate-800); font-size: 14px; text-overflow: ellipsis; white-space: nowrap; }
  .list-screen-name span { color: var(--slate-500); font-size: 12px; }
  .list-value { color: var(--slate-700); font-size: 14px; font-variant-numeric: tabular-nums; }
  .muted-value { color: var(--slate-400); font-size: 12px; font-weight: 400; }
  .preview-block img { max-width: 100%; max-height: 250px; object-fit: contain; }
  .empty-preview { color: var(--slate-500); font-size: 14px; text-align: center; }
  .screen-info { padding: 24px; }
  .screen-info h4 { font-family: 'Space Grotesk', sans-serif; font-size: 14px; font-weight: 700; color: var(--slate-800); margin-bottom: 12px; }
  .detail-row { display: flex; justify-content: space-between; align-items: center; font-size: 12px; padding: 4px 0; }
  .detail-row span { color: var(--slate-500); }
  .detail-row strong { color: var(--slate-800); font-weight: 600; font-variant-numeric: tabular-nums; text-align: right; }
  .detail-row strong.mono { font-family: 'Inter', sans-serif; }
  .detail-row strong.small { font-size: 10px; word-break: break-all; }
  .spec-grid { display: grid; grid-template-columns: repeat(2, 1fr); gap: 16px; margin-bottom: 16px; }
  .spec-card { background: var(--slate-50); border: 1px solid var(--slate-200); border-radius: 10px; padding: 20px; }
  .spec-card .label { font-size: 10px; text-transform: uppercase; letter-spacing: 0.06em; color: var(--slate-500); font-weight: 600; margin-bottom: 8px; }
  .spec-card .value { font-size: 14px; font-weight: 700; color: var(--slate-800); font-variant-numeric: tabular-nums; }
  .subcard-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 16px; }
  .output-table-wrap { border: 1px solid var(--slate-200); border-radius: 10px; overflow: hidden; margin-bottom: 16px; }
  .output-table { width: 100%; border-collapse: collapse; font-size: 12px; }
  .output-table thead { background: var(--slate-50); border-bottom: 1px solid var(--slate-200); }
  .output-table th { text-align: left; padding: 8px 16px; font-weight: 600; color: var(--slate-600); text-transform: uppercase; font-size: 10px; letter-spacing: 0.06em; }
  .output-table th:nth-child(2), .output-table th:nth-child(3) { text-align: right; }
  .output-table td { padding: 8px 16px; color: var(--slate-700); border-bottom: 1px solid var(--slate-100); }
  .output-table tr:last-child td { border-bottom: none; }
  .output-table td:nth-child(2), .output-table td:nth-child(3) { text-align: right; font-variant-numeric: tabular-nums; }
  .subcard { border: 1px solid var(--slate-200); border-radius: 10px; padding: 20px; }
  .subcard h5 { font-family: 'Space Grotesk', sans-serif; font-size: 11px; font-weight: 600; text-transform: uppercase; letter-spacing: 0.06em; color: var(--blue-600); margin-bottom: 12px; display: flex; align-items: center; gap: 6px; }
  .notes-box { background: var(--slate-50); border: 1px solid var(--slate-200); border-radius: 10px; padding: 20px 24px; font-size: 14px; line-height: 1.7; color: var(--slate-600); white-space: pre-wrap; }
  .footer { padding: 24px 48px; background: var(--slate-50); border-top: 1px solid var(--slate-200); text-align: center; font-size: 12px; color: var(--slate-400); font-weight: 500; }
  .footer a { color: var(--blue-600); text-decoration: none; font-weight: 600; }
  .pixel-map-download { display: flex; flex-direction: column; align-items: center; text-decoration: none; position: relative; }
  .pixel-map-download img { transition: opacity 0.2s; }
  .pixel-map-download:hover img { opacity: 0.7; }
  .download-badge { display: flex; align-items: center; gap: 6px; margin-top: 10px; background: var(--blue-600); color: white; font-size: 12px; font-weight: 600; padding: 6px 14px; border-radius: 6px; opacity: 0; transition: opacity 0.2s; }
  .pixel-map-download:hover .download-badge { opacity: 1; }
</style>
</head>
<body>
<div class="report">
  <div class="report-header">
    <div class="header-top">
      <div>
        <h1>Content Deliverables</h1>
        <div class="subtitle">${projectName}</div>
      </div>
      <div style="text-align:right;">
        <span class="version-badge">v${versionNumber || '1.0'}</span>
      </div>
    </div>
    <div class="header-grid">
      <div class="header-field"><div class="label">Project Number</div><div class="value">${projectNumber || 'Unassigned'}</div></div>
      <div class="header-field"><div class="label">Revision</div><div class="value">v${versionNumber || '1.0'}</div></div>
      <div class="header-field"><div class="label">Total Screens</div><div class="value">${screenData.length}</div></div>
    </div>
  </div>
  <div class="report-body">
    <div class="section">
      <div class="section-label">LED Screen Configuration</div>
      ${screenConfigHtml}
    </div>
    <div class="section">
      <div class="section-label">Media Server &amp; Playback Requirements</div>
      <div class="spec-grid">
        <div class="spec-card"><div class="label">Selected Media Server</div><div class="value">${mediaServer}</div></div>
        <div class="spec-card"><div class="label">Total Outputs</div><div class="value">${screenOutputs.reduce((sum, o) => sum + o.outputCount, 0)}</div></div>
      </div>
      <div class="output-table-wrap">
        <table class="output-table">
          <thead><tr><th>Screen</th><th>Number of Outputs</th><th>Output Resolution</th></tr></thead>
          <tbody>
            ${screenOutputs.map(o => `<tr><td>${o.screenName}</td><td style="text-align:right">${o.outputCount}</td><td style="text-align:right">${o.resolutionLabel}</td></tr>`).join('')}
          </tbody>
        </table>
      </div>
      <div class="subcard-grid">
        <div class="subcard">
          <h5>Video</h5>
          <div class="detail-row"><span>Frame Rate</span><strong>${frameRate} fps</strong></div>
          <div class="detail-row"><span>Preferred Codec</span><strong>${preferredCodec}</strong></div>
          <div class="detail-row"><span>Container</span><strong>${videoContainer}</strong></div>
        </div>
        <div class="subcard">
          <h5>Audio</h5>
          <div class="detail-row"><span>Delivery</span><strong>${audioEmbedded ? 'Embedded' : 'Separate'}</strong></div>
          <div class="detail-row"><span>Sampling Rate</span><strong>${samplingRate}</strong></div>
          <div class="detail-row"><span>Bit Rate</span><strong>${audioBitRate}</strong></div>
        </div>
        <div class="subcard">
          <h5>Image</h5>
          <div class="detail-row"><span>File Format</span><strong>${imageFormat}</strong></div>
        </div>
      </div>
    </div>
    <div class="section">
      <div class="section-label">Pixel Map Generator</div>
      ${pixelMapHtml}
    </div>
    ${projectNotes ? `
    <div class="section">
      <div class="section-label">Delivery Instructions</div>
      <div class="notes-box">${projectNotes}</div>
    </div>` : ''}
  </div>
  <div class="footer">Generated by <a href="https://www.MapMyLED.com">www.MapMyLED.com</a> · ${new Date().toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' })}</div>
</div>
</body>
</html>`;
}
