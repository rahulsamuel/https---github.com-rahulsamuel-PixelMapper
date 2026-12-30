export type DeviceType =
  | "processor"
  | "led-screen"
  | "media-server"
  | "power-supply"
  | "network-switch"
  | "matrix"
  | "distribution"
  | "converter"
  | "custom";

export type DeviceCategory =
  | "processor"
  | "media-server"
  | "led-screen"
  | "power"
  | "network"
  | "converter"
  | "other";

export const CATEGORY_INFO: Record<DeviceCategory, { label: string; color: string }> = {
  processor: { label: "LED Processors", color: "#1e3a5f" },
  "media-server": { label: "Media Servers", color: "#7c2d12" },
  "led-screen": { label: "LED Screens", color: "#0d9488" },
  power: { label: "Power", color: "#b45309" },
  network: { label: "Network", color: "#1e40af" },
  converter: { label: "Converters", color: "#6d28d9" },
  other: { label: "Other", color: "#475569" },
};

export const PRESET_CATEGORY_MAP: Record<DeviceType, DeviceCategory> = {
  processor: "processor",
  "media-server": "media-server",
  "led-screen": "led-screen",
  "power-supply": "power",
  "network-switch": "network",
  matrix: "other",
  distribution: "other",
  converter: "converter",
  custom: "other",
};

export type PortDirection = "input" | "output";

export interface SignalFlowPort {
  id: string;
  label: string;
  direction: PortDirection;
  portType: string; // cable type id
}

export interface SignalFlowDevice {
  id: string;
  type: DeviceType;
  name: string;
  x: number;
  y: number;
  width: number;
  height: number;
  color: string;
  ports: SignalFlowPort[];
}

export interface SignalFlowConnection {
  id: string;
  fromDeviceId: string;
  fromPortId: string;
  toDeviceId: string;
  toPortId: string;
  cableType: string;
  label: string;
  bends?: { x: number; y: number }[];
  lineStyle?: CableLineStyle;
}

export type CableLineStyle = "solid" | "dashed";

export const DEFAULT_CABLE_LINE_STYLE: CableLineStyle = "solid";

export const CABLE_LINE_STYLE_OPTIONS: { value: CableLineStyle; label: string }[] = [
  { value: "solid", label: "Continuous" },
  { value: "dashed", label: "Dashed" },
];

export interface CableType {
  id: string;
  name: string;
  color: string;
}

export type CableStyle = "curved" | "rounded-elbow";

export const DEFAULT_CABLE_STYLE: CableStyle = "rounded-elbow";

export interface SignalFlowData {
  devices: SignalFlowDevice[];
  connections: SignalFlowConnection[];
  cableTypes: CableType[];
  cableStyle?: CableStyle;
}

export const DEFAULT_CABLE_TYPES: CableType[] = [
  { id: "hdmi", name: "HDMI", color: "#ef4444" },
  { id: "sdi", name: "SDI", color: "#3b82f6" },
  { id: "rj45", name: "RJ45 / Ethernet", color: "#10b981" },
  { id: "dvi", name: "DVI", color: "#f59e0b" },
  { id: "fiber", name: "Fiber", color: "#06b6d4" },
  { id: "power", name: "Power", color: "#f97316" },
  { id: "custom", name: "Custom", color: "#64748b" },
];

export interface DevicePreset {
  type: DeviceType;
  name: string;
  color: string;
  width: number;
  height: number;
  ports: Omit<SignalFlowPort, "id">[];
}

