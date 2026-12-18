'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import {
  ArrowRight,
  Cable,
  Calculator,
  Check,
  ChevronLeft,
  ChevronRight,
  Download,
  FolderKanban,
  GitBranch,
  Layers,
  ListChecks,
  Map as MapIcon,
  Package,
  PackagePlus,
  Pause,
  Play,
  Server,
  Settings2,
  ShoppingBag,
  Sparkles,
  Upload,
  Workflow,
  Zap,
  type LucideIcon,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

type DemoKey =
  | 'projects'
  | 'pixel-map'
  | 'calculator'
  | 'power-data'
  | 'hardware-list'
  | 'rack-drawing'
  | 'signal-flow'
  | 'pre-visual'
  | 'my-products'
  | 'add-led';

type DemoTab = {
  key: DemoKey;
  label: string;
  icon: LucideIcon;
  accent: string;
  description: string;
};

const demoTabs: DemoTab[] = [
  { key: 'projects', label: 'Projects', icon: FolderKanban, accent: 'text-sky-400', description: 'Keep every screen, export, and revision together.' },
  { key: 'pixel-map', label: 'Pixel Map', icon: MapIcon, accent: 'text-blue-400', description: 'Build the wall tile by tile and see the wiring at a glance.' },
  { key: 'calculator', label: 'LED Calculator', icon: Calculator, accent: 'text-amber-400', description: 'Turn a product choice into an instant technical summary.' },
  { key: 'power-data', label: 'Power & Data', icon: Zap, accent: 'text-orange-400', description: 'Check circuit and processor capacity before the show.' },
  { key: 'hardware-list', label: 'Hardware List', icon: ListChecks, accent: 'text-emerald-400', description: 'Track the gear your design depends on.' },
  { key: 'rack-drawing', label: 'Rack Drawing', icon: Server, accent: 'text-rose-400', description: 'Arrange equipment into clear front and rear rack views.' },
  { key: 'signal-flow', label: 'Signal Flow', icon: GitBranch, accent: 'text-cyan-400', description: 'Document the path from source to processor to wall.' },
  { key: 'pre-visual', label: 'Pre-Visual', icon: Workflow, accent: 'text-lime-400', description: 'Preview the screen layout before the gear arrives.' },
  { key: 'my-products', label: 'My Products', icon: ShoppingBag, accent: 'text-teal-400', description: 'Keep your private LED product library ready to use.' },
  { key: 'add-led', label: 'Add LED Product', icon: PackagePlus, accent: 'text-yellow-400', description: 'Add a custom tile when it is not in the library.' },
];

const panelClass = 'rounded-xl border border-white/10 bg-white/[0.035]';
const mutedLabelClass = 'text-[10px] font-medium uppercase tracking-[0.16em] text-slate-500';

function PreviewChrome({ tab }: { tab: DemoTab }) {
  return (
    <div className="flex items-center justify-between border-b border-white/10 bg-slate-950/90 px-4 py-3 text-xs">
      <div className="flex items-center gap-3 text-slate-400">
        <div className="flex gap-1.5" aria-hidden="true">
          <span className="h-2 w-2 rounded-full bg-rose-400/80" />
          <span className="h-2 w-2 rounded-full bg-amber-400/80" />
          <span className="h-2 w-2 rounded-full bg-emerald-400/80" />
        </div>
        <span className="hidden sm:inline">mapmyled.app / sample-project</span>
        <span className="sm:hidden">Sample project</span>
      </div>
      <div className="flex items-center gap-2 text-emerald-400">
        <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse" />
        <span className="hidden sm:inline">Interactive preview</span>
        <span className="sm:hidden">Preview</span>
      </div>
      <span className={cn('hidden md:inline font-medium', tab.accent)}>{tab.label}</span>
    </div>
  );
}

function MiniHeader({ title, detail }: { title: string; detail: string }) {
  return (
    <div className="mb-5 flex items-start justify-between gap-4">
      <div>
        <div className={mutedLabelClass}>Sample project</div>
        <h3 className="mt-1 text-lg font-semibold tracking-tight text-white">{title}</h3>
      </div>
      <span className="rounded-full border border-emerald-400/20 bg-emerald-400/10 px-2.5 py-1 text-[10px] font-semibold text-emerald-300">DEMO DATA</span>
      <span className="sr-only">{detail}</span>
    </div>
  );
}

