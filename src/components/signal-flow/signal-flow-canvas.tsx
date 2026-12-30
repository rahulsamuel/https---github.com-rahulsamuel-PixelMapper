"use client";

import { useState, useRef, useCallback, useEffect, useMemo, type MouseEvent, type ReactNode } from "react";
import { cn } from "@/lib/utils";
import { supabase } from "@/lib/supabase/client";
import {
  DEVICE_PRESETS,
  CONVERTER_PRESETS,
  CATEGORY_INFO,
  PRESET_CATEGORY_MAP,
  CABLE_TYPE_NAMES,
  CABLE_LINE_STYLE_OPTIONS,
  DEFAULT_CABLE_LINE_STYLE,
  checkPortCompatibility,
  customDevicePreset,
  DEFAULT_CABLE_STYLE,
  type CableStyle,
  type SignalFlowDevice,
  type SignalFlowConnection,
  type SignalFlowData,
  type DeviceCategory,
  type DevicePreset,
  type DeviceType,
  type PortDirection,
  type SignalFlowPort,
} from "@/lib/signal-flow-types";
import {
  buildCablePath,
  CABLE_STYLE_OPTIONS,
  routeCables,
  type CableRouteInput,
  type RouteEndpoint,
  type RoutePoint,
  type RoutedCable,
} from "@/lib/signal-flow-routing";
import { useAuth } from "@/contexts/auth-context";
import {
  ChevronDown,
  ChevronRight,
  Plus,
  Loader2,
  Cpu,
  AlertTriangle,
  X,
  ZoomIn,
  ZoomOut,
} from "lucide-react";

interface SignalFlowCanvasProps {
  data: SignalFlowData;
  onChange: (data: SignalFlowData) => void;
  exportRef?: { current: HTMLDivElement | null };
  projectPicker?: ReactNode;
  loading?: boolean;
}