export const DEVICE_PRESETS: DevicePreset[] = [
  {
    type: "processor",
    name: "LED Processor",
    color: "#1e3a5f",
    width: 200,
    height: 160,
    ports: [
      { label: "HDMI IN 1", direction: "input", portType: "hdmi" },
      { label: "HDMI IN 2", direction: "input", portType: "hdmi" },
      { label: "SDI IN", direction: "input", portType: "sdi" },
      { label: "OUT 1", direction: "output", portType: "rj45" },
      { label: "OUT 2", direction: "output", portType: "rj45" },
      { label: "OUT 3", direction: "output", portType: "rj45" },
      { label: "OUT 4", direction: "output", portType: "rj45" },
    ],
  },
  {
    type: "led-screen",
    name: "LED Screen",
    color: "#0d9488",
    width: 180,
    height: 120,
    ports: [
      { label: "DATA IN", direction: "input", portType: "rj45" },
      { label: "DATA OUT", direction: "output", portType: "rj45" },
      { label: "POWER IN", direction: "input", portType: "power" },
    ],
  },
  {
    type: "media-server",
    name: "Media Server",
    color: "#7c2d12",
    width: 180,
    height: 130,
    ports: [
      { label: "OUT 1", direction: "output", portType: "hdmi" },
      { label: "OUT 2", direction: "output", portType: "sdi" },
    ],
  },
  {
    type: "power-supply",
    name: "Power Supply",
    color: "#b45309",
    width: 160,
    height: 140,
    ports: [
      { label: "CH 1", direction: "output", portType: "power" },
      { label: "CH 2", direction: "output", portType: "power" },
      { label: "CH 3", direction: "output", portType: "power" },
      { label: "CH 4", direction: "output", portType: "power" },
    ],
  },
  {
    type: "network-switch",
    name: "Network Switch",
    color: "#1e40af",
    width: 200,
    height: 150,
    ports: [
      { label: "PORT 1", direction: "input", portType: "rj45" },
      { label: "PORT 2", direction: "input", portType: "rj45" },
      { label: "PORT 3", direction: "output", portType: "rj45" },
      { label: "PORT 4", direction: "output", portType: "rj45" },
      { label: "PORT 5", direction: "output", portType: "rj45" },
      { label: "PORT 6", direction: "output", portType: "rj45" },
    ],
  },
  {
    type: "matrix",
    name: "Matrix Router",
    color: "#581c87",
    width: 200,
    height: 180,
    ports: [
      { label: "IN 1", direction: "input", portType: "hdmi" },
      { label: "IN 2", direction: "input", portType: "hdmi" },
      { label: "IN 3", direction: "input", portType: "sdi" },
      { label: "IN 4", direction: "input", portType: "sdi" },
      { label: "OUT 1", direction: "output", portType: "hdmi" },
      { label: "OUT 2", direction: "output", portType: "hdmi" },
      { label: "OUT 3", direction: "output", portType: "sdi" },
      { label: "OUT 4", direction: "output", portType: "sdi" },
    ],
  },
  {
    type: "distribution",
    name: "Distribution Box",
    color: "#0f766e",
    width: 160,
    height: 120,
    ports: [
      { label: "IN", direction: "input", portType: "rj45" },
      { label: "OUT 1", direction: "output", portType: "rj45" },
      { label: "OUT 2", direction: "output", portType: "rj45" },
      { label: "OUT 3", direction: "output", portType: "rj45" },
      { label: "OUT 4", direction: "output", portType: "rj45" },
    ],
  },
  {
    type: "custom",
    name: "Custom Device",
    color: "#475569",
    width: 160,
    height: 100,
    ports: [
      { label: "IN", direction: "input", portType: "custom" },
      { label: "OUT", direction: "output", portType: "custom" },
    ],
  },
];

export function processorToDevicePreset(
  manufacturer: string,
  modelName: string,
  outputPortCount: number,
  inputTypes?: string | null
): DevicePreset {
  const inputs: Omit<SignalFlowPort, "id">[] = [];
  if (inputTypes) {
    const types = inputTypes.split(",").map((t) => t.trim()).filter(Boolean);
    for (const t of types) {
      const lower = t.toLowerCase();
      const portType = lower.includes("hdmi") ? "hdmi" : lower.includes("sdi") ? "sdi" : lower.includes("dvi") ? "dvi" : lower.includes("fiber") ? "fiber" : "custom";
      inputs.push({ label: t.toUpperCase(), direction: "input", portType });
    }
  }
  if (inputs.length === 0) {
    inputs.push({ label: "HDMI IN", direction: "input", portType: "hdmi" });
    inputs.push({ label: "SDI IN", direction: "input", portType: "sdi" });
  }

  const outputCount = Math.max(1, outputPortCount);
  const outputs: Omit<SignalFlowPort, "id">[] = [];
  for (let i = 1; i <= outputCount; i++) {
    outputs.push({ label: `OUT ${i}`, direction: "output", portType: "rj45" });
  }

  const portCount = inputs.length + outputs.length;
  const height = Math.max(120, 34 + 36 + portCount * 22);

  return {
    type: "processor",
    name: `${manufacturer} ${modelName}`.trim(),
    color: "#1e3a5f",
    width: 200,
    height,
    ports: [...inputs, ...outputs],
  };
}

