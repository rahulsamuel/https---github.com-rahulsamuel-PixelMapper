
'use client';

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { buildCalculatorPdf } from "@/lib/calculator-pdf";
import { formatFeetInches } from "@/lib/imperial-length";
import type { CalculatorTileMetrics } from "@/lib/calculator-screens";
import { findHalfTileProduct, formatFullTileSpec, formatHalfTileSpec } from "@/lib/calculator-screens";
import type { LedProduct } from "@/services/supabase";
import { Check, Copy, FileDown } from "lucide-react";
import { useState } from "react";

interface FormState {
    projectName: string;
    selectedProductId: string | null;
    voltage: '110v' | '208v' | '230v';
    phase: 'single-phase' | 'three-phase';
    screenWidthTiles: number;
    screenHeightTiles: number;
    topHalfTile: boolean;
    bottomHalfTile: boolean;
    leftHalfTile: boolean;
    rightHalfTile: boolean;
}

export interface LedProductInfo {
    manufacturer: string;
    productName: string;
    pixelPitchMm?: number | null;
    tileWidthPx?: number | null;
    tileHeightPx?: number | null;
    tileWidthMm?: number | null;
    tileHeightMm?: number | null;
    tileWeightKg?: number | null;
    maxBrightnessNit?: number | null;
}

interface CalculatedResults {
    resolution: { width: number; height: number };
    totalPixels: number;
    aspectRatio: string;
    dimensionsMm: { width: number; height: number };
    dimensionsIn: { width: number; height: number };
    totalWeightKg: number;
    totalWeightLbs: number;
    powerPerM2: { max: number; avg: number };
    totalPower: { max: number; avg: number };
    currentDraw: { max: number; avg: number; label: string };
    totalTiles: number;
    tileMetrics: CalculatorTileMetrics;
    fullWeightKg: number;
    halfWeightKg: number;
    fullPower: { max: number; avg: number };
    halfPower: { max: number; avg: number };
    effectiveTileUnits: number;
}

const ResultRow = ({ label, value }: { label: string; value: React.ReactNode }) => (
  <div className="flex justify-between items-center">
    <p className="text-muted-foreground">{label}</p>
    <p className="font-semibold text-lg">{value}</p>
  </div>
);

const ResultBlock = ({ title, children }: { title: string; children: React.ReactNode }) => (
    <div>
        <h3 className="text-lg font-semibold mb-2">{title}</h3>
        <div className="space-y-2">
            {children}
        </div>
    </div>
);

