'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import {
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Pause,
  Play,
  Sparkles,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Logo } from '../logo';
import { cn } from '@/lib/utils';

type DemoTab = {
  label: string;
  description: string;
  image: string;
  alt: string;
  fullCapture: boolean;
  href: string;
};

const demoTabs: DemoTab[] = [
  {
    label: 'Pixel Map',
    description: 'Build the wall tile by tile, then switch between LED Grid, Wiring Diagram, Raster Map, Equipment, and Deliverables.',
    image: '/assets/images/pixel-maps/Screenshot_2026-08-14_182542.png',
    alt: 'MapMyLED Pixel Map workspace showing a tile grid and layout controls',
    fullCapture: true,
    href: '/app',
  },
  {
    label: 'Raster Map',
    description: 'Generate a screen-ready raster output from the same project without rebuilding the layout.',
    image: '/assets/images/pixel-maps/Screenshot_2026-08-14_193713.png',
    alt: 'MapMyLED Raster Map workspace showing raster slices and output controls',
    fullCapture: true,
    href: '/app',
  },
  {
    label: 'LED Calculator',
    description: 'Select a real LED product and calculate screen dimensions, resolution, power, voltage, and phase settings.',
    image: '/assets/images/curving-tab/Screenshot_2026-07-28_002009.png',
    alt: 'MapMyLED LED Calculator showing product specifications and electrical settings',
    fullCapture: false,
    href: '/calculator',
  },
  {
    label: 'Power & Data',
    description: 'Follow power paths across the wall and see how panels are grouped into circuits.',
    image: '/assets/images/equipment-previews/POWER_WIRING_MAIN_10M_x_4M_FRONT_VIEW.png',
    alt: 'MapMyLED power wiring output showing circuit paths across LED panels',
    fullCapture: false,
    href: '/power-data',
  },
  {
    label: 'Rack Drawing',
    description: 'Place processors and equipment into front and rear rack elevations for installation documentation.',
    image: '/assets/images/main-rack-rack_(11).png',
    alt: 'MapMyLED rack drawing showing a populated equipment rack elevation',
    fullCapture: false,
    href: '/rack-drawing',
  },
  {
    label: 'Add LED Product',
    description: 'Add a product that is not already in the library, then use it across your own projects and calculations.',
    image: '/assets/images/led-products/Screenshot_2026-11-04_132606.png',
    alt: 'MapMyLED Add New LED Product form with product and panel dimension fields',
    fullCapture: true,
    href: '/add-led',
  },
];

const appNavLabels = ['Projects', 'Pixel Map', 'LED Calculator', 'Power & Data', 'Hardware List', 'Rack Drawing', 'Signal Flow', 'Pre-Visual'];

function DemoHeader({ activeLabel }: { activeLabel: string }) {
  return (
    <div className="border-b border-border/50 bg-background/95 px-3 py-2.5 sm:px-5">
      <div className="flex items-center gap-3 overflow-hidden">
        <Logo className="h-6 w-auto shrink-0" />
        <div className="hidden h-5 w-px bg-border/60 sm:block" />
        <div className="flex min-w-0 flex-1 gap-1 overflow-x-auto">
          {appNavLabels.map((label) => (
            <span
              key={label}
              className={cn(
                'shrink-0 rounded-lg px-2.5 py-1.5 text-[11px] transition-colors sm:px-3 sm:text-xs',
                label === activeLabel ? 'bg-primary/12 font-medium text-primary' : 'text-muted-foreground'
              )}
            >
              {label}
            </span>
          ))}
        </div>
        <div className="hidden h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary text-xs font-semibold text-primary-foreground sm:flex">RA</div>
      </div>
    </div>
  );
}

function CaptureFrame({ tab }: { tab: DemoTab }) {
  if (tab.fullCapture) {
    return (
      <div className="flex min-h-[300px] items-center justify-center overflow-hidden bg-[#0e1420] p-2 sm:min-h-[460px] sm:p-3">
        <img src={tab.image} alt={tab.alt} className="max-h-[540px] w-full object-contain" />
      </div>
    );
  }

  return (
    <div className="overflow-hidden bg-[#0e1420]">
      <DemoHeader activeLabel={tab.label} />
      <div className="flex min-h-[300px] items-center justify-center bg-[#0e1420] p-3 sm:min-h-[460px] sm:p-6">
        <img src={tab.image} alt={tab.alt} className="max-h-[500px] w-full object-contain" />
      </div>
    </div>
  );
}

