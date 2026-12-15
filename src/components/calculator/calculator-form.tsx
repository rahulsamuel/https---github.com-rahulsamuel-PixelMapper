
'use client';

import { useMemo } from 'react';
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { LedProductCombobox } from "@/components/ui/led-product-combobox";
import type { Screen } from "@/contexts/pixel-map-types";
import { getCalculatorTileMetrics } from "@/lib/calculator-screens";
import { computeLedPower, getMaxWattsPerTile } from "@/lib/led-power";
import { PowerFormula } from "@/components/calculator/power-formula";

interface LedProduct {
    id: string;
    manufacturer: string;
    productName: string;
    tileWidthPx: number;
    tileHeightPx: number;
    pixelPitchMm?: number | null;
    tileWidthMm?: number | null;
    tileHeightMm?: number | null;
    tileWeightKg?: number | null;
    maxBrightnessNit?: number | null;
    wattsPerTile?: number;
    avgWattsPerTile?: number | null;
    maxPowerWPerSqm?: number | null;
    avgPowerWPerSqm?: number | null;
    [key: string]: unknown;
}

function ProductInfoPanel({ product }: { product: LedProduct }) {
  const rows: { label: string; value: string }[] = [];
  const maxWattsPerTile = getMaxWattsPerTile({
    wattsPerTile: product.wattsPerTile ?? 0,
    maxPowerWPerSqm: product.maxPowerWPerSqm,
    tileWidthMm: product.tileWidthMm ?? 0,
    tileHeightMm: product.tileHeightMm ?? 0,
  });
  if (product.pixelPitchMm) rows.push({ label: 'Pixel Pitch', value: `${product.pixelPitchMm}mm` });
  rows.push({ label: 'Resolution', value: `${product.tileWidthPx}\u00d7${product.tileHeightPx}` });
  if (product.tileWidthMm && product.tileHeightMm)
    rows.push({ label: 'Physical Size', value: `${product.tileWidthMm}\u00d7${product.tileHeightMm}mm` });
  if (product.tileWeightKg) rows.push({ label: 'Weight', value: `${product.tileWeightKg}kg` });
  if (product.maxBrightnessNit) rows.push({ label: 'Brightness', value: `${product.maxBrightnessNit} nit` });
  if (maxWattsPerTile > 0) rows.push({ label: 'Max Power / Tile', value: `${maxWattsPerTile}W` });
  if (rows.length === 0) return null;
  return (
    <div className="rounded-md border bg-muted/30 overflow-hidden">
      {rows.map(({ label, value }) => (
        <div key={label} className="flex items-center justify-between px-3 py-1.5 border-b border-border/30 last:border-0">
          <span className="text-xs text-muted-foreground">{label}</span>
          <span className="text-xs font-semibold tabular-nums">{value}</span>
        </div>
      ))}
    </div>
  );
}

interface FormState {
    projectName: string;
    selectedProductId: string | null;
    halfWidthProductId: string | null;
    halfHeightProductId: string | null;
    voltage: '110v' | '208v' | '230v';
    phase: 'single-phase' | 'three-phase';
    screenWidthTiles: number;
    screenHeightTiles: number;
    topHalfTile: boolean;
    bottomHalfTile: boolean;
    leftHalfTile: boolean;
    rightHalfTile: boolean;
}

interface CalculatorFormProps {
    products: LedProduct[];
    formState: FormState;
    onFormChange: (field: keyof FormState, value: any) => void;
    selectedProduct: LedProduct | null;
    halfWidthProduct: LedProduct | null;
    halfHeightProduct: LedProduct | null;
    hidePowerConfig?: boolean;
    lockedToScreen?: boolean;
    screen?: Screen | null;
}