function uid() {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    try {
      return crypto.randomUUID();
    } catch {
      // not in secure context — fall through
    }
  }
  return `id-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

function createDeviceFromPreset(preset: DevicePreset, x: number, y: number): SignalFlowDevice {
  return {
    id: uid(),
    type: preset.type,
    name: preset.name,
    x,
    y,
    width: preset.width,
    height: preset.height,
    color: preset.color,
    ports: preset.ports.map((p) => ({ ...p, id: uid() })),
  };
}

const DEVICE_PLACEMENT_GAP = 24;

function deviceBounds(devices: SignalFlowDevice[], excludeId?: string) {
  return devices
    .filter((d) => d.id !== excludeId)
    .map((d) => ({ x: d.x, y: d.y, width: d.width, height: d.height }));
}

// Nudge a device to the nearest gap so equipment never sits on top of other equipment.
function freeSpotDevice(
  movedId: string,
  x: number,
  y: number,
  width: number,
  height: number,
  devices: SignalFlowDevice[]
) {
  const others = deviceBounds(devices, movedId);
  const overlaps = (bx: number, by: number) =>
    others.some(
      (o) =>
        bx < o.x + o.width + DEVICE_PLACEMENT_GAP &&
        bx + width + DEVICE_PLACEMENT_GAP > o.x &&
        by < o.y + o.height + DEVICE_PLACEMENT_GAP &&
        by + height + DEVICE_PLACEMENT_GAP > o.y
    );
  if (!overlaps(x, y)) return { x, y };
  for (let step = 1; step <= 40; step++) {
    const offset = step * 16;
    const candidates: { x: number; y: number }[] = [
      { x: x + offset, y },
      { x: x - offset, y },
      { x, y: y + offset },
      { x, y: y - offset },
      { x: x + offset, y: y + offset },
      { x: x - offset, y: y - offset },
      { x: x + offset, y: y - offset },
      { x: x - offset, y: y + offset },
    ];
    for (const c of candidates) {
      if (c.x >= 0 && c.y >= 0 && !overlaps(c.x, c.y)) return c;
    }
  }
  return { x, y };
}

const PORT_RADIUS = 5;
const PORT_SPACING_Y = 22;
const PORT_START_Y = 36;
const DEVICE_HEADER_HEIGHT = 34;

function getAllPortPositions(device: SignalFlowDevice) {
  const inputs = device.ports.filter((p) => p.direction === "input");
  const outputs = device.ports.filter((p) => p.direction === "output");
  return {
    inputs: inputs.map((p, i) => ({
      port: p,
      x: device.x,
      y: device.y + DEVICE_HEADER_HEIGHT + PORT_START_Y + i * PORT_SPACING_Y,
    })),
    outputs: outputs.map((p, i) => ({
      port: p,
      x: device.x + device.width,
      y: device.y + DEVICE_HEADER_HEIGHT + PORT_START_Y + i * PORT_SPACING_Y,
    })),
  };
}

function resolveEndpoint(device: SignalFlowDevice, portId: string): RouteEndpoint | null {
  const positions = getAllPortPositions(device);
  const inputPos = positions.inputs.find((p) => p.port.id === portId);
  if (inputPos) return { point: { x: inputPos.x, y: inputPos.y }, side: -1 };
  const outputPos = positions.outputs.find((p) => p.port.id === portId);
  if (outputPos) return { point: { x: outputPos.x, y: outputPos.y }, side: 1 };
  return null;
}

interface SidebarItem {
  preset: DevicePreset;
  source: "default" | "database";
  category: string;
}

interface SidebarCategory {
  name: string;
  color: string;
  sort_order: number;
}

function groupPresetsByCategory(items: SidebarItem[]): Record<string, SidebarItem[]> {
  return items.reduce<Record<string, SidebarItem[]>>((groups, item) => {
    if (!groups[item.category]) groups[item.category] = [];
    groups[item.category].push(item);
    return groups;
  }, {});
}

const CATEGORY_ORDER: DeviceCategory[] = [
  "processor",
  "media-server",
  "led-screen",
  "converter",
  "power",
  "network",
  "other",
];

const BEND_GRID = 8;

function snapBendPoint(x: number, y: number) {
  return { x: Math.round(x / BEND_GRID) * BEND_GRID, y: Math.round(y / BEND_GRID) * BEND_GRID };
}

function distanceToSegment(p: { x: number; y: number }, a: { x: number; y: number }, b: { x: number; y: number }) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const lengthSq = dx * dx + dy * dy;
  const t = lengthSq === 0 ? 0 : Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / lengthSq));
  return Math.hypot(p.x - (a.x + t * dx), p.y - (a.y + t * dy));
}

function nearestSegmentIndex(anchors: { x: number; y: number }[], p: { x: number; y: number }) {
  let best = 0;
  let bestDistance = Infinity;
  for (let i = 0; i < anchors.length - 1; i++) {
    const d = distanceToSegment(p, anchors[i], anchors[i + 1]);
    if (d < bestDistance) {
      bestDistance = d;
      best = i;
    }
  }
  return best;
}

function offsetPoint(p: RoutePoint, towards: RoutePoint, offset: number): RoutePoint {
  const dx = towards.x - p.x;
  const dy = towards.y - p.y;
  const length = Math.hypot(dx, dy) || 1;
  return { x: p.x + (dx / length) * offset, y: p.y + (dy / length) * offset };
}

const CABLE_LABEL_OFFSET = 30;
const CABLE_LABEL_HEIGHT = 18;

function getCableLabelWidth(label: string): number {
  return Math.max(30, label.length * 6.6 + 12);
}

function cableLabelPosition(
  endpoints: { from: RouteEndpoint; to: RouteEndpoint },
  bends: RoutePoint[] | undefined
): RoutePoint {
  const anchors = [endpoints.from.point, ...(bends ?? []), endpoints.to.point];
  const lengths = anchors.slice(1).map((point, index) => Math.hypot(point.x - anchors[index].x, point.y - anchors[index].y));
  const halfway = lengths.reduce((sum, length) => sum + length, 0) / 2;
  let remaining = halfway;
  for (let index = 1; index < anchors.length; index++) {
    const start = anchors[index - 1];
    const end = anchors[index];
    const segmentLength = lengths[index - 1];
    if (remaining <= segmentLength) {
      return offsetPoint(start, end, Math.max(0, remaining - CABLE_LABEL_OFFSET / 2));
    }
    remaining -= segmentLength;
  }
  return anchors[anchors.length - 1];
}

function resolveConnectionEndpoints(conn: SignalFlowConnection, devices: SignalFlowDevice[]) {
  const fromDevice = devices.find((d) => d.id === conn.fromDeviceId);
  const toDevice = devices.find((d) => d.id === conn.toDeviceId);
  if (!fromDevice || !toDevice) return null;
  const from = resolveEndpoint(fromDevice, conn.fromPortId);
  const to = resolveEndpoint(toDevice, conn.toPortId);
  if (!from || !to) return null;
  return { from, to };
}

export function SignalFlowCanvas({ data, onChange, exportRef, projectPicker, loading }: SignalFlowCanvasProps) {
  const canvasRef = useRef<HTMLDivElement>(null);
  const [selectedDeviceId, setSelectedDeviceId] = useState<string | null>(null);
  const [draggingDevice, setDraggingDevice] = useState<string | null>(null);
  const [dragOffset, setDragOffset] = useState({ x: 0, y: 0 });
  const dragStartRef = useRef<{ x: number; y: number } | null>(null);
  const [connectingFrom, setConnectingFrom] = useState<{
    deviceId: string;
    portId: string;
    x: number;
    y: number;
  } | null>(null);
  const [mousePos, setMousePos] = useState({ x: 0, y: 0 });
  const [selectedConnectionId, setSelectedConnectionId] = useState<string | null>(null);
  const [draggingBend, setDraggingBend] = useState<{ connectionId: string; index: number } | null>(null);
  const [selectedBendIndex, setSelectedBendIndex] = useState<number | null>(null);
  const [collapsedCategories, setCollapsedCategories] = useState<Set<string>>(new Set());
  const [dbDevices, setDbDevices] = useState<SidebarItem[]>([]);
  const [dbCategories, setDbCategories] = useState<SidebarCategory[]>([]);
  const [loadingProcessors, setLoadingProcessors] = useState(true);
  const [showCustomDialog, setShowCustomDialog] = useState(false);
  const [compatError, setCompatError] = useState<string | null>(null);
  const [zoom, setZoom] = useState(1);
  const [panelClosed, setPanelClosed] = useState(false);
  const { isAdmin } = useAuth();

  const zoomIn = () => setZoom((z) => Math.min(z + 0.1, 2.5));
  const zoomOut = () => setZoom((z) => Math.max(z - 0.1, 0.3));
  const zoomReset = () => setZoom(1);

  const cableStyle = data.cableStyle ?? DEFAULT_CABLE_STYLE;
  const setCableStyle = (style: CableStyle) => {
    update((prev) => ({ ...prev, cableStyle: style }));
  };

  const cableRoutes = useMemo(() => {
    const inputs: CableRouteInput[] = [];
    for (const conn of data.connections) {
      const endpoints = resolveConnectionEndpoints(conn, data.devices);
      if (!endpoints) continue;
      inputs.push({ id: conn.id, ...endpoints, bends: conn.bends });
    }
    const obstacles = data.devices.map((d) => ({ x: d.x, y: d.y, width: d.width, height: d.height }));
    return routeCables(inputs, obstacles, cableStyle);
  }, [data.devices, data.connections, cableStyle]);

  // Load signal flow devices from database
  useEffect(() => {
    let cancelled = false;
    async function load() {
      setLoadingProcessors(true);
      try {
        const [{ data: devRows, error: devErr }, { data: categoryRows, error: categoryErr }] = await Promise.all([
          supabase
            .from("signal_flow_devices")
            .select("name, device_type, category, color, width, height, ports, is_active")
            .eq("is_active", true)
            .order("sort_order", { ascending: true }),
          supabase
            .from("signal_flow_categories")
            .select("name, color, sort_order, is_active")
            .eq("is_active", true)
            .order("sort_order", { ascending: true }),
        ]);

        if (cancelled) return;
        if (!devErr && devRows && devRows.length > 0) {
          const devItems: SidebarItem[] = (devRows as Record<string, unknown>[]).map((row) => {
            const type = row.device_type as DeviceType;
            return {
              source: "database" as const,
              category: typeof row.category === "string" && row.category.trim()
                ? row.category
                : PRESET_CATEGORY_MAP[type] ?? "other",
              preset: {
                type,
                name: row.name as string,
                color: row.color as string,
                width: Number(row.width) || 180,
                height: Number(row.height) || 120,
                ports: (row.ports as Omit<SignalFlowPort, "id">[]) ?? [],
              },
            };
          });
          setDbDevices(devItems);
        }
        if (!categoryErr && categoryRows) {
          setDbCategories(categoryRows as SidebarCategory[]);
        }
      } catch {
        // ignore — defaults still available
      } finally {
        if (!cancelled) setLoadingProcessors(false);
      }
    }
    load();
    return () => { cancelled = true; };
  }, []);

  const categoryInfo: Record<string, { label: string; color: string }> = {
    ...CATEGORY_INFO,
    ...Object.fromEntries(dbCategories.map(category => [category.name, { label: category.name, color: category.color }])),
  };

  const getCategoryColor = (category: string, fallback: string) => categoryInfo[category]?.color ?? fallback;

  // Database entries take priority over built-in presets with the same name and type.
  const databaseItems = dbDevices.map((item) => ({
    ...item,
    preset: { ...item.preset, color: getCategoryColor(item.category, item.preset.color) },
  }));
  const databaseKeys = new Set(
    databaseItems.map(({ preset }) => `${preset.type}:${preset.name.trim().toLowerCase()}`)
  );
  const builtInItems = [...DEVICE_PRESETS, ...CONVERTER_PRESETS]
    .filter((preset) => !databaseKeys.has(`${preset.type}:${preset.name.trim().toLowerCase()}`))
    .map((preset) => {
      const category = PRESET_CATEGORY_MAP[preset.type] ?? "other";
      return {
        preset: { ...preset, color: getCategoryColor(category, preset.color) },
        source: "default" as const,
        category,
      };
    });
  const sidebarItems: SidebarItem[] = [...databaseItems, ...builtInItems];
  const categoryOrder = [
    ...CATEGORY_ORDER,
    ...dbCategories
      .map(category => category.name)
      .filter(category => !CATEGORY_ORDER.includes(category as DeviceCategory)),
  ];
  const groupedItems = groupPresetsByCategory(sidebarItems);

  const update = useCallback(
    (updater: (prev: SignalFlowData) => SignalFlowData) => {
      onChange(updater(data));
    },
    [data, onChange]
  );

  // Place a device in the center of the visible canvas
  const placeDeviceInCenter = useCallback(
    (preset: DevicePreset) => {
      if (!canvasRef.current) return;
      const rect = canvasRef.current.getBoundingClientRect();
      const scrollLeft = canvasRef.current.scrollLeft;
      const scrollTop = canvasRef.current.scrollTop;
      const visibleCenterX = scrollLeft + rect.width / 2;
      const visibleCenterY = scrollTop + rect.height / 2;
      const x = visibleCenterX - preset.width / 2;
      const y = visibleCenterY - preset.height / 2;
      const spot = freeSpotDevice("new", Math.max(0, x), Math.max(0, y), preset.width, preset.height, data.devices);
      const newDevice = createDeviceFromPreset(preset, spot.x, spot.y);
      update((prev) => ({ ...prev, devices: [...prev.devices, newDevice] }));
      setSelectedDeviceId(newDevice.id);
      setSelectedConnectionId(null);
    },
    [update, data.devices]
  );

  // Handle device dragging (devices keep a clear gap; selection clears after a real move)
  useEffect(() => {
    if (!draggingDevice) return;
    const origin = dragStartRef.current;
    let moved = false;
    const handleMove = (e: globalThis.MouseEvent) => {
      if (!canvasRef.current) return;
      const rect = canvasRef.current.getBoundingClientRect();
      const device = data.devices.find((d) => d.id === draggingDevice);
      if (!device) return;
      const rawX = Math.max(0, e.clientX - rect.left - dragOffset.x);
      const rawY = Math.max(0, e.clientY - rect.top - dragOffset.y);
      const spot = freeSpotDevice(draggingDevice, rawX, rawY, device.width, device.height, data.devices);
      if (origin && (spot.x !== origin.x || spot.y !== origin.y)) moved = true;
      update((prev) => ({
        ...prev,
        devices: prev.devices.map((d) => (d.id === draggingDevice ? { ...d, x: spot.x, y: spot.y } : d)),
      }));
    };
    const handleUp = () => {
      setDraggingDevice(null);
      dragStartRef.current = null;
      if (moved) {
        setSelectedDeviceId(null);
        setSelectedConnectionId(null);
        setSelectedBendIndex(null);
      }
    };
    window.addEventListener("mousemove", handleMove);
    window.addEventListener("mouseup", handleUp);
    return () => {
      window.removeEventListener("mousemove", handleMove);
      window.removeEventListener("mouseup", handleUp);
    };
  }, [draggingDevice, dragOffset, data.devices, update]);

  // Drag a bend point to reshape the cable route
  useEffect(() => {
    if (!draggingBend) return;
    const { connectionId, index } = draggingBend;
    const handleMove = (e: globalThis.MouseEvent) => {
      if (!canvasRef.current) return;
      const rect = canvasRef.current.getBoundingClientRect();
      const point = snapBendPoint(
        (e.clientX - rect.left + canvasRef.current.scrollLeft) / zoom,
        (e.clientY - rect.top + canvasRef.current.scrollTop) / zoom
      );
      update((prev) => ({
        ...prev,
        connections: prev.connections.map((c) =>
          c.id === connectionId && c.bends
            ? { ...c, bends: c.bends.map((b, i) => (i === index ? point : b)) }
            : c
        ),
      }));
    };
    const handleUp = () => setDraggingBend(null);
    window.addEventListener("mousemove", handleMove);
    window.addEventListener("mouseup", handleUp);
    return () => {
      window.removeEventListener("mousemove", handleMove);
      window.removeEventListener("mouseup", handleUp);
    };
  }, [draggingBend, zoom, update]);

  // Track mouse for cable drawing
  useEffect(() => {
    if (!connectingFrom) return;
    const handleMove = (e: globalThis.MouseEvent) => {
      if (!canvasRef.current) return;
      const rect = canvasRef.current.getBoundingClientRect();
      setMousePos({ x: e.clientX - rect.left, y: e.clientY - rect.top });
    };
    window.addEventListener("mousemove", handleMove);
    return () => {
      window.removeEventListener("mousemove", handleMove);
    };
  }, [connectingFrom]);

  const handleCanvasMouseDown = () => {
    if (connectingFrom) return;
    setSelectedDeviceId(null);
    setSelectedConnectionId(null);
    setSelectedBendIndex(null);
  };

  const handleCanvasClick = (e: MouseEvent) => {
    if (e.target === canvasRef.current) {
      setSelectedConnectionId(null);
      setConnectingFrom(null);
    }
  };

  const handleDeviceMouseDown = (e: MouseEvent, device: SignalFlowDevice) => {
    if (connectingFrom) return;
    e.stopPropagation();
    setSelectedDeviceId(device.id);
    setSelectedConnectionId(null);
    setPanelClosed(false);
    if (!canvasRef.current) return;
    const rect = canvasRef.current.getBoundingClientRect();
    setDragOffset({
      x: e.clientX - rect.left - device.x,
      y: e.clientY - rect.top - device.y,
    });
    dragStartRef.current = { x: device.x, y: device.y };
    setDraggingDevice(device.id);
  };

  const handlePortClick = (
    e: MouseEvent,
    device: SignalFlowDevice,
    portId: string,
    portX: number,
    portY: number
  ) => {
    e.stopPropagation();
    const portKey = `${device.id}:${portId}`;
    const attached = data.connections.filter(
      (c) =>
        `${c.fromDeviceId}:${c.fromPortId}` === portKey || `${c.toDeviceId}:${c.toPortId}` === portKey
    );
    if (attached.length > 0) {
      const removedIds = new Set(attached.map((c) => c.id));
      update((prev) => ({
        ...prev,
        connections: prev.connections.filter((c) => !removedIds.has(c.id)),
      }));
      if (selectedConnectionId && removedIds.has(selectedConnectionId)) setSelectedConnectionId(null);
      return;
    }
    if (connectingFrom) {
      if (connectingFrom.deviceId === device.id && connectingFrom.portId === portId) {
        setConnectingFrom(null);
        return;
      }
      const fromDevice = data.devices.find((d) => d.id === connectingFrom.deviceId);
      const fromPort = fromDevice?.ports.find((p) => p.id === connectingFrom.portId);
      const toPort = device.ports.find((p) => p.id === portId);
      if (!fromPort || !toPort) {
        setConnectingFrom(null);
        return;
      }
      // Check port compatibility before creating connection
      const compat = checkPortCompatibility(fromPort, toPort);
      if (!compat.ok) {
        setCompatError(compat.reason);
        setConnectingFrom(null);
        return;
      }
      const cableType = fromPort.direction === "output" ? fromPort.portType : toPort.portType;
      const newConn: SignalFlowConnection = {
        id: uid(),
        fromDeviceId: connectingFrom.deviceId,
        fromPortId: connectingFrom.portId,
        toDeviceId: device.id,
        toPortId: portId,
        cableType,
        label: `${getCableName(cableType)} ${data.connections.length + 1}`,
      };
      update((prev) => ({ ...prev, connections: [...prev.connections, newConn] }));
      setConnectingFrom(null);
    } else {
      setConnectingFrom({ deviceId: device.id, portId, x: portX, y: portY });
    }
  };

  const handleConnectionMouseDown = (e: MouseEvent, conn: SignalFlowConnection) => {
    e.stopPropagation();
    setSelectedConnectionId(conn.id);
    setSelectedDeviceId(null);
    setPanelClosed(false);
  };

  const handleConnectionDoubleClick = (e: MouseEvent, conn: SignalFlowConnection) => {
    e.stopPropagation();
    setSelectedConnectionId(conn.id);
    setSelectedDeviceId(null);
    setPanelClosed(false);
    const endpoints = resolveConnectionEndpoints(conn, data.devices);
    if (!endpoints || !canvasRef.current) return;
    const rect = canvasRef.current.getBoundingClientRect();
    const point = snapBendPoint(
      (e.clientX - rect.left + canvasRef.current.scrollLeft) / zoom,
      (e.clientY - rect.top + canvasRef.current.scrollTop) / zoom
    );
    const bends = conn.bends ?? [];
    const index = nearestSegmentIndex([endpoints.from.point, ...bends, endpoints.to.point], point);
    const nextBends = [...bends.slice(0, index), point, ...bends.slice(index)];
    update((prev) => ({
      ...prev,
      connections: prev.connections.map((c) => (c.id === conn.id ? { ...c, bends: nextBends } : c)),
    }));
    setDraggingBend({ connectionId: conn.id, index });
    setSelectedBendIndex(index);
  };

  const handleBendMouseDown = (e: MouseEvent, connectionId: string, index: number) => {
    e.stopPropagation();
    setSelectedBendIndex(index);
    setDraggingBend({ connectionId, index });
  };

  const removeBend = (connectionId: string, index: number) => {
    update((prev) => ({
      ...prev,
      connections: prev.connections.map((c) =>
        c.id === connectionId && c.bends ? { ...c, bends: c.bends.filter((_, i) => i !== index) } : c
      ),
    }));
  };

  const deleteSelected = () => {
    if (selectedConnectionId && selectedBendIndex !== null) {
      removeBend(selectedConnectionId, selectedBendIndex);
      setSelectedBendIndex(null);
      return;
    }
    if (selectedDeviceId) {
      update((prev) => ({
        ...prev,
        devices: prev.devices.filter((d) => d.id !== selectedDeviceId),
        connections: prev.connections.filter(
          (c) => c.fromDeviceId !== selectedDeviceId && c.toDeviceId !== selectedDeviceId
        ),
      }));
      setSelectedDeviceId(null);
    }
    if (selectedConnectionId) {
      update((prev) => ({
        ...prev,
        connections: prev.connections.filter((c) => c.id !== selectedConnectionId),
      }));
      setSelectedConnectionId(null);
    }
  };

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setConnectingFrom(null);
        return;
      }
      if ((e.key === "Delete" || e.key === "Backspace") && (selectedDeviceId || selectedConnectionId)) {
        const target = e.target as HTMLElement;
        if (target.tagName === "INPUT" || target.tagName === "TEXTAREA") return;
        e.preventDefault();
        deleteSelected();
      }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [selectedDeviceId, selectedConnectionId, selectedBendIndex, deleteSelected]);

  const renameDevice = (deviceId: string, name: string) => {
    update((prev) => ({
      ...prev,
      devices: prev.devices.map((d) => (d.id === deviceId ? { ...d, name } : d)),
    }));
  };

  const connectedPortKeys = new Set(
    data.connections.flatMap((c) => [`${c.fromDeviceId}:${c.fromPortId}`, `${c.toDeviceId}:${c.toPortId}`])
  );

  const getCableColor = (cableTypeId: string) => {
    const ct = data.cableTypes.find((c) => c.id === cableTypeId);
    return ct?.color ?? "#64748b";
  };

  const getCableName = (cableTypeId: string) => {
    const ct = data.cableTypes.find((c) => c.id === cableTypeId);
    return ct?.name ?? "Custom";
  };

  const toggleCategory = (cat: string) => {
    setCollapsedCategories((prev) => {
      const next = new Set(prev);
      if (next.has(cat)) next.delete(cat);
      else next.add(cat);
      return next;
    });
  };

  return (
    <div className="flex h-full w-full overflow-hidden relative">
      {loading && (
        <div className="absolute top-0 bottom-0 left-60 right-64 z-30 flex items-center justify-center bg-[#0a0a0a]">
          <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
        </div>
      )}
      {/* Device palette sidebar */}
      <div className="w-60 flex-shrink-0 border-r bg-sidebar flex flex-col overflow-hidden">
        {projectPicker && <div className="p-3 border-b">{projectPicker}</div>}
        <div className="p-3 border-b">
          <h3 className="text-sm font-semibold">Devices</h3>
          <p className="text-xs text-muted-foreground mt-0.5">Click a device to add it to the canvas center.</p>
        </div>
        <div className="flex-1 overflow-y-auto p-2 space-y-1">
          {loadingProcessors && (
            <div className="flex items-center justify-center py-4 text-muted-foreground">
              <Loader2 className="h-4 w-4 animate-spin mr-2" />
              <span className="text-xs">Loading devices…</span>
            </div>
          )}
          {!loadingProcessors &&
            categoryOrder.map((cat) => {
              const items = groupedItems[cat] ?? [];
              if (items.length === 0) return null;
              const isCollapsed = collapsedCategories.has(cat);
              const info = categoryInfo[cat] ?? { label: cat, color: "#475569" };
              return (
                <div key={cat} className="space-y-0.5">
                  <button
                    onClick={() => toggleCategory(cat)}
                    className="w-full flex items-center gap-1.5 px-1.5 py-1.5 rounded-md hover:bg-muted transition-colors"
                  >
                    {isCollapsed ? (
                      <ChevronRight className="h-3.5 w-3.5 text-muted-foreground flex-shrink-0" />
                    ) : (
                      <ChevronDown className="h-3.5 w-3.5 text-muted-foreground flex-shrink-0" />
                    )}
                    <div
                      className="w-2.5 h-2.5 rounded-sm flex-shrink-0 border border-white/20"
                      style={{ backgroundColor: info.color }}
                    />
                    <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                      {info.label}
                    </span>
                    <span className="text-[10px] text-muted-foreground/60 ml-auto">{items.length}</span>
                  </button>
                  {!isCollapsed && (
                    <div className="space-y-0.5 pl-1">
                      {items.map((item, i) => (
                        <button
                          key={`${cat}-${i}`}
                          onClick={() => placeDeviceInCenter(item.preset)}
                          className="w-full flex items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-sm transition-colors hover:bg-muted text-foreground group"
                        >
                          <div
                            className="w-3 h-3 rounded-sm flex-shrink-0 border border-white/20"
                            style={{ backgroundColor: item.preset.color }}
                          />
                          <span className="truncate flex-1">{item.preset.name}</span>
                          {item.source === "database" && (
                            <Cpu className="h-3 w-3 text-muted-foreground/50 flex-shrink-0" />
                          )}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          {/* Custom device button */}
          <div className="pt-2 mt-2 border-t">
            <button
              onClick={() => setShowCustomDialog(true)}
              className="w-full flex items-center gap-2 rounded-lg px-2.5 py-2 text-left text-sm border border-dashed border-primary/30 hover:border-primary/50 hover:bg-primary/5 text-primary transition-colors"
            >
              <Plus className="h-4 w-4 flex-shrink-0" />
              <span>Add Custom Device</span>
            </button>
          </div>
        </div>
        {/* Cable legend */}
        <div className="border-t p-3 space-y-1.5">
          <h4 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Cable Types</h4>
          {data.cableTypes.map((ct) => (
            <div key={ct.id} className="flex items-center gap-2 text-xs">
              <div className="w-4 h-1 rounded-full" style={{ backgroundColor: ct.color }} />
              <span>{ct.name}</span>
            </div>
          ))}
        </div>
      </div>

      {/* Canvas area */}
      <div
        ref={canvasRef}
        className="flex-1 relative overflow-auto bg-[#0a0a0a]"
        style={{
          backgroundImage:
            "radial-gradient(circle, rgba(255,255,255,0.04) 1px, transparent 1px)",
          backgroundSize: `${24 * zoom}px ${24 * zoom}px`,
        }}
        onMouseDown={handleCanvasMouseDown}
        onClick={handleCanvasClick}
        onWheel={(e) => {
          if (e.ctrlKey || e.metaKey) {
            e.preventDefault();
            setZoom((z) => Math.max(0.3, Math.min(2.5, z - e.deltaY * 0.001)));
          }
        }}
      >
        <div
          ref={exportRef}
          className="relative"
          style={{ minWidth: 2000, minHeight: 1400, transform: `scale(${zoom})`, transformOrigin: "0 0" }}
        >
          {/* SVG layer for connections */}
          <svg className="absolute inset-0 w-full h-full pointer-events-none" style={{ overflow: "visible" }}>
            {data.connections.map((conn) => {
              const path = cableRoutes.get(conn.id);
              if (!path) return null;
              const color = getCableColor(conn.cableType);
              const isSelected = conn.id === selectedConnectionId;
              return (
                <g
                  key={conn.id}
                  className="pointer-events-auto cursor-pointer"
                  onMouseDown={(e) => handleConnectionMouseDown(e, conn)}
                  onDoubleClick={(e) => handleConnectionDoubleClick(e, conn)}
                >
                  <path d={path.d} fill="none" stroke="transparent" strokeWidth={16} />
                  <path
                    d={path.d}
                    fill="none"
                    stroke={color}
                    strokeWidth={isSelected ? 3 : 2}
                    strokeDasharray={conn.lineStyle === "dashed" ? "10 6" : undefined}
                    opacity={isSelected ? 1 : 0.8}
                  />
                  {isSelected &&
                    (conn.bends ?? []).map((bend, index) => (
                      <circle
                        key={index}
                        cx={bend.x}
                        cy={bend.y}
                        r={5}
                        fill={selectedBendIndex === index ? color : "white"}
                        stroke={color}
                        strokeWidth={2}
                        className="pointer-events-auto cursor-move"
                        onMouseDown={(e) => handleBendMouseDown(e, conn.id, index)}
                      />
                    ))}
                </g>
              );
            })}
            {connectingFrom && (
              <path
                d={buildCablePath(connectingFrom, mousePos, cableStyle).d}
                fill="none"
                stroke="#94a3b8"
                strokeWidth={2}
                strokeDasharray="6 4"
                opacity={0.7}
              />
            )}
          </svg>

          {/* Device blocks */}
          {data.devices.map((device) => {
            const positions = getAllPortPositions(device);
            const isSelected = device.id === selectedDeviceId;
            return (
              <div
                key={device.id}
                data-export-device
                className={cn(
                  "absolute rounded-lg shadow-lg border-2 transition-shadow select-none",
                  isSelected ? "border-primary shadow-primary/20 ring-2 ring-primary/30" : "border-white/10"
                )}
                style={{
                  left: device.x,
                  top: device.y,
                  width: device.width,
                  height: device.height,
                  backgroundColor: device.color,
                  cursor: draggingDevice === device.id ? "grabbing" : "grab",
                }}
                onMouseDown={(e) => handleDeviceMouseDown(e, device)}
              >
                <div className="flex min-w-0 items-center gap-2 px-2.5 py-2 border-b border-white/10 rounded-t-lg" style={{ backgroundColor: "rgba(0,0,0,0.2)" }}>
                  {isSelected ? (
                    <input
                      className="min-w-0 flex-1 bg-transparent text-white text-xs font-semibold outline-none border-b border-white/30"
                      value={device.name}
                      onChange={(e) => renameDevice(device.id, e.target.value)}
                      autoFocus
                      onClick={(e) => e.stopPropagation()}
                    />
                  ) : (
                    <span className="min-w-0 flex-1 text-white text-xs font-semibold truncate" title={device.name}>{device.name}</span>
                  )}
                  <span className="max-w-[52px] truncate text-[9px] text-white/50 uppercase tracking-wider flex-shrink-0" title={device.type}>{device.type}</span>
                </div>

                <div className="relative" style={{ height: device.height - 34 }}>
                  {positions.inputs.map((p) => {
                    const absY = p.y - device.y;
                    return (
                      <div data-export-port key={p.port.id} className="absolute flex items-center" style={{ left: -PORT_RADIUS, top: absY - DEVICE_HEADER_HEIGHT - PORT_RADIUS }}>
                        <button
                          className={cn("rounded-full border-2 border-white/60 hover:border-white hover:scale-125 transition-transform", connectedPortKeys.has(`${device.id}:${p.port.id}`) && "ring-2 ring-white ring-offset-1 ring-offset-[#0a0a0a]")}
                          style={{
                            width: PORT_RADIUS * 2,
                            height: PORT_RADIUS * 2,
                            backgroundColor: getCableColor(p.port.portType),
                          }}
                          onMouseDown={(e) => e.stopPropagation()}
                          onClick={(e) => handlePortClick(e, device, p.port.id, p.x, p.y)}
                          title={p.port.label}
                        />
                        <span
                          data-export-label="port"
                          className="ml-1.5 block w-[68px] truncate text-[10px] leading-4 text-white/80"
                          title={p.port.label}
                        >
                          {p.port.label}
                        </span>
                      </div>
                    );
                  })}
                  {positions.outputs.map((p) => {
                    const absY = p.y - device.y;
                    return (
                      <div data-export-port key={p.port.id} className="absolute flex items-center justify-end" style={{ right: -PORT_RADIUS, top: absY - DEVICE_HEADER_HEIGHT - PORT_RADIUS }}>
                        <span
                          data-export-label="port"
                          className="mr-1.5 block w-[68px] truncate text-right text-[10px] leading-4 text-white/80"
                          title={p.port.label}
                        >
                          {p.port.label}
                        </span>
                        <button
                          className={cn("rounded-full border-2 border-white/60 hover:border-white hover:scale-125 transition-transform", connectedPortKeys.has(`${device.id}:${p.port.id}`) && "ring-2 ring-white ring-offset-1 ring-offset-[#0a0a0a]")}
                          style={{
                            width: PORT_RADIUS * 2,
                            height: PORT_RADIUS * 2,
                            backgroundColor: getCableColor(p.port.portType),
                          }}
                          onMouseDown={(e) => e.stopPropagation()}
                          onClick={(e) => handlePortClick(e, device, p.port.id, p.x, p.y)}
                          title={p.port.label}
                        />
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}

          <svg
            className="pointer-events-none absolute inset-0 z-20 h-full w-full"
            style={{ overflow: "visible" }}
          >
            {data.connections.map((conn, index) => {
              const endpoints = resolveConnectionEndpoints(conn, data.devices);
              const label = conn.label || `${getCableName(conn.cableType)} ${index + 1}`;
              const labelPosition = endpoints ? cableLabelPosition(endpoints, conn.bends) : null;
              if (!labelPosition) return null;
              const labelWidth = getCableLabelWidth(label);
              const labelProps = {
                fill: getCableColor(conn.cableType),
                fontSize: "11",
                fontWeight: "600",
                textAnchor: "middle" as const,
                dominantBaseline: "middle" as const,
                className: "select-none",
                stroke: "#0a0a0a",
                strokeWidth: 2.5,
                paintOrder: "stroke" as const,
              };
              return (
                <g key={`label-${conn.id}`} data-cable-label>
                  <rect
                    data-cable-label-bg
                    x={labelPosition.x - labelWidth / 2}
                    y={labelPosition.y - CABLE_LABEL_HEIGHT / 2}
                    width={labelWidth}
                    height={CABLE_LABEL_HEIGHT}
                    rx={CABLE_LABEL_HEIGHT / 2}
                    fill="#0a0a0a"
                    stroke={getCableColor(conn.cableType)}
                    strokeWidth="1"
                  />
                  <text data-cable-label x={labelPosition.x} y={labelPosition.y} {...labelProps}>
                    {label}
                  </text>
                </g>
              );
            })}
          </svg>

          {/* Empty state */}
          {data.devices.length === 0 && (
            <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
              <div className="text-center space-y-2">
                <p className="text-muted-foreground text-sm">
                  Select a device from the left panel to start building your signal flow.
                </p>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Cable style */}
      <div className="absolute bottom-4 right-16 z-30 flex items-center gap-1 bg-sidebar border rounded-lg shadow-lg p-1">
        {CABLE_STYLE_OPTIONS.map((option) => (
          <button
            key={option.value}
            onClick={() => setCableStyle(option.value)}
            className={cn(
              "h-8 px-3 rounded text-xs font-medium transition-colors",
              cableStyle === option.value
                ? "bg-primary text-primary-foreground"
                : "text-foreground hover:bg-muted"
            )}
            title={option.description}
          >
            {option.label}
          </button>
        ))}
      </div>

      {/* Overview map (ported from A/V Designer) */}
      <OverviewMap
        devices={data.devices}
        connections={data.connections}
        cableRoutes={cableRoutes}
        getColor={getCableColor}
        zoom={zoom}
        canvasRef={canvasRef}
      />

      {/* Zoom controls */}
      <div className="absolute bottom-4 right-4 z-30 flex flex-col gap-1 bg-sidebar border rounded-lg shadow-lg p-1">
        <button
          className="w-8 h-8 flex items-center justify-center rounded hover:bg-muted transition-colors"
          onClick={zoomIn}
          title="Zoom in"
        >
          <ZoomIn className="w-4 h-4" />
        </button>
        <button
          className="w-8 h-8 flex items-center justify-center rounded hover:bg-muted transition-colors text-xs font-medium"
          onClick={zoomReset}
          title="Reset zoom"
        >
          {Math.round(zoom * 100)}%
        </button>
        <button
          className="w-8 h-8 flex items-center justify-center rounded hover:bg-muted transition-colors"
          onClick={zoomOut}
          title="Zoom out"
        >
          <ZoomOut className="w-4 h-4" />
        </button>
      </div>
      {((selectedDeviceId || selectedConnectionId) && !panelClosed) && (
        <div className="w-56 flex-shrink-0 border-l bg-sidebar flex flex-col overflow-hidden">
          {selectedDeviceId && (() => {
            const device = data.devices.find((d) => d.id === selectedDeviceId);
            if (!device) return null;
            return (
              <div className="p-4 space-y-4">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <h3 className="text-sm font-semibold">Device Properties</h3>
                    <p className="text-xs text-muted-foreground mt-0.5">Rename the device, then save.</p>
                  </div>
                  <button
                    className="text-muted-foreground hover:text-foreground flex-shrink-0 -mr-1 -mt-1 p-1"
                    onClick={() => {
                      setPanelClosed(true);
                      setSelectedDeviceId(null);
                      setSelectedConnectionId(null);
                    }}
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
                <div className="space-y-2">
                  <label className="text-xs font-medium text-muted-foreground">Name</label>
                  <input
                    className="w-full rounded-md border bg-background px-2.5 py-1.5 text-sm outline-none focus:border-primary"
                    value={device.name}
                    onChange={(e) => renameDevice(device.id, e.target.value)}
                  />
                </div>
                {isAdmin && (
                  <div className="space-y-2">
                    <label className="text-xs font-medium text-muted-foreground">Color</label>
                    <div className="flex gap-2 items-center">
                      <input
                        type="color"
                        className="h-8 w-12 rounded border cursor-pointer"
                        value={device.color}
                        onChange={(e) =>
                          update((prev) => ({
                            ...prev,
                            devices: prev.devices.map((d) =>
                              d.id === device.id ? { ...d, color: e.target.value } : d
                            ),
                          }))
                        }
                      />
                      <span className="text-xs text-muted-foreground font-mono">{device.color}</span>
                    </div>
                  </div>
                )}
                <div className="space-y-2">
                  <label className="text-xs font-medium text-muted-foreground">Ports ({device.ports.length})</label>
                  <div className="space-y-1 max-h-48 overflow-y-auto">
                    {device.ports.map((port) => (
                      <div key={port.id} className="rounded border bg-background px-2.5 py-2 space-y-2">
                        <div className="flex items-center gap-2">
                          <div className="w-2 h-2 rounded-full flex-shrink-0" style={{ backgroundColor: getCableColor(port.portType) }} />
                          {isAdmin ? (
                            <input
                              className="w-full min-w-0 bg-transparent text-xs outline-none border-b border-border focus:border-primary px-1 py-1"
                              value={port.label}
                              onClick={(e) => e.stopPropagation()}
                              onChange={(e) =>
                                update((prev) => ({
                                  ...prev,
                                  devices: prev.devices.map((d) =>
                                    d.id === device.id
                                      ? { ...d, ports: d.ports.map((p) => p.id === port.id ? { ...p, label: e.target.value } : p) }
                                      : d
                                  ),
                                }))
                              }
                            />
                          ) : (
                            <span className="min-w-0 flex-1 truncate text-xs">{port.label}</span>
                          )}
                          <span className="text-[9px] text-muted-foreground uppercase flex-shrink-0">{port.direction}</span>
                        </div>
                        {isAdmin && (
                          <div className="flex items-center gap-2 pl-4">
                            <select
                              className="min-w-0 flex-1 rounded border bg-background px-2 py-1 text-xs outline-none"
                              value={port.portType}
                              onClick={(e) => e.stopPropagation()}
                              onChange={(e) =>
                                update((prev) => ({
                                  ...prev,
                                  devices: prev.devices.map((d) =>
                                    d.id === device.id
                                      ? { ...d, ports: d.ports.map((p) => p.id === port.id ? { ...p, portType: e.target.value } : p) }
                                      : d
                                  ),
                                }))
                              }
                            >
                              {data.cableTypes.map((ct) => (
                                <option key={ct.id} value={ct.id}>{CABLE_TYPE_NAMES[ct.id] ?? ct.name}</option>
                              ))}
                            </select>
                            <button
                              className="text-muted-foreground hover:text-destructive flex-shrink-0"
                              onClick={() =>
                                update((prev) => ({
                                  ...prev,
                                  devices: prev.devices.map((d) =>
                                    d.id === device.id
                                      ? { ...d, ports: d.ports.filter((p) => p.id !== port.id) }
                                      : d
                                  ),
                                  connections: prev.connections.filter(
                                    (c) => c.fromPortId !== port.id && c.toPortId !== port.id
                                  ),
                                }))
                              }
                            >
                              ×
                            </button>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                  {isAdmin && (
                    <button
                      className="w-full text-xs text-primary hover:underline mt-1"
                      onClick={() =>
                        update((prev) => ({
                          ...prev,
                          devices: prev.devices.map((d) =>
                            d.id === device.id
                              ? {
                                  ...d,
                                  height: d.height + PORT_SPACING_Y,
                                  ports: [
                                    ...d.ports,
                                    { id: uid(), label: "NEW PORT", direction: "output" as PortDirection, portType: "custom" },
                                  ],
                                }
                              : d
                          ),
                        }))
                      }
                    >
                      + Add Port
                    </button>
                  )}
                  {!isAdmin && (
                    <p className="text-[10px] text-muted-foreground/60">Port labels can be edited by admins only.</p>
                  )}
                </div>
                {isAdmin && (
                  <button
                    className="w-full text-xs text-destructive hover:bg-destructive/10 rounded-md py-2 border border-destructive/20"
                    onClick={deleteSelected}
                  >
                    Delete Device
                  </button>
                )}
              </div>
            );
          })()}
          {selectedConnectionId && (() => {
            const conn = data.connections.find((c) => c.id === selectedConnectionId);
            if (!conn) return null;
            return (
              <div className="p-4 space-y-4">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <h3 className="text-sm font-semibold">Cable Properties</h3>
                    <p className="text-xs text-muted-foreground mt-0.5">Edit the cable type and label.</p>
                  </div>
                  <button
                    className="text-muted-foreground hover:text-foreground flex-shrink-0 -mr-1 -mt-1 p-1"
                    onClick={() => {
                      setPanelClosed(true);
                      setSelectedDeviceId(null);
                      setSelectedConnectionId(null);
                    }}
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
                <div className="space-y-2">
                  <label className="text-xs font-medium text-muted-foreground">Cable Type</label>
                  <select
                    className="w-full rounded-md border bg-background px-2.5 py-1.5 text-sm outline-none focus:border-primary"
                    value={conn.cableType}
                    onChange={(e) =>
                      update((prev) => ({
                        ...prev,
                        connections: prev.connections.map((c) =>
                          c.id === conn.id ? { ...c, cableType: e.target.value } : c
                        ),
                      }))
                    }
                  >
                    {data.cableTypes.map((ct) => (
                      <option key={ct.id} value={ct.id}>
                        {ct.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="space-y-2">
                  <label className="text-xs font-medium text-muted-foreground">Label</label>
                  <input
                    className="w-full rounded-md border bg-background px-2.5 py-1.5 text-sm outline-none focus:border-primary"
                    placeholder="e.g. 50m HDMI"
                    value={conn.label}
                    onChange={(e) =>
                      update((prev) => ({
                        ...prev,
                        connections: prev.connections.map((c) =>
                          c.id === conn.id ? { ...c, label: e.target.value } : c
                        ),
                      }))
                    }
                  />
                </div>
                <div className="space-y-2">
                  <label className="text-xs font-medium text-muted-foreground">Line Style</label>
                  <div className="flex gap-1">
                    {CABLE_LINE_STYLE_OPTIONS.map((option) => {
                      const active = (conn.lineStyle ?? DEFAULT_CABLE_LINE_STYLE) === option.value;
                      return (
                        <button
                          key={option.value}
                          className={cn(
                            "flex-1 h-8 rounded text-xs font-medium transition-colors",
                            active ? "bg-primary text-primary-foreground" : "text-foreground hover:bg-muted border"
                          )}
                          onClick={() =>
                            update((prev) => ({
                              ...prev,
                              connections: prev.connections.map((c) =>
                                c.id === conn.id ? { ...c, lineStyle: option.value } : c
                              ),
                            }))
                          }
                        >
                          {option.label}
                        </button>
                      );
                    })}
                  </div>
                </div>
                <div className="space-y-2">
                  <p className="text-xs text-muted-foreground">
                    Double-click a cable to add a bend point. Drag a point to move it. Click a point to select it, then delete it below or with the Delete key.
                  </p>
                  {conn.bends && selectedBendIndex !== null && selectedBendIndex < conn.bends.length && (
                    <button
                      className="w-full text-xs text-red-500 hover:underline"
                      onClick={() => {
                        removeBend(conn.id, selectedBendIndex);
                        setSelectedBendIndex(null);
                      }}
                    >
                      Delete selected bend point
                    </button>
                  )}
                  {conn.bends && conn.bends.length > 0 && (
                    <button
                      className="w-full text-xs text-primary hover:underline"
                      onClick={() =>
                        update((prev) => ({
                          ...prev,
                          connections: prev.connections.map((c) =>
                            c.id === conn.id ? { ...c, bends: undefined } : c
                          ),
                        }))
                      }
                    >
                      Reset route to automatic
                    </button>
                  )}
                </div>
                <div className="text-xs text-muted-foreground space-y-1 border rounded-md p-2 bg-muted/30">
                  <p><span className="text-muted-foreground/60">Cable:</span> {getCableName(conn.cableType)}</p>
                  <p><span className="text-muted-foreground/60">Color:</span> <span className="inline-block w-3 h-3 rounded-full align-middle ml-1" style={{ backgroundColor: getCableColor(conn.cableType) }} /></p>
                </div>
                <button
                  className="w-full text-xs text-destructive hover:bg-destructive/10 rounded-md py-2 border border-destructive/20"
                  onClick={deleteSelected}
                >
                  Delete Cable
                </button>
              </div>
            );
          })()}
        </div>
      )}

      {/* Compatibility error toast */}
      {compatError && (
        <div
          className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 max-w-md"
          onClick={() => setCompatError(null)}
        >
          <div className="bg-destructive text-destructive-foreground rounded-lg shadow-xl px-4 py-3 text-sm flex items-center gap-3 cursor-pointer animate-in fade-in slide-in-from-bottom-2">
            <AlertTriangle className="h-5 w-5 flex-shrink-0" />
            <span>{compatError}</span>
          </div>
        </div>
      )}

      {/* Custom Device Dialog */}
      {showCustomDialog && (
        <CustomDeviceDialog
          cableTypes={data.cableTypes}
          onCancel={() => setShowCustomDialog(false)}
          onCreate={(preset) => {
            setShowCustomDialog(false);
            placeDeviceInCenter(preset);
          }}
        />
      )}
    </div>
  );
}

// ─── Overview Map (ported from A/V Designer) ────────────────────────────────

function OverviewMap({
  devices,
  connections,
  cableRoutes,
  getColor,
  zoom,
  canvasRef,
}: {
  devices: SignalFlowDevice[];
  connections: SignalFlowConnection[];
  cableRoutes: Map<string, RoutedCable>;
  getColor: (id: string) => string;
  zoom: number;
  canvasRef: React.RefObject<HTMLDivElement | null>;
}) {
  const MAP_W = 132;
  const MAP_H = 96;

  if (devices.length === 0 || !canvasRef.current) return null;
  const rect = canvasRef.current.getBoundingClientRect();
  const view = {
    x: canvasRef.current.scrollLeft,
    y: canvasRef.current.scrollTop,
    w: rect.width,
    h: rect.height,
  };

  const x0 = Math.min(...devices.map((d) => d.x));
  const y0 = Math.min(...devices.map((d) => d.y));
  const x1 = Math.max(...devices.map((d) => d.x + d.width));
  const y1 = Math.max(...devices.map((d) => d.y + d.height));
  const fullyVisible =
    view.x <= x0 && view.y <= y0 && view.x + view.w >= x1 && view.y + view.h >= y1;
  if (fullyVisible) return null;

  const pad = 40;
  const l = Math.min(x0, view.x) - pad;
  const t = Math.min(y0, view.y) - pad;
  const w = Math.max(x1, view.x + view.w) + pad - l;
  const h = Math.max(y1, view.y + view.h) + pad - t;

  const steer = (e: React.PointerEvent<SVGSVGElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const m = e.currentTarget.getBoundingClientRect();
    const k = Math.min(m.width / w, m.height / h);
    const cx = l + w / 2 + (e.clientX - m.left - m.width / 2) / k;
    const cy = t + h / 2 + (e.clientY - m.top - m.height / 2) / k;
    canvas.scrollTo({
      left: cx - rect.width / 2,
      top: cy - rect.height / 2,
      behavior: "smooth",
    });
  };

  return (
    <svg
      aria-label="Overview map"
      className="absolute right-2 bottom-16 border rounded-md cursor-pointer bg-sidebar z-20"
      style={{ width: MAP_W, height: MAP_H, touchAction: "none" }}
      viewBox={`${l} ${t} ${w} ${h}`}
      preserveAspectRatio="xMidYMid meet"
      onPointerDown={steer}
    >
      {connections.map((conn) => {
        const route = cableRoutes.get(conn.id);
        if (!route?.points) return null;
        return (
          <polyline
            key={conn.id}
            points={route.points.map((p) => `${p.x},${p.y}`).join(" ")}
            fill="none"
            stroke={getColor(conn.cableType)}
            strokeWidth={1}
            vectorEffect="non-scaling-stroke"
          />
        );
      })}
      {devices.map((d) => (
        <rect key={d.id} x={d.x} y={d.y} width={d.width} height={d.height} fill="#777" />
      ))}
      <rect
        x={view.x}
        y={view.y}
        width={view.w}
        height={view.h}
        fill="rgba(255,255,255,0.13)"
        stroke="#fff"
        strokeWidth={1.5}
        vectorEffect="non-scaling-stroke"
      />
    </svg>
  );
}

// ─── Custom Device Dialog ───────────────────────────────────────────────────

interface CustomPortRow {
  label: string;
  direction: PortDirection;
  portType: string;
}

function CustomDeviceDialog({
  cableTypes,
  onCancel,
  onCreate,
}: {
  cableTypes: { id: string; name: string; color: string }[];
  onCancel: () => void;
  onCreate: (preset: DevicePreset) => void;
}) {
  const [name, setName] = useState("");
  const [ports, setPorts] = useState<CustomPortRow[]>([
    { label: "IN", direction: "input", portType: "custom" },
    { label: "OUT", direction: "output", portType: "custom" },
  ]);

  const addPort = () => {
    setPorts((prev) => [...prev, { label: `PORT ${prev.length + 1}`, direction: "output", portType: "custom" }]);
  };

  const removePort = (index: number) => {
    setPorts((prev) => prev.filter((_, i) => i !== index));
  };

  const updatePort = (index: number, field: keyof CustomPortRow, value: string) => {
    setPorts((prev) =>
      prev.map((p, i) => (i === index ? { ...p, [field]: value } : p))
    );
  };

  const handleCreate = () => {
    const presetPorts: Omit<SignalFlowPort, "id">[] = ports.map((p) => ({
      label: p.label || "PORT",
      direction: p.direction,
      portType: p.portType,
    }));
    const preset = customDevicePreset(name.trim(), presetPorts);
    onCreate(preset);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50" onClick={onCancel}>
      <div
        className="bg-background rounded-lg border shadow-xl w-full max-w-md max-h-[85vh] overflow-hidden flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-4 py-3 border-b">
          <h3 className="text-sm font-semibold">Add Custom Device</h3>
          <p className="text-xs text-muted-foreground mt-0.5">Define a device with custom inputs and outputs.</p>
        </div>
        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          <div className="space-y-1.5">
            <label className="text-xs font-medium text-muted-foreground">Device Name</label>
            <input
              className="w-full rounded-md border bg-background px-2.5 py-1.5 text-sm outline-none focus:border-primary"
              placeholder="e.g. Millumin"
              value={name}
              onChange={(e) => setName(e.target.value)}
              autoFocus
            />
          </div>
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label className="text-xs font-medium text-muted-foreground">Ports</label>
              <button
                className="text-xs text-primary hover:underline"
                onClick={addPort}
              >
                + Add Port
              </button>
            </div>
            <div className="space-y-1.5">
              {ports.map((port, i) => (
                <div key={i} className="flex items-center gap-1.5">
                  <input
                    className="flex-1 min-w-0 rounded-md border bg-background px-2 py-1 text-xs outline-none focus:border-primary"
                    placeholder="Port label"
                    value={port.label}
                    onChange={(e) => updatePort(i, "label", e.target.value)}
                  />
                  <select
                    className="rounded-md border bg-background px-1.5 py-1 text-xs outline-none"
                    value={port.direction}
                    onChange={(e) => updatePort(i, "direction", e.target.value)}
                  >
                    <option value="input">IN</option>
                    <option value="output">OUT</option>
                  </select>
                  <select
                    className="rounded-md border bg-background px-1.5 py-1 text-xs outline-none"
                    value={port.portType}
                    onChange={(e) => updatePort(i, "portType", e.target.value)}
                  >
                    {cableTypes.map((ct) => (
                      <option key={ct.id} value={ct.id}>
                        {ct.name}
                      </option>
                    ))}
                  </select>
                  <button
                    className="text-muted-foreground hover:text-destructive px-1"
                    onClick={() => removePort(i)}
                  >
                    ×
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
        <div className="flex justify-end gap-2 px-4 py-3 border-t">
          <button
            className="px-3 py-1.5 text-sm rounded-md hover:bg-muted transition-colors"
            onClick={onCancel}
          >
            Cancel
          </button>
          <button
            className="px-3 py-1.5 text-sm rounded-md bg-primary text-primary-foreground hover:bg-primary/90 transition-colors"
            onClick={handleCreate}
            disabled={!name.trim()}
          >
            Add to Canvas
          </button>
        </div>
      </div>
    </div>
  );
}