function PixelMapScene() {
  return (
    <div>
      <MiniHeader title="Main Stage · Pixel Map" detail="3840 by 2160 pixel screen with 192 tiles" />
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_180px]">
        <div className={cn(panelClass, 'relative overflow-hidden p-4')}>
          <div className="mb-4 flex items-center justify-between text-xs text-slate-400">
            <span>LED wall layout</span>
            <span className="font-mono text-blue-300">12 × 8 tiles</span>
          </div>
          <div className="relative grid grid-cols-8 gap-1.5 rounded-lg border border-blue-400/20 bg-slate-950/80 p-3">
            <div className="pointer-events-none absolute inset-x-4 top-1/2 h-px bg-gradient-to-r from-transparent via-blue-300/70 to-transparent" />
            {Array.from({ length: 32 }).map((_, index: number) => (
              <div
                key={index}
                className={cn(
                  'aspect-square rounded-[3px] border transition-all duration-700',
                  index % 9 === 0
                    ? 'border-amber-300/70 bg-amber-300/35 shadow-[0_0_14px_rgba(252,211,77,0.35)]'
                    : index % 5 === 0
                      ? 'border-emerald-300/60 bg-emerald-300/25'
                      : 'border-blue-300/50 bg-blue-400/25'
                )}
                style={{ animationDelay: `${index * 45}ms` }}
              />
            ))}
          </div>
          <div className="mt-4 flex flex-wrap gap-3 text-[10px] text-slate-400">
            <span className="flex items-center gap-1.5"><i className="h-2 w-2 rounded-sm bg-blue-400/70" /> Data path</span>
            <span className="flex items-center gap-1.5"><i className="h-2 w-2 rounded-sm bg-emerald-300/70" /> Power group</span>
            <span className="flex items-center gap-1.5"><i className="h-2 w-2 rounded-sm bg-amber-300/80" /> Selected</span>
          </div>
        </div>
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-1">
          {[
            ['Tiles', '192'],
            ['Data ports', '4'],
            ['Circuits', '16'],
            ['Output', '4K'],
          ].map(([label, value]) => (
            <div key={label} className={cn(panelClass, 'p-3')}>
              <div className="text-[10px] text-slate-500">{label}</div>
              <div className="mt-1 text-lg font-semibold text-blue-300">{value}</div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function CalculatorScene() {
  return (
    <div>
      <MiniHeader title="LED Calculator" detail="Technical summary for a selected LED product" />
      <div className="grid gap-4 lg:grid-cols-[1fr_1.2fr]">
        <div className={cn(panelClass, 'space-y-4 p-4')}>
          <div className="flex items-center gap-3 rounded-lg border border-amber-400/20 bg-amber-400/10 p-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-amber-400/15 text-amber-300"><Layers className="h-4 w-4" /></div>
            <div><div className="text-xs font-semibold text-white">Absen PL4.8</div><div className="text-[10px] text-slate-400">500 × 500 mm · 4.8 mm pixel pitch</div></div>
          </div>
          {[
            ['Screen width', '6.0 m'],
            ['Screen height', '3.5 m'],
            ['Tile count', '84'],
            ['Processor', 'Brompton SX40'],
          ].map(([label, value]) => (
            <div key={label} className="flex items-center justify-between border-b border-white/10 pb-2 text-xs last:border-0 last:pb-0"><span className="text-slate-400">{label}</span><span className="font-medium text-white">{value}</span></div>
          ))}
        </div>
        <div className={cn(panelClass, 'grid grid-cols-2 gap-3 p-4')}>
          {[
            ['Resolution', '1,248 × 728', 'text-blue-300'],
            ['Refresh rate', '3,840 Hz', 'text-emerald-300'],
            ['Power max', '23.5 kW', 'text-orange-300'],
            ['Data load', '62%', 'text-amber-300'],
          ].map(([label, value, color]) => (
            <div key={label} className="rounded-lg bg-white/[0.04] p-4"><div className="text-[10px] text-slate-500">{label}</div><div className={cn('mt-2 text-xl font-semibold', color)}>{value}</div><div className="mt-2 h-1 rounded-full bg-white/10"><div className="h-1 w-2/3 rounded-full bg-current opacity-70" /></div></div>
          ))}
        </div>
      </div>
    </div>
  );
}

function PowerDataScene() {
  const circuits = [
    { label: 'Circuit 01', value: '78%', color: 'bg-emerald-400' },
    { label: 'Circuit 02', value: '64%', color: 'bg-blue-400' },
    { label: 'Circuit 03', value: '91%', color: 'bg-amber-400' },
    { label: 'Circuit 04', value: '48%', color: 'bg-cyan-400' },
  ];
  return (
    <div>
      <MiniHeader title="Power & Data" detail="Circuit load and processor port checks" />
      <div className="grid gap-4 lg:grid-cols-[1.1fr_0.9fr]">
        <div className={cn(panelClass, 'p-4')}>
          <div className="mb-4 flex items-center justify-between"><span className="text-xs text-slate-400">Power circuits · 208 V / 3-phase</span><span className="text-xs font-semibold text-orange-300">23.5 kW total</span></div>
          <div className="space-y-4">
            {circuits.map((circuit) => (
              <div key={circuit.label}>
                <div className="mb-1.5 flex justify-between text-[11px]"><span className="text-slate-300">{circuit.label}</span><span className="font-mono text-slate-400">{circuit.value}</span></div>
                <div className="h-2 rounded-full bg-white/10"><div className={cn('h-2 rounded-full transition-all duration-700', circuit.color)} style={{ width: circuit.value }} /></div>
              </div>
            ))}
          </div>
        </div>
        <div className="grid grid-cols-2 gap-3">
          {[
            ['Tiles / circuit', '6'],
            ['Tiles / port', '48'],
            ['Total amps', '65.2 A'],
            ['Safety margin', '20%'],
          ].map(([label, value]) => <div key={label} className={cn(panelClass, 'p-4')}><div className="text-[10px] text-slate-500">{label}</div><div className="mt-2 text-xl font-semibold text-orange-300">{value}</div></div>)}
        </div>
      </div>
    </div>
  );
}

function HardwareListScene() {
  const items = [
    ['LED panels', '84 × Absen PL4.8', 'Ready', 'bg-emerald-400'],
    ['Processors', '2 × Brompton SX40', 'Ready', 'bg-emerald-400'],
    ['Power distro', '4 × 20 A circuits', 'Review', 'bg-amber-400'],
    ['Data cables', '12 × Cat6 shielded', 'Ready', 'bg-emerald-400'],
  ];
  return (
    <div>
      <MiniHeader title="Hardware List" detail="Equipment and quantities generated from the sample project" />
      <div className={cn(panelClass, 'overflow-hidden')}>
        <div className="grid grid-cols-[1fr_1.6fr_80px] gap-3 border-b border-white/10 px-4 py-3 text-[10px] uppercase tracking-wider text-slate-500"><span>Category</span><span>Equipment</span><span>Status</span></div>
        {items.map(([category, name, status, dot]) => <div key={category} className="grid grid-cols-[1fr_1.6fr_80px] items-center gap-3 border-b border-white/5 px-4 py-4 text-xs last:border-0"><span className="text-slate-400">{category}</span><span className="font-medium text-white">{name}</span><span className="flex items-center gap-1.5 text-slate-300"><i className={cn('h-1.5 w-1.5 rounded-full', dot)} />{status}</span></div>)}
      </div>
      <div className="mt-4 flex items-center gap-2 text-[11px] text-slate-400"><Download className="h-3.5 w-3.5 text-emerald-300" /> Export a clean equipment schedule for the crew.</div>
    </div>
  );
}

function RackDrawingScene() {
  const rack = (rear: boolean) => <div className={cn(panelClass, 'p-3')}><div className="mb-3 flex items-center justify-between text-[10px] text-slate-400"><span>{rear ? 'Rear elevation' : 'Front elevation'}</span><span className="font-mono text-rose-300">24 RU</span></div><div className="space-y-1 rounded-lg border border-rose-400/20 bg-slate-950/90 p-2">{Array.from({ length: 7 }).map((_, index: number) => <div key={index} className={cn('flex h-5 items-center rounded border px-2 text-[9px]', index === (rear ? 2 : 4) ? 'border-rose-300/50 bg-rose-400/20 text-rose-100' : 'border-white/10 bg-white/[0.035] text-slate-500')}><span className="mr-2 font-mono">{String(index + 1).padStart(2, '0')}</span>{index === (rear ? 2 : 4) ? (rear ? 'Power distribution' : 'Brompton SX40') : 'Available rail space'}</div>)}</div></div>;
  return <div><MiniHeader title="Rack Drawing" detail="Front and rear equipment elevations" /><div className="grid gap-4 md:grid-cols-2">{rack(false)}{rack(true)}</div><div className="mt-4 flex items-center gap-2 text-[11px] text-slate-400"><Settings2 className="h-3.5 w-3.5 text-rose-300" /> Drag equipment into the rack and export a fabrication-ready drawing.</div></div>;
}

function SignalFlowScene() {
  return (
    <div>
      <MiniHeader title="Signal Flow" detail="Source to processor to LED wall signal path" />
      <div className={cn(panelClass, 'relative min-h-[244px] overflow-hidden p-4')}>
        <div className="absolute left-[18%] top-[42%] h-px w-[62%] bg-gradient-to-r from-cyan-400/20 via-cyan-300 to-cyan-400/20" />
        <div className="grid h-full grid-cols-3 items-center gap-3">
          {[
            { label: 'Media server', sub: 'Output 01–04', icon: MonitorIcon, color: 'border-blue-300/40 bg-blue-400/10 text-blue-200' },
            { label: 'Brompton SX40', sub: '4 processor ports', icon: GitBranch, color: 'border-cyan-300/40 bg-cyan-400/10 text-cyan-200' },
            { label: 'Main Stage', sub: '192 mapped tiles', icon: MapIcon, color: 'border-emerald-300/40 bg-emerald-400/10 text-emerald-200' },
          ].map((node) => { const NodeIcon = node.icon; return <div key={node.label} className={cn('relative z-10 rounded-xl border p-4 text-center', node.color)}><NodeIcon className="mx-auto mb-2 h-5 w-5" /><div className="text-xs font-semibold">{node.label}</div><div className="mt-1 text-[10px] opacity-70">{node.sub}</div></div>; })}
        </div>
        <div className="absolute bottom-3 left-4 flex items-center gap-2 text-[10px] text-slate-500"><Cable className="h-3.5 w-3.5 text-cyan-300" /> Data path validated · backup path available</div>
      </div>
    </div>
  );
}

function PreVisualScene() {
  return <div><MiniHeader title="Pre-Visual" detail="Sample screen positioned inside a stage preview" /><div className={cn(panelClass, 'grid gap-4 p-4 md:grid-cols-[1fr_170px]')}><div className="relative min-h-[230px] overflow-hidden rounded-lg border border-lime-300/20 bg-[radial-gradient(circle_at_50%_35%,rgba(132,204,22,0.18),transparent_40%),linear-gradient(135deg,#111827,#020617)]"><div className="absolute left-[14%] right-[14%] top-[22%] h-[44%] rounded border border-lime-300/60 bg-lime-300/10 shadow-[0_0_45px_rgba(163,230,53,0.18)]"><div className="grid h-full grid-cols-8 gap-1 p-2 opacity-80">{Array.from({ length: 24 }).map((_, index: number) => <span key={index} className="rounded-sm bg-lime-200/40" />)}</div></div><div className="absolute bottom-4 left-0 right-0 text-center text-[10px] uppercase tracking-[0.2em] text-slate-500">Main stage / sample venue</div></div><div className="space-y-3"><div className="text-[10px] uppercase tracking-wider text-slate-500">Scene settings</div>{[['Screen size', '6 × 3.5 m'], ['View angle', 'Front'], ['Brightness', '80%'], ['Content', 'Test pattern']].map(([label, value]) => <div key={label} className="flex items-center justify-between border-b border-white/10 pb-2 text-[11px] last:border-0"><span className="text-slate-400">{label}</span><span className="font-medium text-lime-200">{value}</span></div>)}</div></div></div>;
}

function ProjectsScene() {
  return <div><MiniHeader title="Projects" detail="Saved project history and current work" /><div className={cn(panelClass, 'overflow-hidden')}><div className="flex items-center justify-between border-b border-white/10 px-4 py-3"><span className="text-xs text-slate-400">Recent projects</span><span className="rounded-md bg-sky-400/10 px-2 py-1 text-[10px] font-semibold text-sky-300">3 saved</span></div>{[['Main Stage', 'Updated just now', '192 tiles'], ['Touring wall - East', 'Updated yesterday', '96 tiles'], ['Corporate lobby', 'Updated 4 days ago', '48 tiles']].map(([name, time, count]) => <div key={name} className="flex items-center gap-3 border-b border-white/5 px-4 py-4 last:border-0"><div className="flex h-9 w-9 items-center justify-center rounded-lg bg-sky-400/10 text-sky-300"><FolderKanban className="h-4 w-4" /></div><div className="min-w-0 flex-1"><div className="truncate text-xs font-semibold text-white">{name}</div><div className="mt-1 text-[10px] text-slate-500">{time}</div></div><span className="text-[10px] text-slate-400">{count}</span><ChevronRight className="h-3.5 w-3.5 text-slate-600" /></div>)}</div><div className="mt-4 flex items-center gap-2 text-[11px] text-slate-400"><Upload className="h-3.5 w-3.5 text-sky-300" /> Import or export a complete project file whenever you need it.</div></div>;
}

function MyProductsScene() {
  return <div><MiniHeader title="My Products" detail="Private LED product library" /><div className="grid gap-3 sm:grid-cols-2">{[['Absen PL4.8', '500 × 500 mm', '4.8 mm', 'bg-blue-400'], ['ROE CB5', '500 × 500 mm', '5.9 mm', 'bg-teal-400'], ['Custom touring tile', '500 × 500 mm', '3.9 mm', 'bg-amber-400'], ['Indoor lobby tile', '250 × 250 mm', '2.6 mm', 'bg-emerald-400']].map(([name, size, pitch, color]) => <div key={name} className={cn(panelClass, 'flex items-center gap-3 p-4')}><div className={cn('h-10 w-10 rounded-lg opacity-80', color)} /><div><div className="text-xs font-semibold text-white">{name}</div><div className="mt-1 text-[10px] text-slate-500">{size} · {pitch} pixel pitch</div></div><Check className="ml-auto h-4 w-4 text-emerald-300" /></div>)}</div><div className="mt-4 flex items-center gap-2 text-[11px] text-slate-400"><ShoppingBag className="h-3.5 w-3.5 text-teal-300" /> Your private library appears in every tool.</div></div>;
}

function AddLedScene() {
  return <div><MiniHeader title="Add LED Product" detail="Create a custom product for the private library" /><div className="grid gap-4 lg:grid-cols-[1fr_0.8fr]"><div className={cn(panelClass, 'space-y-3 p-4')}>{[['Product name', 'Custom touring tile'], ['Width', '500'], ['Height', '500'], ['Pixel pitch', '3.9']].map(([label, value]) => <div key={label}><div className="mb-1.5 text-[10px] text-slate-500">{label}</div><div className="flex items-center rounded-md border border-white/10 bg-slate-950/70 px-3 py-2 text-xs text-slate-200"><span className="flex-1">{value}</span><span className="text-[10px] text-slate-600">{label === 'Product name' ? '' : 'mm'}</span></div></div>)}</div><div className={cn(panelClass, 'flex flex-col justify-between p-4')}><div><div className={mutedLabelClass}>Preview</div><div className="mt-4 flex aspect-square max-w-[150px] items-center justify-center rounded-xl border border-yellow-300/40 bg-yellow-300/10 text-center text-xs text-yellow-100">500<br />×<br />500 mm</div></div><div className="mt-5 flex items-center gap-2 text-[11px] text-slate-400"><Package className="h-3.5 w-3.5 text-yellow-300" /> Saved privately to your library.</div></div></div></div>;
}

function MonitorIcon({ className }: { className?: string }) {
  return <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><rect x="3" y="4" width="18" height="13" rx="2" /><path d="M8 21h8M12 17v4" /></svg>;
}

function DemoScene({ tab }: { tab: DemoTab }) {
  switch (tab.key) {
    case 'projects': return <ProjectsScene />;
    case 'pixel-map': return <PixelMapScene />;
    case 'calculator': return <CalculatorScene />;
    case 'power-data': return <PowerDataScene />;
    case 'hardware-list': return <HardwareListScene />;
    case 'rack-drawing': return <RackDrawingScene />;
    case 'signal-flow': return <SignalFlowScene />;
    case 'pre-visual': return <PreVisualScene />;
    case 'my-products': return <MyProductsScene />;
    case 'add-led': return <AddLedScene />;
  }
}

export function ProductDemo() {
  const [activeIndex, setActiveIndex] = useState<number>(1);
  const [isPlaying, setIsPlaying] = useState<boolean>(true);
  const [prefersReducedMotion, setPrefersReducedMotion] = useState<boolean>(false);
  const activeTab: DemoTab = demoTabs[activeIndex] ?? demoTabs[0];
  const ActiveIcon = activeTab.icon;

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
    }, 5200);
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
          <h2 className="text-3xl font-bold tracking-tight sm:text-5xl">One project. Every tool connected.</h2>
          <p className="text-lg leading-relaxed text-muted-foreground">Explore a sample LED project and see how MapMyLED turns a wall layout into calculations, wiring, equipment lists, and ready-to-share documentation.</p>
        </div>

        <div
          className="mx-auto max-w-6xl overflow-hidden rounded-2xl border border-border/70 bg-slate-950 shadow-2xl shadow-primary/10"
          onMouseEnter={() => setIsPlaying(false)}
          onMouseLeave={() => { if (!prefersReducedMotion) setIsPlaying(true); }}
          onFocus={() => setIsPlaying(false)}
        >
          <PreviewChrome tab={activeTab} />
          <div className="grid lg:grid-cols-[190px_minmax(0,1fr)]">
            <div className="flex gap-2 overflow-x-auto border-b border-white/10 bg-slate-950/60 p-3 lg:flex-col lg:border-b-0 lg:border-r lg:p-4" role="tablist" aria-label="MapMyLED tools">
              {demoTabs.map((tab, index: number) => {
                const Icon = tab.icon;
                const isActive = index === activeIndex;
                return <button key={tab.key} type="button" role="tab" aria-selected={isActive} onClick={() => selectTab(index)} className={cn('group flex shrink-0 items-center gap-2.5 rounded-lg px-3 py-2.5 text-left text-xs transition-all lg:w-full', isActive ? 'bg-white/10 text-white shadow-inner' : 'text-slate-500 hover:bg-white/[0.04] hover:text-slate-200')}><Icon className={cn('h-4 w-4 shrink-0 transition-colors', isActive ? tab.accent : 'text-slate-600 group-hover:text-slate-300')} /><span className="whitespace-nowrap">{tab.label}</span>{isActive && <span className="ml-auto hidden h-1.5 w-1.5 rounded-full bg-emerald-400 lg:block" />}</button>;
              })}
            </div>
            <div className="min-w-0 bg-slate-900/50 p-3 sm:p-5 lg:p-7">
              <div key={activeTab.key} className="animate-fade-in">
                <div className="mb-5 flex items-center gap-3"><div className={cn('flex h-9 w-9 items-center justify-center rounded-lg bg-white/5', activeTab.accent)}><ActiveIcon className="h-4 w-4" /></div><div><h3 className="text-sm font-semibold text-white">{activeTab.label}</h3><p className="text-xs text-slate-400">{activeTab.description}</p></div></div>
                <DemoScene tab={activeTab} />
              </div>
              <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-white/10 pt-4"><div className="flex items-center gap-2"><button type="button" onClick={() => moveTab(-1)} aria-label="Previous preview" className="rounded-md border border-white/10 p-2 text-slate-400 transition-colors hover:bg-white/10 hover:text-white"><ChevronLeft className="h-4 w-4" /></button><button type="button" onClick={() => moveTab(1)} aria-label="Next preview" className="rounded-md border border-white/10 p-2 text-slate-400 transition-colors hover:bg-white/10 hover:text-white"><ChevronRight className="h-4 w-4" /></button><button type="button" onClick={() => setIsPlaying((playing) => !playing)} aria-label={isPlaying ? 'Pause automatic preview' : 'Play automatic preview'} className="flex items-center gap-2 rounded-md border border-white/10 px-3 py-2 text-xs text-slate-400 transition-colors hover:bg-white/10 hover:text-white">{isPlaying ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}{isPlaying ? 'Pause tour' : 'Play tour'}</button></div><div className="flex items-center gap-1.5" aria-label={`Preview ${activeIndex + 1} of ${demoTabs.length}`}>{demoTabs.map((tab, index: number) => <button key={tab.key} type="button" onClick={() => selectTab(index)} aria-label={`Show ${tab.label} preview`} className={cn('h-1.5 rounded-full transition-all', index === activeIndex ? 'w-6 bg-primary' : 'w-1.5 bg-white/20 hover:bg-white/40')} />)}</div></div>
            </div>
          </div>
        </div>

        <div className="mt-8 flex flex-wrap items-center justify-center gap-3"><Link href="/login?next=%2Fapp"><Button size="lg" className="gap-2 font-semibold glow-primary">Try MapMyLED <ArrowRight className="h-4 w-4" /></Button></Link><Link href="#features"><Button size="lg" variant="outline">Explore all features</Button></Link></div>
      </div>
    </section>
  );
}
