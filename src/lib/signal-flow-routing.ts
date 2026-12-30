import type { CableStyle } from "@/lib/signal-flow-types";
import { routeOrthogonalCables } from "@/lib/signal-flow-cable-router";

export interface RoutePoint {
  x: number;
  y: number;
}

export interface RouteEndpoint {
  point: RoutePoint;
  side: 1 | -1;
}

export interface RouteObstacle {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface CableRouteInput {
  id: string;
  from: RouteEndpoint;
  to: RouteEndpoint;
  bends?: RoutePoint[];
}

export interface RoutedCable {
  d: string;
  midX: number;
  midY: number;
  points?: RoutePoint[];
}

const ELBOW_CORNER_RADIUS = 14;

export const CABLE_STYLE_OPTIONS: { value: CableStyle; label: string; description: string }[] = [
  { value: "curved", label: "Curved", description: "Smooth curved cables" },
  { value: "rounded-elbow", label: "45° PCB", description: "45-degree cable turns with crossing hops" },
];

export function routeCables(
  inputs: CableRouteInput[],
  obstacles: RouteObstacle[],
  style: CableStyle
): Map<string, RoutedCable> {
  const routes = new Map<string, RoutedCable>();

  if (style === "curved") {
    for (const input of inputs) {
      const points = [input.from.point, ...(input.bends ?? []), input.to.point];
      routes.set(input.id, {
        ...buildCablePath(input.from.point, input.to.point, "curved", input.bends),
        points,
      });
    }
    return routes;
  }

  const polylines = routeOrthogonalCables(
    inputs.map((input) => ({
      id: input.id,
      from: input.from,
      to: input.to,
      waypoints: input.bends ?? [],
    })),
    obstacles
  );
  const all = [...polylines.values()];
  let index = 0;
  for (const [id, points] of polylines) {
    routes.set(id, {
      d: pcbPathWithHops(points, index, all),
      points,
      ...polylineMidpoint(points),
    });
    index++;
  }
  return routes;
}

export function buildCablePath(
  from: RoutePoint,
  to: RoutePoint,
  style: CableStyle,
  bends: RoutePoint[] = []
): RoutedCable {
  const midX = (from.x + to.x) / 2;
  const midY = (from.y + to.y) / 2;

  if (style === "curved") {
    if (bends.length > 0) {
      const anchors = [from, ...bends, to];
      const d = anchors.slice(1).map((end, i) => curveSegment(anchors[i], end, i === 0)).join(" ");
      const middle = bends[Math.floor(bends.length / 2)];
      return { d, midX: middle.x, midY: middle.y };
    }
    return {
      d: `M ${from.x} ${from.y} C ${midX} ${from.y}, ${midX} ${to.y}, ${to.x} ${to.y}`,
      midX,
      midY,
    };
  }

  const points = [from, { x: midX, y: from.y }, { x: midX, y: to.y }, to];
  return { d: roundedPolylinePath(points, ELBOW_CORNER_RADIUS), midX, midY };
}

const HOP_RADIUS = 6;
const MIN_HOP_SPACING = 13;

// PCB-style trace with clipped 45-degree joins and a hop arc at crossings.
export function pcbPathWithHops(points: RoutePoint[], index: number, all: RoutePoint[][]): string {
  const segments = (path: RoutePoint[]) => path.slice(1).map((b, i) => [path[i], b] as const);
  const between = (v: number, a: number, b: number) => v > Math.min(a, b) + 1 && v < Math.max(a, b) - 1;
  const length = (a: RoutePoint, b: RoutePoint) => Math.abs(b.x - a.x) + Math.abs(b.y - a.y);
  const toward = (a: RoutePoint, b: RoutePoint, amount: number): RoutePoint => ({
    x: a.x + Math.sign(b.x - a.x) * amount,
    y: a.y + Math.sign(b.y - a.y) * amount,
  });
  const cut = (corner: number) =>
    corner > 0 && corner < points.length - 1
      ? Math.min(7, length(points[corner - 1], points[corner]) / 2, length(points[corner], points[corner + 1]) / 2)
      : 0;

  let d = `M ${points[0].x} ${points[0].y}`;
  segments(points).forEach(([p, q], k) => {
    const a = toward(p, q, cut(k));
    const b = toward(q, p, cut(k + 1));
    if (k) d += ` L ${a.x} ${a.y}`;
    if (p.y === q.y) {
      const direction = Math.sign(q.x - p.x);
      const crossings: number[] = [];
      all.forEach((other, otherIndex) => {
        if (otherIndex === index) return;
        for (const [u, v] of segments(other)) {
          if (u.x === v.x && between(u.x, a.x + 5 * direction, b.x - 5 * direction) && between(p.y, u.y, v.y)) {
            crossings.push(u.x);
          }
        }
      });
      let lastCrossing: number | null = null;
      for (const x of crossings.sort((left, right) => (left - right) * direction)) {
        if (lastCrossing !== null && Math.abs(x - lastCrossing) < MIN_HOP_SPACING) continue;
        d += ` L ${x - HOP_RADIUS * direction} ${p.y} A ${HOP_RADIUS} ${HOP_RADIUS} 0 0 ${direction > 0 ? 1 : 0} ${x + HOP_RADIUS * direction} ${p.y}`;
        lastCrossing = x;
      }
    }
    d += ` L ${b.x} ${b.y}`;
  });
  return d;
}

function curveSegment(a: RoutePoint, b: RoutePoint, startWithMove = true): string {
  const midX = (a.x + b.x) / 2;
  const body = `C ${midX} ${a.y}, ${midX} ${b.y}, ${b.x} ${b.y}`;
  return startWithMove ? `M ${a.x} ${a.y} ${body}` : body;
}

function distance(a: RoutePoint, b: RoutePoint): number {
  return Math.hypot(b.x - a.x, b.y - a.y);
}

function pointTowards(from: RoutePoint, to: RoutePoint, amount: number): RoutePoint {
  const length = distance(from, to);
  return {
    x: from.x + ((to.x - from.x) * amount) / length,
    y: from.y + ((to.y - from.y) * amount) / length,
  };
}

function polylineMidpoint(points: RoutePoint[]): { midX: number; midY: number } {
  let total = 0;
  for (let i = 1; i < points.length; i++) total += distance(points[i - 1], points[i]);
  let remaining = total / 2;
  for (let i = 1; i < points.length; i++) {
    const segment = distance(points[i - 1], points[i]);
    if (remaining <= segment && segment > 0) {
      const p = pointTowards(points[i - 1], points[i], remaining);
      return { midX: p.x, midY: p.y };
    }
    remaining -= segment;
  }
  const last = points[points.length - 1];
  return { midX: last.x, midY: last.y };
}

function roundedPolylinePath(points: RoutePoint[], radius: number): string {
  let d = `M ${points[0].x} ${points[0].y}`;
  for (let i = 1; i < points.length - 1; i++) {
    const prev = points[i - 1];
    const corner = points[i];
    const next = points[i + 1];
    const r = Math.min(radius, distance(prev, corner) / 2, distance(corner, next) / 2);
    if (r < 0.5) {
      d += ` L ${corner.x} ${corner.y}`;
      continue;
    }
    const before = pointTowards(corner, prev, r);
    const after = pointTowards(corner, next, r);
    d += ` L ${before.x} ${before.y} Q ${corner.x} ${corner.y} ${after.x} ${after.y}`;
  }
  const last = points[points.length - 1];
  return `${d} L ${last.x} ${last.y}`;
}