export function customDevicePreset(
  name: string,
  ports: Omit<SignalFlowPort, "id">[]
): DevicePreset {
  const height = Math.max(100, 34 + 36 + ports.length * 22);
  return {
    type: "custom",
    name: name || "Custom Device",
    color: "#475569",
    width: 180,
    height,
    ports: ports.length > 0 ? ports : [
      { label: "IN", direction: "input", portType: "custom" },
      { label: "OUT", direction: "output", portType: "custom" },
    ],
  };
}

// ─── Converter presets ────────────────────────────────────────────────────

export const CONVERTER_PRESETS: DevicePreset[] = [
  {
    type: "converter",
    name: "HDMI to SDI Converter",
    color: "#6d28d9",
    width: 160,
    height: 100,
    ports: [
      { label: "HDMI IN", direction: "input", portType: "hdmi" },
      { label: "SDI OUT", direction: "output", portType: "sdi" },
    ],
  },
  {
    type: "converter",
    name: "SDI to HDMI Converter",
    color: "#6d28d9",
    width: 160,
    height: 100,
    ports: [
      { label: "SDI IN", direction: "input", portType: "sdi" },
      { label: "HDMI OUT", direction: "output", portType: "hdmi" },
    ],
  },
  {
    type: "converter",
    name: "DVI to HDMI Converter",
    color: "#6d28d9",
    width: 160,
    height: 100,
    ports: [
      { label: "DVI IN", direction: "input", portType: "dvi" },
      { label: "HDMI OUT", direction: "output", portType: "hdmi" },
    ],
  },
  {
    type: "converter",
    name: "HDMI to DVI Converter",
    color: "#6d28d9",
    width: 160,
    height: 100,
    ports: [
      { label: "HDMI IN", direction: "input", portType: "hdmi" },
      { label: "DVI OUT", direction: "output", portType: "dvi" },
    ],
  },
  {
    type: "converter",
    name: "SDI to Fiber Converter",
    color: "#6d28d9",
    width: 160,
    height: 100,
    ports: [
      { label: "SDI IN", direction: "input", portType: "sdi" },
      { label: "FIBER OUT", direction: "output", portType: "fiber" },
    ],
  },
  {
    type: "converter",
    name: "Fiber to SDI Converter",
    color: "#6d28d9",
    width: 160,
    height: 100,
    ports: [
      { label: "FIBER IN", direction: "input", portType: "fiber" },
      { label: "SDI OUT", direction: "output", portType: "sdi" },
    ],
  },
];

// ─── Port compatibility ───────────────────────────────────────────────────

/**
 * Check if two ports can be connected. Returns { ok: true } if compatible,
 * or { ok: false, reason } if not.
 *
 * Rules:
 * 1. One port must be input and the other output (direction check)
 * 2. Port types must match, OR at least one port must be "custom" type
 *    (custom is a wildcard that can connect to anything)
 */
export function checkPortCompatibility(
  fromPort: SignalFlowPort,
  toPort: SignalFlowPort
): { ok: true } | { ok: false; reason: string } {
  // Direction check: must be output -> input
  if (fromPort.direction === toPort.direction) {
    return {
      ok: false,
      reason: `Cannot connect two ${fromPort.direction} ports. You need an output connected to an input.`,
    };
  }

  // Determine which is output and which is input
  const outputPort = fromPort.direction === "output" ? fromPort : toPort;
  const inputPort = fromPort.direction === "output" ? toPort : fromPort;

  // Type check: same type or either is "custom"
  if (outputPort.portType !== inputPort.portType) {
    if (outputPort.portType !== "custom" && inputPort.portType !== "custom") {
      const outputName = CABLE_TYPE_NAMES[outputPort.portType] ?? outputPort.portType;
      const inputName = CABLE_TYPE_NAMES[inputPort.portType] ?? inputPort.portType;
      return {
        ok: false,
        reason: `Incompatible port types: ${outputName} output cannot connect to ${inputName} input. Use a converter device to bridge these signal types.`,
      };
    }
  }

  return { ok: true };
}

export const CABLE_TYPE_NAMES: Record<string, string> = {
  hdmi: "HDMI",
  sdi: "SDI",
  rj45: "RJ45 / Ethernet",
  dvi: "DVI",
  fiber: "Fiber",
  power: "Power",
  usb: "USB",
  dmx: "DMX",
  custom: "Custom",
};