export function ResultsDisplay({ results, formState, product, halfWidthProduct, halfHeightProduct, products, title, projectName, screenName }: { results: CalculatedResults; formState: FormState; product: LedProductInfo | null; halfWidthProduct: LedProduct | null; halfHeightProduct: LedProduct | null; products: LedProduct[]; title: string; projectName?: string | null; screenName?: string | null }) {
  const [copyState, setCopyState] = useState<"idle" | "copied" | "failed">("idle");
  
  const formatNumber = (num: number, digits = 2) => {
    return num.toLocaleString(undefined, {
      minimumFractionDigits: digits,
      maximumFractionDigits: digits,
    });
  }

  const formatTiles = (num: number) => Number.isInteger(num) ? num.toLocaleString() : num.toFixed(1);
  const metrics = results.tileMetrics;
  const tileConfigLabel = `${formatTiles(metrics.effectiveWidthTiles)} x ${formatTiles(metrics.effectiveHeightTiles)} (${formatTiles(results.totalTiles)} tiles total)`;
  const halfBreakdown = metrics.hasHalfTiles
    ? `${formatTiles(metrics.fullTileCount)} full / ${formatTiles(metrics.halfTilePieceCount)} half`
    : null;
  const hasWidthHalf = metrics.halfWidthTileCount > 0;
  const hasHeightHalf = metrics.halfHeightTileCount > 0;
  const fullTileSpec = product?.tileWidthMm && product.tileHeightMm && product.tileWidthPx && product.tileHeightPx
    ? formatFullTileSpec(product)
    : null;
  const halfWidthSpec = hasWidthHalf && product?.tileWidthMm && product.tileHeightMm && product.tileWidthPx && product.tileHeightPx
    ? formatHalfTileSpec(product, "width", halfWidthProduct ?? findHalfTileProduct(products, product, "width"))
    : null;
  const halfHeightSpec = hasHeightHalf && product?.tileWidthMm && product.tileHeightMm && product.tileWidthPx && product.tileHeightPx
    ? formatHalfTileSpec(product, "height", halfHeightProduct ?? findHalfTileProduct(products, product, "height"))
    : null;

  const fullWeightLine = metrics.hasHalfTiles ? `${formatNumber(results.fullWeightKg, 1)} kg` : null;
  const halfWeightLine = metrics.hasHalfTiles ? `${formatNumber(results.halfWeightKg, 1)} kg` : null;
  const fullWeightImperialLine = metrics.hasHalfTiles ? `${formatNumber(results.fullWeightKg * 2.20462, 1)} lbs` : null;
  const halfWeightImperialLine = metrics.hasHalfTiles ? `${formatNumber(results.halfWeightKg * 2.20462, 1)} lbs` : null;
  const fullPowerLine = metrics.hasHalfTiles ? `${formatNumber(results.fullPower.max, 2)} W` : null;
  const halfPowerLine = metrics.hasHalfTiles ? `${formatNumber(results.halfPower.max, 2)} W` : null;

  const handleCopy = async () => {
    const lines = [
      title,
      `Resolution: ${formatNumber(results.resolution.width, 0)} x ${formatNumber(results.resolution.height, 0)} pixels`,
      `Total Pixels: ${formatNumber(results.totalPixels, 0)}`,
      `Tile Configuration: ${tileConfigLabel}${halfBreakdown ? ` [${halfBreakdown}]` : ""}`,
      `Aspect Ratio: ${results.aspectRatio}`,
      `Dimensions: ${formatNumber(results.dimensionsMm.width / 1000, 2)} x ${formatNumber(results.dimensionsMm.height / 1000, 2)} m / ${formatFeetInches(results.dimensionsIn.width)} x ${formatFeetInches(results.dimensionsIn.height)}`,
      `Total Weight: ${formatNumber(results.totalWeightKg, 1)} kg / ${formatNumber(results.totalWeightLbs, 1)} lbs`,
      `Power per m2 (Max / Avg): ${formatNumber(results.powerPerM2.max, 0)} W/m2 / ${formatNumber(results.powerPerM2.avg, 0)} W/m2`,
      `Total Power (Max / Avg): ${formatNumber(results.totalPower.max, 2)} W / ${formatNumber(results.totalPower.avg, 2)} W`,
      `${results.currentDraw.label}: ${formatNumber(results.currentDraw.max, 2)} A / ${formatNumber(results.currentDraw.avg, 2)} A`,
    ];
    try {
      await navigator.clipboard.writeText(lines.join("\n"));
      setCopyState("copied");
    } catch {
      setCopyState("failed");
    }
    setTimeout(() => setCopyState("idle"), 2000);
  };

  const handleDownloadPdf = async () => {
    const { jsPDF } = await import("jspdf");
    const pdf = buildCalculatorPdf(jsPDF, {
      title,
      projectName,
      screenName,
      date: new Date().toLocaleDateString(),
      product,
      resolution: `${formatNumber(results.resolution.width, 0)} x ${formatNumber(results.resolution.height, 0)} pixels`,
      totalPixels: formatNumber(results.totalPixels, 0),
      tileConfig: tileConfigLabel,
      fullTiles: metrics.hasHalfTiles ? `${formatTiles(metrics.fullTileCount)} full tiles` : undefined,
      halfTiles: metrics.hasHalfTiles ? `${formatTiles(metrics.halfTilePieceCount)} half tiles` : undefined,
      tileSpecs: {
        full: fullTileSpec ?? undefined,
        halfWidth: halfWidthSpec ?? undefined,
        halfHeight: halfHeightSpec ?? undefined,
      },
      aspectRatio: results.aspectRatio,
      dimensionsMetric: `${formatNumber(results.dimensionsMm.width / 1000, 2)} x ${formatNumber(results.dimensionsMm.height / 1000, 2)} m`,
      dimensionsImperial: `${formatFeetInches(results.dimensionsIn.width)} x ${formatFeetInches(results.dimensionsIn.height)}`,
      weightMetric: [
        `${formatNumber(results.totalWeightKg, 1)} kg`,
        ...(metrics.hasHalfTiles ? [`Full: ${fullWeightLine}`, `Half: ${halfWeightLine}`] : []),
      ].join("\n"),
      weightImperial: [
        `${formatNumber(results.totalWeightLbs, 1)} lbs`,
        ...(metrics.hasHalfTiles ? [`Full: ${fullWeightImperialLine}`, `Half: ${halfWeightImperialLine}`] : []),
      ].join("\n"),
      powerPerM2: `${formatNumber(results.powerPerM2.max, 0)} W/m\u00b2 / ${formatNumber(results.powerPerM2.avg, 0)} W/m\u00b2`,
      totalPower: [
        `${formatNumber(results.totalPower.max, 2)} W / ${formatNumber(results.totalPower.avg, 2)} W`,
        ...(metrics.hasHalfTiles ? [
          `Full: ${formatNumber(results.fullPower.max, 2)} W / ${formatNumber(results.fullPower.avg, 2)} W`,
          `Half: ${formatNumber(results.halfPower.max, 2)} W / ${formatNumber(results.halfPower.avg, 2)} W`,
        ] : []),
      ].join("\n"),
      currentDraw: {
        label: results.currentDraw.label,
        value: `${formatNumber(results.currentDraw.max, 2)} A / ${formatNumber(results.currentDraw.avg, 2)} A`,
      },
    });
    const sanitize = (value: string) => value.normalize("NFKC").toUpperCase().replace(/[\\/:*?"<>|]/g, "").trim();
    const screenPart = screenName?.trim() ? `_${sanitize(screenName)}` : "";
    const fileName = `${sanitize(title) || "LED CALCULATOR"}${screenPart}` || "LED CALCULATOR";
    pdf.save(`${fileName}.pdf`);
  };
  
  return (
    <div className="space-y-6">
        <div className="flex justify-between items-center">
            <h2 className="text-2xl font-bold font-headline">Calculated Results</h2>
            <div className="flex items-center gap-2">
                <Button variant="outline" onClick={handleCopy}>
                    {copyState === "copied" ? <Check className="mr-2" /> : <Copy className="mr-2" />}
                    {copyState === "copied" ? "Copied" : copyState === "failed" ? "Copy failed" : "Copy"}
                </Button>
                <Button variant="outline" onClick={handleDownloadPdf}>
                    <FileDown className="mr-2" />
                    PDF
                </Button>
            </div>
        </div>

      <Card>
        <CardHeader>
          <CardTitle>Screen Resolution & Properties</CardTitle>
        </CardHeader>
        <CardContent className="grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-4">
            <ResultBlock title="Resolution">
                <p className="font-bold text-2xl">{formatNumber(results.resolution.width, 0)} x {formatNumber(results.resolution.height, 0)} <span className="text-sm text-muted-foreground font-normal">pixels</span></p>
            </ResultBlock>
            <ResultBlock title="Tile Configuration">
                <p className="font-bold text-2xl">
                    {formatTiles(metrics.effectiveWidthTiles)} x {formatTiles(metrics.effectiveHeightTiles)}{" "}
                    <span className="text-sm text-muted-foreground font-normal">({formatTiles(results.totalTiles)} pieces total)</span>
                    {metrics.hasHalfTiles && (
                        <span className="ml-2 inline-flex items-center rounded-full bg-amber-100 px-2 py-0.5 align-middle text-xs font-semibold uppercase tracking-wide text-amber-800">
                            Mixed
                        </span>
                    )}
                </p>
                {halfBreakdown && (
                    <p className="text-sm text-muted-foreground">{halfBreakdown}</p>
                )}
            </ResultBlock>
            <ResultBlock title="Total Pixels">
                <p className="font-bold text-2xl">{formatNumber(results.totalPixels, 0)}</p>
            </ResultBlock>
            <ResultBlock title="Aspect Ratio">
                <p className="font-bold text-2xl">{results.aspectRatio}</p>
            </ResultBlock>
        </CardContent>
      </Card>
      
      <Card>
        <CardHeader>
            <CardTitle>LED Tile Specifications</CardTitle>
        </CardHeader>
        <CardContent>
            <div className="space-y-2 rounded-lg border bg-muted/20 p-4">
                {fullTileSpec && <p className="text-sm leading-6"><span className="font-semibold">Full:</span> <span className="text-muted-foreground">{fullTileSpec}</span></p>}
                {halfWidthSpec && <p className="text-sm leading-6"><span className="font-semibold">Half (width):</span> <span className="text-muted-foreground">{halfWidthProduct ? `${halfWidthProduct.manufacturer} — ${halfWidthProduct.productName}: ` : ""}{halfWidthSpec}</span></p>}
                {halfHeightSpec && <p className="text-sm leading-6"><span className="font-semibold">Half (height):</span> <span className="text-muted-foreground">{halfHeightProduct ? `${halfHeightProduct.manufacturer} — ${halfHeightProduct.productName}: ` : ""}{halfHeightSpec}</span></p>}
            </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
            <CardTitle>Physical Dimensions</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-2">
                <ResultBlock title="Metric">
                     <ResultRow label="Millimeters" value={`${formatNumber(results.dimensionsMm.width, 1)} x ${formatNumber(results.dimensionsMm.height, 1)} mm`} />
                     <ResultRow label="Meters" value={`${formatNumber(results.dimensionsMm.width / 1000, 2)} x ${formatNumber(results.dimensionsMm.height / 1000, 2)} m`} />
                </ResultBlock>
                <ResultBlock title="Imperial">
                    <ResultRow label="Inches" value={`${formatNumber(results.dimensionsIn.width, 1)}" x ${formatNumber(results.dimensionsIn.height, 1)}"`} />
                    <ResultRow label="Feet" value={`${formatFeetInches(results.dimensionsIn.width)} x ${formatFeetInches(results.dimensionsIn.height)}`} />
                </ResultBlock>
            </div>
        </CardContent>
      </Card>
      
      <Card>
        <CardHeader>
            <CardTitle>Total Weight</CardTitle>
        </CardHeader>
        <CardContent className="grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-4">
            <ResultBlock title="Metric">
                <p className="font-bold text-2xl">{formatNumber(results.totalWeightKg, 1)} <span className="text-sm text-muted-foreground font-normal">kg</span></p>
                {metrics.hasHalfTiles && (
                    <div className="grid grid-cols-2 gap-3 text-sm">
                        <ResultRow label="Full tiles" value={fullWeightLine ?? "-"} />
                        <ResultRow label="Half tiles" value={halfWeightLine ?? "-"} />
                    </div>
                )}
            </ResultBlock>
            <ResultBlock title="Imperial">
                <p className="font-bold text-2xl">{formatNumber(results.totalWeightLbs, 1)} <span className="text-sm text-muted-foreground font-normal">lbs</span></p>
                {metrics.hasHalfTiles && (
                    <div className="grid grid-cols-2 gap-3 text-sm">
                        <ResultRow label="Full tiles" value={fullWeightImperialLine ?? "-"} />
                        <ResultRow label="Half tiles" value={halfWeightImperialLine ?? "-"} />
                    </div>
                )}
            </ResultBlock>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
            <CardTitle>Power Consumption</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
            <ResultBlock title="Per Square Meter">
                <div className="grid grid-cols-2 gap-4">
                    <ResultRow label="Maximum" value={`${formatNumber(results.powerPerM2.max, 0)} W/m²`} />
                    <ResultRow label="Average" value={`${formatNumber(results.powerPerM2.avg, 0)} W/m²`} />
                </div>
            </ResultBlock>
            <Separator />
            <ResultBlock title="Total Power">
                <div className="grid grid-cols-2 gap-4">
                    <ResultRow label="Maximum" value={`${formatNumber(results.totalPower.max, 2)} W`} />
                    <ResultRow label="Average" value={`${formatNumber(results.totalPower.avg, 2)} W`} />
                </div>
                {metrics.hasHalfTiles && (
                    <div className="grid grid-cols-2 gap-3 text-sm">
                        <ResultRow label="Full tiles" value={fullPowerLine ?? "-"} />
                        <ResultRow label="Half tiles" value={halfPowerLine ?? "-"} />
                    </div>
                )}
            </ResultBlock>
             <Separator />
            <ResultBlock title={results.currentDraw.label}>
                <div className="grid grid-cols-2 gap-4">
                    <ResultRow label="Maximum" value={`${formatNumber(results.currentDraw.max, 2)} A`} />
                    <ResultRow label="Average" value={`${formatNumber(results.currentDraw.avg, 2)} A`} />
                </div>
            </ResultBlock>
        </CardContent>
      </Card>
    </div>
  )
}

    