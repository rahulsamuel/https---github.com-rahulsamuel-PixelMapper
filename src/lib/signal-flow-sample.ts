import {
  DEFAULT_CABLE_TYPES,
  type SignalFlowConnection,
  type SignalFlowData,
  type SignalFlowDevice,
  type SignalFlowPort,
} from "@/lib/signal-flow-types";

function port(
  id: string,
  label: string,
  direction: SignalFlowPort["direction"],
  portType: string
): SignalFlowPort {
  return { id, label, direction, portType };
}

function device(
  id: string,
  type: SignalFlowDevice["type"],
  name: string,
  x: number,
  y: number,
  width: number,
  height: number,
  color: string,
  ports: SignalFlowPort[]
): SignalFlowDevice {
  return { id, type, name, x, y, width, height, color, ports };
}

function connection(
  id: string,
  fromDeviceId: string,
  fromPortId: string,
  toDeviceId: string,
  toPortId: string,
  cableType: string,
  label: string
): SignalFlowConnection {
  return { id, fromDeviceId, fromPortId, toDeviceId, toPortId, cableType, label };
}

export function sampleSignalFlow(): SignalFlowData {
  const media = device("dev-media", "media-server", "Media Server", 0, 0, 180, 130, "#7c2d12", [
    port("ms-out-1", "OUT 1", "output", "hdmi"),
    port("ms-out-2", "OUT 2", "output", "sdi"),
  ]);

  const power = device("dev-power", "power-supply", "Power Supply", 0, 260, 160, 140, "#b45309", [
    port("ps-ch-1", "CH 1", "output", "power"),
    port("ps-ch-2", "CH 2", "output", "power"),
    port("ps-ch-3", "CH 3", "output", "power"),
    port("ps-ch-4", "CH 4", "output", "power"),
  ]);

  const processor = device(
    "dev-processor",
    "processor",
    "LED Processor",
    320,
    40,
    200,
    160,
    "#1e3a5f",
    [
      port("lp-hdmi-1", "HDMI IN 1", "input", "hdmi"),
      port("lp-hdmi-2", "HDMI IN 2", "input", "hdmi"),
      port("lp-sdi-1", "SDI IN", "input", "sdi"),
      port("lp-out-1", "OUT 1", "output", "rj45"),
      port("lp-out-2", "OUT 2", "output", "rj45"),
      port("lp-out-3", "OUT 3", "output", "rj45"),
      port("lp-out-4", "OUT 4", "output", "rj45"),
    ]
  );

  const network = device(
    "dev-network",
    "network-switch",
    "Network Switch",
    320,
    420,
    200,
    150,
    "#1e40af",
    [
      port("ns-port-1", "PORT 1", "input", "rj45"),
      port("ns-port-2", "PORT 2", "input", "rj45"),
      port("ns-port-3", "PORT 3", "output", "rj45"),
      port("ns-port-4", "PORT 4", "output", "rj45"),
      port("ns-port-5", "PORT 5", "output", "rj45"),
      port("ns-port-6", "PORT 6", "output", "rj45"),
    ]
  );

  const screenA = device("dev-screen-a", "led-screen", "LED Screen", 640, 0, 180, 120, "#0d9488", [
    port("ls-a-data-in", "DATA IN", "input", "rj45"),
    port("ls-a-data-out", "DATA OUT", "output", "rj45"),
    port("ls-a-power-in", "POWER IN", "input", "power"),
  ]);

  const screenB = device(
    "dev-screen-b",
    "led-screen",
    "LED Screen B",
    640,
    200,
    180,
    120,
    "#0d9488",
    [
      port("ls-b-data-in", "DATA IN", "input", "rj45"),
      port("ls-b-data-out", "DATA OUT", "output", "rj45"),
      port("ls-b-power-in", "POWER IN", "input", "power"),
    ]
  );

  const screenC = device(
    "dev-screen-c",
    "led-screen",
    "LED Screen C",
    940,
    100,
    180,
    120,
    "#0d9488",
    [
      port("ls-c-data-in", "DATA IN", "input", "rj45"),
      port("ls-c-data-out", "DATA OUT", "output", "rj45"),
      port("ls-c-power-in", "POWER IN", "input", "power"),
    ]
  );

  const distribution = device(
    "dev-distribution",
    "distribution",
    "Distribution Box",
    640,
    420,
    160,
    120,
    "#0f766e",
    [
      port("db-in", "IN", "input", "rj45"),
      port("db-out-1", "OUT 1", "output", "rj45"),
      port("db-out-2", "OUT 2", "output", "rj45"),
      port("db-out-3", "OUT 3", "output", "rj45"),
      port("db-out-4", "OUT 4", "output", "rj45"),
    ]
  );

  const connections: SignalFlowConnection[] = [
    connection("conn-1", media.id, "ms-out-1", processor.id, "lp-hdmi-1", "hdmi", "HDMI 1"),
    connection("conn-2", media.id, "ms-out-2", processor.id, "lp-sdi-1", "sdi", "SDI 1"),
    connection("conn-3", processor.id, "lp-out-1", screenA.id, "ls-a-data-in", "rj45", "RJ45 1"),
    connection("conn-4", processor.id, "lp-out-2", screenB.id, "ls-b-data-in", "rj45", "RJ45 2"),
    connection("conn-5", processor.id, "lp-out-3", network.id, "ns-port-1", "rj45", "RJ45 3"),
    connection("conn-6", network.id, "ns-port-3", distribution.id, "db-in", "rj45", "RJ45 4"),
    connection("conn-7", distribution.id, "db-out-1", screenC.id, "ls-c-data-in", "rj45", "RJ45 5"),
    connection("conn-8", power.id, "ps-ch-1", screenA.id, "ls-a-power-in", "power", "POWER 1"),
    connection("conn-9", power.id, "ps-ch-2", screenB.id, "ls-b-power-in", "power", "POWER 2"),
    connection("conn-10", power.id, "ps-ch-3", screenC.id, "ls-c-power-in", "power", "POWER 3"),
  ];

  return {
    devices: [media, power, processor, network, screenA, screenB, screenC, distribution],
    connections,
    cableTypes: DEFAULT_CABLE_TYPES,
  };
}