export function CalculatorForm({ products, formState, onFormChange, selectedProduct, halfWidthProduct, halfHeightProduct, hidePowerConfig, lockedToScreen, screen }: CalculatorFormProps) {
  



  const metricsInput = screen
    ? { dimensions: screen.dimensions, topHalfTile: Boolean(screen.topHalfTile), bottomHalfTile: Boolean(screen.bottomHalfTile), leftHalfTile: Boolean(screen.leftHalfTile), rightHalfTile: Boolean(screen.rightHalfTile) }
    : { dimensions: { screenWidth: formState.screenWidthTiles, screenHeight: formState.screenHeightTiles }, topHalfTile: Boolean(formState.topHalfTile), bottomHalfTile: Boolean(formState.bottomHalfTile), leftHalfTile: Boolean(formState.leftHalfTile), rightHalfTile: Boolean(formState.rightHalfTile) };
  const tileMetrics = getCalculatorTileMetrics(metricsInput, formState.screenWidthTiles, formState.screenHeightTiles);

  const powerInput = selectedProduct && {
    wattsPerTile: selectedProduct.wattsPerTile ?? 0,
    avgWattsPerTile: selectedProduct.avgWattsPerTile ?? null,
    maxPowerWPerSqm: selectedProduct.maxPowerWPerSqm ?? null,
    avgPowerWPerSqm: selectedProduct.avgPowerWPerSqm ?? null,
    tileWidthMm: selectedProduct.tileWidthMm ?? 0,
    tileHeightMm: selectedProduct.tileHeightMm ?? 0,
    totalTiles: tileMetrics.effectiveWidthTiles * tileMetrics.effectiveHeightTiles,
    volts: parseInt(formState.voltage.replace('v', ''), 10),
    threePhase: formState.phase === 'three-phase',
  };

  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <Label htmlFor="project-name">Project Name</Label>
        <Input 
          id="project-name" 
          value={formState.projectName}
          onChange={(e) => onFormChange('projectName', e.target.value)}
          disabled={lockedToScreen}
        />
      </div>

      <div className="space-y-2">
        <Label>LED Product</Label>
        <LedProductCombobox
          products={products}
          value={formState.selectedProductId}
          onChange={(id) => onFormChange('selectedProductId', id)}
        />
      </div>
      
      {selectedProduct && <ProductInfoPanel product={selectedProduct} />}

      {tileMetrics.hasHalfTiles && (
        <div className="space-y-3">
          <div>
            <Label>Half Tile Product</Label>
            <p className="mt-1 text-xs text-muted-foreground">Select the matching product used for the half-tile pieces.</p>
          </div>
          {tileMetrics.halfWidthTileCount > 0 && (
            <div className="space-y-2">
              <Label className="text-xs">Half Tile Product (width)</Label>
              <LedProductCombobox
                products={products}
                value={formState.halfWidthProductId}
                onChange={(id) => onFormChange('halfWidthProductId', id)}
                placeholder="Select width half-tile product"
              />
              {halfWidthProduct && <ProductInfoPanel product={halfWidthProduct} />}
            </div>
          )}
          {tileMetrics.halfHeightTileCount > 0 && (
            <div className="space-y-2">
              <Label className="text-xs">Half Tile Product (height)</Label>
              <LedProductCombobox
                products={products}
                value={formState.halfHeightProductId}
                onChange={(id) => onFormChange('halfHeightProductId', id)}
                placeholder="Select height half-tile product"
              />
              {halfHeightProduct && <ProductInfoPanel product={halfHeightProduct} />}
            </div>
          )}
        </div>
      )}

      {!hidePowerConfig && (
      <div className="space-y-3">
        <Label>Operating Voltage</Label>
        <RadioGroup 
          value={formState.voltage} 
          onValueChange={(v) => onFormChange('voltage', v)} 
          className="grid grid-cols-3 gap-2"
        >
            <div>
                <RadioGroupItem value="110v" id="110v" className="peer sr-only" />
                <Label htmlFor="110v" className="flex items-center justify-center rounded-md border-2 border-muted bg-popover p-4 hover:bg-accent hover:text-accent-foreground peer-data-[state=checked]:border-primary [&:has([data-state=checked])]:border-primary cursor-pointer">
                    110V
                </Label>
            </div>
            <div>
                <RadioGroupItem value="208v" id="208v" className="peer sr-only" />
                <Label htmlFor="208v" className="flex items-center justify-center rounded-md border-2 border-muted bg-popover p-4 hover:bg-accent hover:text-accent-foreground peer-data-[state=checked]:border-primary [&:has([data-state=checked])]:border-primary cursor-pointer">
                    208V
                </Label>
            </div>
            <div>
                <RadioGroupItem value="230v" id="230v" className="peer sr-only" />
                <Label htmlFor="230v" className="flex items-center justify-center rounded-md border-2 border-muted bg-popover p-4 hover:bg-accent hover:text-accent-foreground peer-data-[state=checked]:border-primary [&:has([data-state=checked])]:border-primary cursor-pointer">
                    230V
                </Label>
            </div>
        </RadioGroup>
      </div>
      )}
      
      {!hidePowerConfig && (
      <div className="space-y-3">
        <div className="flex items-center gap-2">
          <Label>Phase Configuration</Label>
          {formState.voltage === '110v' && (
            <span className="text-xs text-muted-foreground">(110V is single phase only)</span>
          )}
        </div>
        <RadioGroup 
          value={formState.phase}
          onValueChange={(v) => onFormChange('phase', v)}
          className="grid grid-cols-2 gap-2"
          disabled={formState.voltage === '110v'}
        >
            <div>
                <RadioGroupItem value="single-phase" id="single-phase" className="peer sr-only" />
                <Label htmlFor="single-phase" className="flex items-center justify-center rounded-md border-2 border-muted bg-popover p-4 hover:bg-accent hover:text-accent-foreground peer-data-[state=checked]:border-primary [&:has([data-state=checked])]:border-primary cursor-pointer">
                    Single Phase
                </Label>
            </div>
            <div>
                <RadioGroupItem value="three-phase" id="three-phase" className="peer sr-only" />
                <Label htmlFor="three-phase" className="flex items-center justify-center rounded-md border-2 border-muted bg-popover p-4 hover:bg-accent hover:text-accent-foreground peer-data-[state=checked]:border-primary [&:has([data-state=checked])]:border-primary cursor-pointer">
                    Three Phase
                </Label>
            </div>
        </RadioGroup>
      </div>
      )}

      {!hidePowerConfig && powerInput && getMaxWattsPerTile(powerInput) > 0 && (
        <PowerFormula input={powerInput} result={computeLedPower(powerInput)} />
      )}
      
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="space-y-2">
          <Label htmlFor="screen-width">Screen Width (full tiles)</Label>
          <Input 
            id="screen-width" 
            type="number" 
            value={formState.screenWidthTiles}
            onChange={(e) => onFormChange('screenWidthTiles', Number(e.target.value))}
            min="1"
            disabled={lockedToScreen}
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="screen-height">Screen Height (full tiles)</Label>
          <Input 
            id="screen-height" 
            type="number" 
            value={formState.screenHeightTiles}
            onChange={(e) => onFormChange('screenHeightTiles', Number(e.target.value))}
            min="1"
            disabled={lockedToScreen}
          />
        </div>
      </div>
      <div className="space-y-2">
        <Label>Half Tiles</Label>
        {!lockedToScreen ? (
          <>
            <div className="grid grid-cols-2 gap-2">
              {([
                ['topHalfTile', 'Top'],
                ['bottomHalfTile', 'Bottom'],
                ['leftHalfTile', 'Left'],
                ['rightHalfTile', 'Right'],
              ] as const).map(([field, label]) => (
                <div key={field} className="flex items-center justify-between rounded-lg border p-2">
                  <Label className="text-xs">{label}</Label>
                  <Switch
                    checked={Boolean(formState[field])}
                    onCheckedChange={(v) => onFormChange(field, v)}
                  />
                </div>
              ))}
            </div>
            {tileMetrics.hasHalfTiles && (
              <p className="text-xs text-muted-foreground">Half tiles are included in the results.</p>
            )}
          </>
        ) : tileMetrics.hasHalfTiles ? (
          <p className="text-xs text-muted-foreground">Half tiles from the Pixel Map screen are included in the results.</p>
        ) : null}
      </div>
      {tileMetrics.hasHalfTiles && (
        <p className="text-xs text-muted-foreground">
          Calculated screen size: {tileMetrics.effectiveWidthTiles.toFixed(1).replace('.0', '')} x {tileMetrics.effectiveHeightTiles.toFixed(1).replace('.0', '')} tiles (MIXED)
        </p>
      )}
      {lockedToScreen && (
        <p className="text-xs text-muted-foreground">Name and full-tile size come from the Pixel Map project.</p>
      )}
    </div>
  )
}

    