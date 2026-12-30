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

export const SIGNAL_FLOW_PORT_Y_OFFSET = 8;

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
  const inputs = device.ports.filter((port) => port.direction === "input").map((port) => port.portType);
  const outputs = device.ports.filter((port) => port.direction === "output").map((port) => port.portType);
  const targetPortCount = Math.max(
    inputs.length,
    outputs.length,
    Math.ceil(Math.max(device.height - 34, 0) / 20)
  );
  LIB[type] = [
    [...inputs, ...Array(Math.max(0, targetPortCount - inputs.length)).fill("__reserved__")],
    [...outputs, ...Array(Math.max(0, targetPortCount - outputs.length)).fill("__reserved__")],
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
    const fromPort = fromDevice.ports.find((port) => port.id === connection.fromPortId);
    const toPort = toDevice.ports.find((port) => port.id === connection.toPortId);
    if (!fromPort || !toPort || fromPort.direction === toPort.direction) return;
    const outputDevice = fromPort.direction === "output" ? fromDevice : toDevice;
    const outputPortId = fromPort.direction === "output" ? connection.fromPortId : connection.toPortId;
    const inputDevice = fromPort.direction === "input" ? fromDevice : toDevice;
    const inputPortId = fromPort.direction === "input" ? connection.fromPortId : connection.toPortId;
    const outputIndex = portIndex(outputDevice, outputPortId, 1);
    const inputIndex = portIndex(inputDevice, inputPortId, 0);
    const outputDeviceId = deviceIds.get(outputDevice.id);
    const inputDeviceId = deviceIds.get(inputDevice.id);
    if (!outputDeviceId || !inputDeviceId || outputIndex < 0 || inputIndex < 0) return;
    const id = numericId(connection.id, index + 1, usedDeviceIds);
    const cable: Cable = {
      id,
      from: { dev: outputDeviceId, side: 1, i: outputIndex },
      to: { dev: inputDeviceId, side: 0, i: inputIndex },
      label: cableLabel(data, connection, index),
    };
    cables.push(cable);
    cableToConnection.set(id, connection);
  });

  const paths = layout(cables, devices, state).map((path) =>
    path.map((point) => ({ ...point, y: point.y + SIGNAL_FLOW_PORT_Y_OFFSET }))
  );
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
