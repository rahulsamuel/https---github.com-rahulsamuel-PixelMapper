"use client";

// Interactive canvas for the A/V designer. Behaviour, numbers and interactions
// mirror the reference implementation exactly: tap-port-then-port connecting,
// drag-to-free-spot devices, dirty-only rerouting, hop arcs, label tags,
// tooltip on cable tap, and an overview map bottom-right.

import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { Loader2, ZoomIn, ZoomOut, Maximize } from "lucide-react";
import {
  COL,
  LIB,
  W,
  height,
  nameOf,
  portType,
  portPos,
  freeSpot,
  layout,
  placeLabels,
  pathD,
  usedPort,
  type Dev,
  type PortRef,
  type Cable,
  type Pt,
  type LayoutState,
} from "@/lib/av-designer/engine";

export interface AvDesignerData {
  devs: Dev[];
  cables: Cable[];
  nextId: number;
}

interface AvDesignerCanvasProps {
  data: AvDesignerData;
  onChange: (data: AvDesignerData) => void;
  loading?: boolean;
  projectPicker?: ReactNode;
  message: string;
  onMessage: (msg: string) => void;
}

interface Selection {
  dev?: Dev;
  cable?: Cable;
}

export function AvDesignerCanvas({ data, onChange, loading, projectPicker, message, onMessage }: AvDesignerCanvasProps) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const mapRef = useRef<SVGSVGElement>(null);
  const tipRef = useRef<HTMLDivElement>(null);
  const infoRef = useRef<HTMLSpanElement>(null);

  const layoutState = useRef<LayoutState>({ saved: new Map() });
  const viewRef = useRef({ x: 0, y: 0, k: 1 });
  const selRef = useRef<Selection | null>(null);
  const pendingRef = useRef<PortRef | null>(null);
  const dragRef = useRef<{ obj: Dev | { view: true }; start: { x: number; y: number }; x: number; y: number } | null>(null);
  const tipAtRef = useRef<Pt | null>(null);
  const mapAtRef = useRef<{ l: number; t: number; w: number; h: number } | null>(null);
  const frameRef = useRef(0);
  const steeringRef = useRef(false);
  const pathsRef = useRef<Pt[][]>([]);
  const labelInputRef = useRef<HTMLInputElement>(null);

  const [, setTick] = useState(0);
  const redraw = useCallback(() => setTick((t) => t + 1), []);

  const say = (t: string) => onMessage(t);

  const select = useCallback((item: Selection | null) => {
    selRef.current = item;
    tipAtRef.current = null;
    if (labelInputRef.current) {
      labelInputRef.current.value = item?.cable ? item.cable.label : item?.dev ? item.dev.name || "" : "";
    }
  }, []);

  const draw = useCallback(() => {
    const { devs, cables } = data;
    const view = viewRef.current;
    pathsRef.current = layout(cables, devs, layoutState.current);
    redraw();
  }, [data, redraw]);

  const drawTip = useCallback(() => {
    const tip = tipRef.current;
    const svg = svgRef.current;
    const sel = selRef.current;
    if (!tip || !svg) return;
    const show = !!(tipAtRef.current && sel?.cable);
    tip.hidden = !show;
    if (!show || !sel?.cable) return;
    const { devs } = data;
    const end = (p: PortRef) => {
      const d = devs.find((x) => x.id === p.dev)!;
      return `${nameOf(d, devs)}, ${portType(devs, p)} ${p.side ? "out" : "in"} ${p.i + 1}`;
    };
    if (infoRef.current) {
      infoRef.current.textContent = `${sel.cable.label || "Unlabelled cable"} (${portType(devs, sel.cable.from)})\nFrom: ${end(sel.cable.from)}\nTo: ${end(sel.cable.to)}`;
    }
    tip.style.borderColor = COL[portType(devs, sel.cable.from)];
    const r = svg.getBoundingClientRect();
    const view = viewRef.current;
    const tipAt = tipAtRef.current!;
    const x = tipAt.x * view.k + view.x;
    const y = tipAt.y * view.k + view.y;
    tip.style.left = `${Math.max(4, Math.min(r.width - 224, x - 110))}px`;
    const h = tip.offsetHeight || 90;
    tip.style.top = `${Math.max(4, y - h - 14 < 4 ? y + 14 : y - h - 14)}px`;
  }, [data]);

  const drawMap = useCallback(() => {
    const map = mapRef.current;
    const svg = svgRef.current;
    if (!map || !svg) return;
    const { devs, cables } = data;
    const view = viewRef.current;
    const r = svg.getBoundingClientRect();
    const v = { x: -view.x / view.k, y: -view.y / view.k, w: r.width / view.k, h: r.height / view.k };
    if (!devs.length) {
      map.style.display = "none";
      return;
    }
    const x0 = Math.min(...devs.map((d) => d.x));
    const y0 = Math.min(...devs.map((d) => d.y));
    const x1 = Math.max(...devs.map((d) => d.x + W));
    const y1 = Math.max(...devs.map((d) => d.y + height(d)));
    const all = v.x <= x0 && v.y <= y0 && v.x + v.w >= x1 && v.y + v.h >= y1;
    map.style.display = devs.length && !all ? "block" : "none";
    if (!devs.length || all) return;
    const drag = dragRef.current;
    if (!mapAtRef.current || !drag || !("view" in drag.obj)) {
      const l = Math.min(x0, v.x) - 20;
      const t = Math.min(y0, v.y) - 20;
      mapAtRef.current = {
        l,
        t,
        w: Math.max(x1, v.x + v.w) + 20 - l,
        h: Math.max(y1, v.y + v.h) + 20 - t,
      };
    }
    const mapAt = mapAtRef.current;
    map.setAttribute("viewBox", `${mapAt.l} ${mapAt.t} ${mapAt.w} ${mapAt.h}`);
  }, [data]);

  useEffect(() => {
    draw();
  }, [draw]);

  useEffect(() => {
    drawTip();
    drawMap();
  });

  const update = useCallback(
    (updater: (prev: AvDesignerData) => AvDesignerData) => {
      onChange(updater(data));
    },
    [data, onChange]
  );

  const clickPort = (p: PortRef) => {
    const { devs, cables, nextId } = data;
    if (usedPort(cables, p)) {
      say("That port already has a cable. Delete the cable first.");
      pendingRef.current = null;
      return;
    }
    if (!pendingRef.current) {
      pendingRef.current = p;
      say(`${portType(devs, p)} ${p.side ? "out" : "in"} selected. Tap a highlighted port.`);
      return;
    }
    const a = pendingRef.current;
    pendingRef.current = null;
    if (a.side === p.side) {
      say("Connect an output to an input.");
      return;
    }
    if (a.dev === p.dev) {
      say("Choose a port on different equipment.");
      return;
    }
    if (portType(devs, a) !== portType(devs, p)) {
      say(`Can’t connect ${portType(devs, a)} to ${portType(devs, p)}. Connector types must match.`);
      return;
    }
    const c: Cable = {
      id: nextId,
      from: a.side ? a : p,
      to: a.side ? p : a,
      label: `${portType(devs, a)} ${cables.length + 1}`,
    };
    update((prev) => ({ ...prev, cables: [...prev.cables, c], nextId: prev.nextId + 1 }));
    select({ cable: c });
    say("Connected. Edit the cable label above.");
  };

  const onPointerDown = (e: React.PointerEvent<SVGSVGElement>) => {
    const target = e.target as SVGElement;
    const ds = target.dataset;
    const start = { x: e.clientX, y: e.clientY };
    if (ds.port) {
      clickPort(JSON.parse(ds.port) as PortRef);
    } else if (ds.cable) {
      pendingRef.current = null;
      const cable = data.cables.find((c) => c.id === Number(ds.cable));
      if (cable) {
        select({ cable });
        const r = svgRef.current!.getBoundingClientRect();
        const view = viewRef.current;
        tipAtRef.current = { x: (e.clientX - r.left - view.x) / view.k, y: (e.clientY - r.top - view.y) / view.k };
      }
    } else {
      const d = data.devs.find((x) => x.id === Number(ds.dev));
      pendingRef.current = null;
      select(d ? { dev: d } : null);
      const view = viewRef.current;
      if (d) {
        dragRef.current = { obj: d, start, x: d.x, y: d.y };
      } else {
        dragRef.current = { obj: { view: true }, start, x: view.x, y: view.y };
      }
      svgRef.current?.setPointerCapture(e.pointerId);
    }
    redraw();
  };

  const onPointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    const drag = dragRef.current;
    if (!drag) return;
    const k = "view" in drag.obj ? 1 : viewRef.current.k;
    const x = Math.round(drag.x + (e.clientX - drag.start.x) / k);
    const y = Math.round(drag.y + (e.clientY - drag.start.y) / k);
    if ("view" in drag.obj) {
      Object.assign(viewRef.current, { x, y });
    } else {
      const spot = freeSpot(drag.obj, x, y, data.devs);
      drag.obj.x = spot.x;
      drag.obj.y = spot.y;
    }
    if (!frameRef.current) {
      frameRef.current = requestAnimationFrame(() => {
        frameRef.current = 0;
        draw();
      });
    }
  };

  const commitDrag = useCallback(() => {
    const drag = dragRef.current;
    if (!drag || "view" in drag.obj) {
      dragRef.current = null;
      return;
    }

    const moved = drag.obj.x !== drag.x || drag.obj.y !== drag.y;
    if (moved) {
      const movedDevice = { ...drag.obj };
      const nextDevs = data.devs.map((device) =>
        device.id === movedDevice.id ? movedDevice : device
      );
      if (selRef.current?.dev?.id === movedDevice.id) {
        selRef.current = { dev: movedDevice };
      }
      onChange({ ...data, devs: nextDevs });
      select(null);
    }
    dragRef.current = null;
  }, [data, onChange, select]);

  const onPointerUp = () => {
    commitDrag();
  };

  const onLabelInput = (value: string) => {
    const sel = selRef.current;
    if (!sel) return;
    if (sel.cable) {
      update((prev) => ({
        ...prev,
        cables: prev.cables.map((c) => (c.id === sel.cable!.id ? { ...c, label: value } : c)),
      }));
      sel.cable.label = value;
    } else if (sel.dev) {
      update((prev) => ({
        ...prev,
        devs: prev.devs.map((d) => (d.id === sel.dev!.id ? { ...d, name: value } : d)),
      }));
      sel.dev.name = value;
    }
    redraw();
  };

  const deleteSelected = () => {
    const sel = selRef.current;
    if (!sel) return;
    if (sel.cable) {
      update((prev) => ({ ...prev, cables: prev.cables.filter((c) => c.id !== sel.cable!.id) }));
    } else if (sel.dev) {
      update((prev) => ({
        ...prev,
        devs: prev.devs.filter((d) => d.id !== sel.dev!.id),
        cables: prev.cables.filter((c) => c.from.dev !== sel.dev!.id && c.to.dev !== sel.dev!.id),
      }));
    }
    select(null);
    pendingRef.current = null;
    redraw();
  };

  const addEquipment = (type: string) => {
    const view = viewRef.current;
    const k = data.devs.length % 6;
    const dev: Dev = { id: data.nextId, type, x: (30 - view.x) / view.k + k * 20, y: (30 - view.y) / view.k + k * 20 };
    const spot = freeSpot(dev, dev.x, dev.y, data.devs);
    dev.x = spot.x;
    dev.y = spot.y;
    update((prev) => ({ ...prev, devs: [...prev.devs, dev], nextId: prev.nextId + 1 }));
    select({ dev });
    redraw();
  };

  const zoom = (f: number) => {
    const svg = svgRef.current;
    if (!svg) return;
    const r = svg.getBoundingClientRect();
    const view = viewRef.current;
    const k = Math.min(2.5, Math.max(0.25, view.k * f));
    const m = k / view.k;
    view.x = r.width / 2 - (r.width / 2 - view.x) * m;
    view.y = r.height / 2 - (r.height / 2 - view.y) * m;
    view.k = k;
    redraw();
  };

  const fit = () => {
    const svg = svgRef.current;
    if (!svg || !data.devs.length) return;
    const r = svg.getBoundingClientRect();
    const view = viewRef.current;
    const x0 = Math.min(...data.devs.map((d) => d.x)) - 50;
    const y0 = Math.min(...data.devs.map((d) => d.y)) - 50;
    const x1 = Math.max(...data.devs.map((d) => d.x + W)) + 50;
    const y1 = Math.max(...data.devs.map((d) => d.y + height(d))) + 50;
    view.k = Math.min(1.5, r.width / (x1 - x0), r.height / (y1 - y0)) || 1;
    view.x = (r.width - (x0 + x1) * view.k) / 2;
    view.y = (r.height - (y0 + y1) * view.k) / 2;
    redraw();
  };

  // Tap or drag on the overview map to move there.
  const steer = (e: React.PointerEvent<SVGSVGElement>) => {
    const map = mapRef.current;
    const svg = svgRef.current;
    if (!map || !svg || !mapAtRef.current) return;
    const m = map.getBoundingClientRect();
    const r = svg.getBoundingClientRect();
    const mapAt = mapAtRef.current;
    const view = viewRef.current;
    const k = Math.min(m.width / mapAt.w, m.height / mapAt.h);
    const x = mapAt.l + mapAt.w / 2 + (e.clientX - m.left - m.width / 2) / k;
    const y = mapAt.t + mapAt.h / 2 + (e.clientY - m.top - m.height / 2) / k;
    view.x = r.width / 2 - x * view.k;
    view.y = r.height / 2 - y * view.k;
    dragRef.current = { obj: { view: true }, start: { x: 0, y: 0 }, x: 0, y: 0 };
    redraw();
    dragRef.current = null;
  };

  useEffect(() => {
    const onResize = () => redraw();
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, [redraw]);

  useEffect(() => () => {
    if (frameRef.current) cancelAnimationFrame(frameRef.current);
  }, []);

  // ── Rendering (declarative mirror of the reference draw()) ──
  const { devs, cables } = data;
  const view = viewRef.current;
  const sel = selRef.current;
  const pending = pendingRef.current;
  const paths = pathsRef.current;
  const labelRects = paths.length ? placeLabels(paths, cables, devs) : [];

  return (
    <div className="flex h-full w-full min-w-0 overflow-hidden relative">
      {loading && (
        <div className="absolute inset-0 z-30 flex items-center justify-center bg-background/80">
          <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
        </div>
      )}

      {/* Left rail: add equipment, label, delete */}
      <div className="w-52 flex-shrink-0 border-r bg-sidebar flex flex-col overflow-hidden">
        {projectPicker && <div className="p-3 border-b">{projectPicker}</div>}
        <div className="p-3 border-b">
          <h3 className="text-sm font-semibold">Equipment</h3>
          <p className="text-xs text-muted-foreground mt-0.5">Tap a port, then a matching port, to connect.</p>
        </div>
        <div className="flex-1 overflow-y-auto p-2 space-y-0.5">
          {Object.keys(LIB).map((type) => (
            <button
              key={type}
              onClick={() => addEquipment(type)}
              className="w-full flex items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-sm transition-colors hover:bg-muted text-foreground"
            >
              <span className="truncate flex-1">{type}</span>
              <span className="text-[10px] text-muted-foreground/60">
                {LIB[type][0].length}in · {LIB[type][1].length}out
              </span>
            </button>
          ))}
        </div>
        <div className="border-t p-3 space-y-2">
          <label className="text-xs font-medium text-muted-foreground">Label for selected item</label>
          <input
            ref={labelInputRef}
            disabled={!sel}
            onChange={(e) => onLabelInput(e.target.value)}
            placeholder={sel?.cable ? "Cable label" : sel?.dev ? "Device name" : "Nothing selected"}
            className="w-full rounded-md border bg-background px-2.5 py-1.5 text-sm outline-none focus:border-primary disabled:opacity-40"
          />
          <button
            disabled={!sel}
            onClick={deleteSelected}
            className="w-full text-xs text-destructive hover:bg-destructive/10 rounded-md py-2 border border-destructive/20 disabled:opacity-40"
          >
            Delete selected
          </button>
        </div>
      </div>

      {/* Canvas */}
      <div ref={wrapRef} className="flex-1 relative min-w-0 overflow-hidden bg-black">
        <p className="absolute top-1.5 left-2 z-20 text-[11px] text-muted-foreground/80 pointer-events-none" role="status">
          {message}
        </p>
        <svg
          ref={svgRef}
          className="block w-full h-full"
          style={{ touchAction: "none", userSelect: "none" }}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerUp}
        >
          <defs>
            <pattern id="av-dots" width={20} height={20} patternUnits="userSpaceOnUse">
              <circle cx={2} cy={2} r={1} fill="#4a4a4a" />
            </pattern>
          </defs>
          <g transform={`translate(${view.x} ${view.y}) scale(${view.k})`}>
            <rect x={-3000} y={-3000} width={7000} height={7000} fill="url(#av-dots)" />
            {cables.map((c, i) => {
              const path = paths[i];
              if (!path) return null;
              const type = portType(devs, c.from);
              const lit = !sel || (sel.cable ? sel.cable === c : c.from.dev === sel.dev!.id || c.to.dev === sel.dev!.id);
              return (
                <g key={c.id}>
                  <path d={pathD(path, i, paths)} fill="none" className="pointer-events-none" opacity={lit ? 1 : 0.25} stroke={COL[type]} strokeWidth={sel?.cable === c ? 5 : 2.5} />
                  <path d={pathD(path, i, paths)} fill="none" stroke="transparent" strokeWidth={14} style={{ cursor: "pointer" }} data-cable={c.id} />
                </g>
              );
            })}
            {devs.map((dv) => {
              const isSel = sel?.dev === dv;
              return (
                <g key={dv.id} opacity={sel && sel.cable ? 1 : 1}>
                  <rect x={dv.x} y={dv.y} width={W} height={height(dv)} rx={2} fill="#08241b" stroke={isSel ? "#eef5e9" : "#b9cdb4"} strokeWidth={isSel ? 2 : 1} style={{ cursor: "move" }} data-dev={dv.id} />
                  <text x={dv.x + W / 2} y={dv.y + 18} textAnchor="middle" fontWeight={700} fill="#eef5e9" fontSize={11} pointerEvents="none">
                    {nameOf(dv, devs)}
                  </text>
                  {LIB[dv.type].map((list, side) =>
                    list.map((t, i) => {
                      const p: PortRef = { dev: dv.id, side: side as 0 | 1, i };
                      const { x, y } = portPos(devs, p);
                      const on = !!(pending && pending.dev === dv.id && pending.side === side && pending.i === i);
                      const fits = !!(pending && pending.side !== side && pending.dev !== dv.id && portType(devs, pending) === t && !usedPort(cables, p));
                      return (
                        <g key={`${side}-${i}`}>
                          <text x={x + (side ? -10 : 10)} y={y + 4} textAnchor={side ? "end" : "start"} fill="#eef5e9" fontSize={11} pointerEvents="none">
                            {t}{side ? " out" : " in"}
                          </text>
                          <circle cx={x} cy={y} r={on || fits ? 9 : 6} fill={COL[t]} stroke="#eef5e9" strokeWidth={on || fits ? 2 : 0} opacity={pending && !on && !fits ? 0.3 : 1} pointerEvents="none" />
                          <circle cx={x} cy={y} r={2.5} fill="#08241b" pointerEvents="none" />
                          <circle cx={x} cy={y} r={10} fill="transparent" style={{ cursor: "pointer" }} data-port={JSON.stringify(p)} />
                        </g>
                      );
                    })
                  )}
                </g>
              );
            })}
            {labelRects.map((r, i) => {
              if (!r) return null;
              const c = cables[i];
              return (
                <g key={`lbl-${c.id}`}>
                  <rect x={r.x} y={r.y} width={r.w} height={r.h} rx={4} fill="#08241b" stroke={COL[portType(devs, c.from)]} style={{ cursor: "pointer" }} data-cable={c.id} />
                  <text x={r.x + r.w / 2} y={r.y + 12} textAnchor="middle" fill="#eef5e9" fontSize={11} style={{ cursor: "pointer" }} data-cable={c.id}>
                    {c.label}
                  </text>
                </g>
              );
            })}
          </g>
        </svg>

        {/* Tooltip */}
        <div ref={tipRef} hidden className="absolute w-[220px] p-2 pl-2.5 bg-[#161616] border-2 rounded-lg whitespace-pre-line leading-relaxed text-[13px] z-20" role="tooltip">
          <button className="float-right px-1.5 -mt-1 text-muted-foreground hover:text-foreground" onClick={() => { select(null); redraw(); }} aria-label="Close">
            ×
          </button>
          <span ref={infoRef} />
        </div>

        {/* Overview map */}
        <svg
          ref={mapRef}
          aria-label="Overview map"
          className="absolute right-2 bottom-2 border rounded-md cursor-pointer bg-[#111] z-20"
          style={{ width: 132, height: 96, display: "none", touchAction: "none" }}
          onPointerDown={(e) => {
            steeringRef.current = true;
            mapRef.current?.setPointerCapture(e.pointerId);
            steer(e);
          }}
          onPointerMove={(e) => {
            if (steeringRef.current) steer(e);
          }}
          onPointerUp={() => (steeringRef.current = false)}
          onPointerCancel={() => (steeringRef.current = false)}
        >
          {cables.map((c, i) => {
            const path = paths[i];
            if (!path) return null;
            return (
              <polyline
                key={c.id}
                points={path.map((p) => `${p.x},${p.y}`).join(" ")}
                fill="none"
                stroke={COL[portType(devs, c.from)]}
                strokeWidth={1}
                vectorEffect="non-scaling-stroke"
              />
            );
          })}
          {devs.map((d) => (
            <rect key={d.id} x={d.x} y={d.y} width={W} height={height(d)} fill="#777" />
          ))}
          <OverviewViewport mapRef={mapRef} svgRef={svgRef} view={view} />
        </svg>

        {/* Zoom controls */}
        <div className="absolute bottom-3 left-3 z-20 flex gap-1 bg-sidebar border rounded-lg shadow-lg p-1">
          <button className="w-8 h-8 flex items-center justify-center rounded hover:bg-muted" onClick={() => zoom(0.8)} title="Zoom out" aria-label="Zoom out">
            <ZoomOut className="w-4 h-4" />
          </button>
          <button className="w-8 h-8 flex items-center justify-center rounded hover:bg-muted" onClick={() => zoom(1.25)} title="Zoom in" aria-label="Zoom in">
            <ZoomIn className="w-4 h-4" />
          </button>
          <button className="w-8 h-8 flex items-center justify-center rounded hover:bg-muted" onClick={fit} title="Fit all" aria-label="Fit all">
            <Maximize className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
}

// The white box around the visible area on the overview map, drawn last.
function OverviewViewport({
  mapRef,
  svgRef,
  view,
}: {
  mapRef: React.RefObject<SVGSVGElement | null>;
  svgRef: React.RefObject<SVGSVGElement | null>;
  view: { x: number; y: number; k: number };
}) {
  const map = mapRef.current;
  const svg = svgRef.current;
  if (!map || !svg) return null;
  const m = map.getAttribute("viewBox");
  if (!m) return null;
  const r = svg.getBoundingClientRect();
  const v = { x: -view.x / view.k, y: -view.y / view.k, w: r.width / view.k, h: r.height / view.k };
  return (
    <rect x={v.x} y={v.y} width={v.w} height={v.h} fill="rgba(255,255,255,0.13)" stroke="#fff" strokeWidth={1.5} vectorEffect="non-scaling-stroke" />
  );
}