export function ProductDemo() {
  const [activeIndex, setActiveIndex] = useState<number>(0);
  const [isPlaying, setIsPlaying] = useState<boolean>(true);
  const [prefersReducedMotion, setPrefersReducedMotion] = useState<boolean>(false);
  const activeTab = demoTabs[activeIndex] ?? demoTabs[0];

  useEffect(() => {
    const mediaQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    const updatePreference = () => setPrefersReducedMotion(mediaQuery.matches);
    updatePreference();
    mediaQuery.addEventListener('change', updatePreference);
    return () => mediaQuery.removeEventListener('change', updatePreference);
  }, []);

  useEffect(() => {
    if (!isPlaying || prefersReducedMotion) return;
    const interval = window.setInterval(() => {
      setActiveIndex((current) => (current + 1) % demoTabs.length);
    }, 5600);
    return () => window.clearInterval(interval);
  }, [isPlaying, prefersReducedMotion]);

  const selectTab = (index: number) => {
    setActiveIndex(index);
    setIsPlaying(false);
  };

  const moveTab = (direction: number) => {
    setActiveIndex((current) => (current + direction + demoTabs.length) % demoTabs.length);
    setIsPlaying(false);
  };

  return (
    <section id="demo" className="border-t border-border/30 py-24 lg:py-32">
      <div className="container px-4 md:px-8">
        <div className="mx-auto mb-12 max-w-2xl space-y-3 text-center">
          <div className="inline-flex items-center gap-2 rounded-full border border-primary/30 bg-primary/5 px-3 py-1 text-xs font-medium text-primary"><Sparkles className="h-3.5 w-3.5" /> See it in action</div>
          <h2 className="text-3xl font-bold tracking-tight sm:text-5xl">See the real MapMyLED workflow</h2>
          <p className="text-lg leading-relaxed text-muted-foreground">Explore real MapMyLED screen captures and see how one LED project flows from layout to calculations, wiring, rack documentation, and custom products.</p>
        </div>

        <div
          className="mx-auto max-w-6xl overflow-hidden rounded-2xl border border-border/70 bg-background shadow-2xl shadow-primary/10"
          onMouseEnter={() => setIsPlaying(false)}
          onMouseLeave={() => { if (!prefersReducedMotion) setIsPlaying(true); }}
          onFocus={() => setIsPlaying(false)}
        >
          <div className="flex gap-1 overflow-x-auto border-b border-border/60 bg-background p-2 sm:p-3" role="tablist" aria-label="MapMyLED screen previews">
            {demoTabs.map((tab, index: number) => {
              const isActive = index === activeIndex;
              return (
                <button
                  key={tab.label}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  onClick={() => selectTab(index)}
                  className={cn(
                    'shrink-0 rounded-lg px-3 py-2 text-xs font-medium transition-colors sm:px-4 sm:text-sm',
                    isActive ? 'bg-primary/12 text-primary' : 'text-muted-foreground hover:bg-muted hover:text-foreground'
                  )}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          <div key={activeTab.label} className="animate-fade-in">
            <CaptureFrame tab={activeTab} />
            <div className="flex flex-col gap-4 border-t border-border/60 bg-card/40 p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
              <div className="min-w-0">
                <div className="flex items-center gap-2"><span className="h-2 w-2 rounded-full bg-primary" /><h3 className="text-sm font-semibold sm:text-base">{activeTab.label}</h3><span className="text-[10px] uppercase tracking-wider text-muted-foreground">Real screen capture</span></div>
                <p className="mt-1 max-w-2xl text-sm leading-relaxed text-muted-foreground">{activeTab.description}</p>
              </div>
              <Link href={activeTab.href} className="shrink-0"><Button variant="outline" size="sm" className="gap-2">Open this tool <ExternalLink className="h-3.5 w-3.5" /></Button></Link>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border/60 bg-background px-4 py-3 sm:px-5">
            <div className="flex items-center gap-2"><button type="button" onClick={() => moveTab(-1)} aria-label="Previous screen preview" className="rounded-md border border-border p-2 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"><ChevronLeft className="h-4 w-4" /></button><button type="button" onClick={() => moveTab(1)} aria-label="Next screen preview" className="rounded-md border border-border p-2 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"><ChevronRight className="h-4 w-4" /></button><button type="button" onClick={() => setIsPlaying((playing) => !playing)} aria-label={isPlaying ? 'Pause automatic preview' : 'Play automatic preview'} className="flex items-center gap-2 rounded-md border border-border px-3 py-2 text-xs text-muted-foreground transition-colors hover:bg-muted hover:text-foreground">{isPlaying ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}{isPlaying ? 'Pause tour' : 'Play tour'}</button></div><div className="flex items-center gap-1.5" aria-label={`Preview ${activeIndex + 1} of ${demoTabs.length}`}>{demoTabs.map((tab, index: number) => <button key={tab.label} type="button" onClick={() => selectTab(index)} aria-label={`Show ${tab.label} preview`} className={cn('h-1.5 rounded-full transition-all', index === activeIndex ? 'w-6 bg-primary' : 'w-1.5 bg-border hover:bg-muted-foreground')} />)}</div>
          </div>
        </div>

        <div className="mt-8 flex flex-wrap items-center justify-center gap-3"><Link href="/login?next=%2Fapp"><Button size="lg" className="gap-2 font-semibold glow-primary">Try MapMyLED <ArrowRight className="h-4 w-4" /></Button></Link><Link href="#features"><Button size="lg" variant="outline">Explore all features</Button></Link></div>
      </div>
    </section>
  );
}
