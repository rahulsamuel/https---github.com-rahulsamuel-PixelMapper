import {
  LIB,
  layout,
  pathD,
  placeLabels,
  type Cable,
  type Dev,
  type LayoutState,
  type Pt,
} from "@/lib/av-designer/engine";
import type { SignalFlowConnection, SignalFlowData, SignalFlowDevice } from "@/lib/signal-flow-types";

export interface SignalFlowAvRoute {
  path: Pt[];
  d: string;
  label: { x: number; y: number; w: number; h: number } | null;
  labelText: string;
  cable: Cable;
}

export interface SignalFlowAvLayout {
  devices: Dev[];
  routes: Map<string, SignalFlowAvRoute>;
}

function numericId(value: string, fallback: number, used: Set<number>): number {
  let hash = 0;
  for (let index = 0; index < value.length; index++) {
    hash = (hash * 31 + value.charCodeAt(index)) | 0;
  }
  let id = Math.abs(hash) || fallback;
  while (used.has(id)) id += 1;
  used.add(id);
  return id;
}

function registerDeviceType(device: SignalFlowDevice, type: string) {
  LIB[type] = [
    device.ports.filter((port) => port.direction === "input").map((port) => port.portType),
    device.ports.filter((port) => port.direction === "output").map((port) => port.portType),
  ];
}

function portIndex(device: SignalFlowDevice, portId: string, side: 0 | 1): number {
  return device.ports
    .filter((port) => (side === 0 ? port.direction === "input" : port.direction === "output"))
    .findIndex((port) => port.id === portId);
}

function cableLabel(data: SignalFlowData, connection: SignalFlowConnection, index: number): string {
  if (connection.label) return connection.label;
  return `${data.cableTypes.find((type) => type.id === connection.cableType)?.name ?? "Custom"} ${index + 1}`;
}

export function buildSignalFlowAvLayout(
  data: SignalFlowData,
  state: LayoutState
): SignalFlowAvLayout {
  const usedDeviceIds = new Set<number>();
  const deviceIds = new Map<string, number>();
  const devices: Dev[] = data.devices.map((device, index) => {
    const id = index + 1;
    const type = `signal-flow-${device.id}`;
    deviceIds.set(device.id, id);
    registerDeviceType(device, type);
    return { id, type, x: device.x, y: device.y, name: device.name };
  });

  const cables: Cable[] = [];
  const cableToConnection = new Map<number, SignalFlowConnection>();
  data.connections.forEach((connection, index) => {
    const fromDevice = data.devices.find((device) => device.id === connection.fromDeviceId);
    const toDevice = data.devices.find((device) => device.id === connection.toDeviceId);
    if (!fromDevice || !toDevice) return;
    const fromSide = fromDevice.ports.find((port) => port.id === connection.fromPortId)?.direction === "output" ? 1 : 0;
    const toSide = toDevice.ports.find((port) => port.id === connection.toPortId)?.direction === "output" ? 1 : 0;
    const fromIndex = portIndex(fromDevice, connection.fromPortId, fromSide as 0 | 1);
    const toIndex = portIndex(toDevice, connection.toPortId, toSide as 0 | 1);
    const fromDeviceId = deviceIds.get(fromDevice.id);
    const toDeviceId = deviceIds.get(toDevice.id);
    if (!fromDeviceId || !toDeviceId || fromIndex < 0 || toIndex < 0 || fromSide === toSide) return;
    const id = numericId(connection.id, index + 1, usedDeviceIds);
    const cable: Cable = {
      id,
      from: { dev: fromDeviceId, side: fromSide as 0 | 1, i: fromIndex },
      to: { dev: toDeviceId, side: toSide as 0 | 1, i: toIndex },
      label: cableLabel(data, connection, index),
    };
    cables.push(cable);
    cableToConnection.set(id, connection);
  });

  const paths = layout(cables, devices, state);
  const labels = placeLabels(paths, cables, devices);
  const routes = new Map<string, SignalFlowAvRoute>();
  cables.forEach((cable, index) => {
    const connection = cableToConnection.get(cable.id);
    if (!connection) return;
    routes.set(connection.id, {
      path: paths[index],
      d: pathD(paths[index], index, paths),
      label: labels[index],
      labelText: cable.label,
      cable,
    });
  });

  return { devices, routes };
}
