// Faithful port of the reference A/V designer engine: A* lane routing with the
// reference's cost model, PCB-style 45° corner rendering with crossing hops,
// collision-free label placement, and dirty-only rerouting. Numbers unchanged.

export const COL: Record<string, string> = {
  HDMI: '#4ea1ff',
  SDI: '#ff7a45',
  LAN: '#5fe08a',
  USB: '#c79bff',
  XLR: '#ff6fa5',
  Speaker: '#ffd447',
};

// [inputs, outputs]. Add your own equipment here.
export const LIB: Record<string, [string[], string[]]> = {
  Laptop: [['USB'], ['HDMI', 'USB']],
  Camera: [['LAN'], ['HDMI', 'SDI']],
  'Video switcher': [['HDMI', 'HDMI', 'SDI'], ['HDMI', 'SDI', 'LAN']],
  Display: [['HDMI', 'LAN'], []],
  'SDI monitor': [['SDI'], []],
  'Network switch': [['LAN', 'LAN', 'LAN'], ['LAN', 'LAN']],
  Microphone: [[], ['XLR']],
  'Audio mixer': [['XLR', 'XLR', 'USB'], ['XLR', 'XLR']],
  Amplifier: [['XLR'], ['Speaker', 'Speaker']],
  Speaker: [['Speaker'], []],
};

export const W = 140;

export interface Dev {
  id: number;
  type: string;
  x: number;
  y: number;
  name?: string;
}

export interface PortRef {
  dev: number;
  side: 0 | 1;
  i: number;
}

export interface Cable {
  id: number;
  from: PortRef;
  to: PortRef;
  label: string;
}

export interface Pt {
  x: number;
  y: number;
}

export const height = (d: { type: string }) =>
  34 + Math.max(LIB[d.type][0].length, LIB[d.type][1].length) * 20;

export const nameOf = (d: Dev, devs: Dev[]) => {
  if (d.name) return d.name;
  const same = devs.filter((e) => e.type === d.type);
  return same.length > 1 ? `${d.type} ${same.indexOf(d) + 1}` : d.type;
};

export const portType = (devs: Dev[], p: PortRef) =>
  LIB[devs.find((d) => d.id === p.dev)!.type][p.side][p.i];

export const portPos = (devs: Dev[], p: PortRef): Pt => {
  const d = devs.find((x) => x.id === p.dev)!;
  return { x: d.x + (p.side ? W : 0), y: d.y + 40 + p.i * 20 };
};

const segs = (p: Pt[]): [Pt, Pt][] => p.slice(1).map((b, i) => [p[i], b]);
const flat = (s: [Pt, Pt]) => s[0].y === s[1].y;
const between = (v: number, a: number, b: number) =>
  v > Math.min(a, b) + 1 && v < Math.max(a, b) - 1;

export const GAP = 96;

// Keep equipment GAP apart so there is always a lane for cables.
export function freeSpot(d: Dev, x: number, y: number, devs: Dev[]): Pt {
  const o = devs.filter((e) => e !== d);
  const h = height(d);
  const xs = [x, ...o.flatMap((e) => [e.x - W - GAP, e.x + W + GAP])];
  const ys = [y, ...o.flatMap((e) => [e.y - h - GAP, e.y + height(e) + GAP])];
  let best = { x, y };
  let min = Infinity;
  for (const a of xs) {
    for (const b of ys) {
      const m = Math.hypot(a - x, b - y);
      const overlaps = o.some(
        (e) =>
          a < e.x + W + GAP && a + W + GAP > e.x &&
          b < e.y + height(e) + GAP && b + h + GAP > e.y
      );
      if (m < min && !overlaps) {
        min = m;
        best = { x: a, y: b };
      }
    }
  }
  return best;
}

// Shortest path on a grid of lanes around the equipment. Equipment is never entered.
export function route(a: Pt, b: Pt, others: Pt[][], devs: Dev[]): Pt[] {
  const s = { x: a.x + 12, y: a.y };
  const t = { x: b.x - 12, y: b.y };
  const X = new Set<number>([s.x, t.x]);
  const Y = new Set<number>([s.y, t.y]);
  for (const d of devs) {
    for (let m = 12; m <= 44; m += 16) {
      X.add(d.x - m); X.add(d.x + W + m);
      Y.add(d.y - m); Y.add(d.y + height(d) + m);
    }
  }
  const xs = [...X].sort((p, q) => p - q);
  const ys = [...Y].sort((p, q) => p - q);
  const nx = xs.length;
  const old = others.flatMap(segs);
  const blocked = (p: Pt, q: Pt) =>
    devs.some(
      (d) =>
        Math.max(p.x, q.x) > d.x - 9 && Math.min(p.x, q.x) < d.x + W + 9 &&
        Math.max(p.y, q.y) > d.y - 9 && Math.min(p.y, q.y) < d.y + height(d) + 9
    );

  function penalty(p: Pt, q: Pt): number {
    const h = p.y === q.y;
    const k: 'x' | 'y' = h ? 'x' : 'y';
    const j: 'x' | 'y' = h ? 'y' : 'x';
    const lo = Math.min(p[k], q[k]);
    const hi = Math.max(p[k], q[k]);
    let c = 0;
    for (const [u, v] of old) {
      if ((u.y === v.y) === h) {
        if (
          Math.abs(u[j] - p[j]) < 14 &&
          Math.min(hi, Math.max(u[k], v[k])) > Math.max(lo, Math.min(u[k], v[k]))
        ) {
          c += 300 + (hi - lo) * 4;
        }
      } else if (u[k] > lo && u[k] <= hi && between(p[j], u[j], v[j])) {
        c += 150;
      }
    }
    return c;
  }

  // State = grid point + direction (0 right, 1 down, 2 left, 3 up).
  const step = [[1, 0], [0, 1], [-1, 0], [0, -1]];
  const start = (ys.indexOf(s.y) * nx + xs.indexOf(s.x)) * 4;
  const goal = ys.indexOf(t.y) * nx + xs.indexOf(t.x);
  const cost = new Map<number, number>([[start, 0]]);
  const prev = new Map<number, number>();
  const heap: [number, number, number][] = [[0, 0, start]];
  const push = (v: [number, number, number]) => {
    let i = heap.push(v) - 1;
    while (i) {
      const p = (i - 1) >> 1;
      if (heap[p][0] <= v[0]) break;
      heap[i] = heap[p];
      i = p;
    }
    heap[i] = v;
  };
  const pop = () => {
    const top = heap[0];
    const v = heap.pop()!;
    if (heap.length) {
      let i = 0;
      for (;;) {
        let c = 2 * i + 1;
        if (c >= heap.length) break;
        if (c + 1 < heap.length && heap[c + 1][0] < heap[c][0]) c++;
        if (heap[c][0] >= v[0]) break;
        heap[i] = heap[c];
        i = c;
      }
      heap[i] = v;
    }
    return top;
  };

  while (heap.length) {
    const [, g, id] = pop();
    const dir = id % 4;
    const node = (id - dir) / 4;
    if (g > (cost.get(id) ?? Infinity)) continue;
    if (node === goal && dir === 0) {
      const path: Pt[] = [b];
      for (let i: number | undefined = id; i !== undefined; i = prev.get(i)) {
        const m = Math.floor(i / 4);
        path.unshift({ x: xs[m % nx], y: ys[Math.floor(m / nx)] });
      }
      path.unshift(a);
      for (let i = path.length - 1; i; i--) {
        if (path[i].x === path[i - 1].x && path[i].y === path[i - 1].y) path.splice(i, 1);
      }
      // Drop points that lie on a straight run.
      return path.filter((p, i) => {
        const u = path[i - 1];
        const v = path[i + 1];
        return !u || !v || !((u.x === p.x && p.x === v.x) || (u.y === p.y && p.y === v.y));
      });
    }
    const ix = node % nx;
    const iy = Math.floor(node / nx);
    const p: Pt = { x: xs[ix], y: ys[iy] };
    for (let nd = 0; nd < 4; nd++) {
      if (nd === (dir + 2) % 4) continue;
      const jx = ix + step[nd][0];
      const jy = iy + step[nd][1];
      const turn = nd !== dir;
      let next: number;
      let c = g + (turn ? 15 : 0);
      let q: Pt = p;
      if (node === goal && turn && nd === 0) {
        next = node * 4;
      } else {
        if (jx < 0 || jy < 0 || jx >= nx || jy >= ys.length) continue;
        q = { x: xs[jx], y: ys[jy] };
        if (blocked(p, q)) continue;
        next = (jy * nx + jx) * 4;
        c += Math.abs(q.x - p.x) + Math.abs(q.y - p.y) + penalty(p, q);
      }
      next += nd;
      if (c < (cost.get(next) ?? Infinity)) {
        cost.set(next, c);
        prev.set(next, id);
        push([c + Math.abs(q.x - t.x) + Math.abs(q.y - t.y), c, next]);
      }
    }
  }
  return [a, { x: s.x, y: a.y }, { x: s.x, y: b.y }, b];
}

// Jumps and shared runs cost far more than extra length or bends.
export function score(paths: Pt[][]): number {
  let c = 0;
  paths.forEach((p, i) => {
    const a = segs(p);
    for (const [u, v] of a) c += Math.abs(v.x - u.x) + Math.abs(v.y - u.y) + 15;
    for (let j = i + 1; j < paths.length; j++) {
      for (const s of a) {
        for (const q of segs(paths[j])) {
          const h = flat(s);
          const k: 'x' | 'y' = h ? 'x' : 'y';
          const m: 'x' | 'y' = h ? 'y' : 'x';
          if (flat(q) === h) {
            if (
              Math.abs(s[0][m] - q[0][m]) < 14 &&
              Math.min(Math.max(s[0][k], s[1][k]), Math.max(q[0][k], q[1][k])) >
              Math.max(Math.min(s[0][k], s[1][k]), Math.min(q[0][k], q[1][k]))
            ) {
              c += 3000;
            }
          } else {
            const [x, v] = h ? [s, q] as const : [q, s] as const;
            if (between(v[0].x, x[0].x, x[1].x) && between(x[0].y, v[0].y, v[1].y)) c += 250;
          }
        }
      }
    }
  });
  return c;
}

export interface LayoutState {
  saved: Map<number, Pt[]>;
}

// Only cables affected by a change are rerouted, so touching or releasing never
// reshapes the drawing.
export function layout(cables: Cable[], devs: Dev[], state: LayoutState): Pt[][] {
  const ends = cables.map((c) => [portPos(devs, c.from), portPos(devs, c.to)]);
  const same = (p: Pt, q: Pt) => p.x === q.x && p.y === q.y;
  const hits = (p: Pt[]) =>
    segs(p).some(([u, v]) =>
      devs.some(
        (d) =>
          Math.max(u.x, v.x) > d.x + 1 && Math.min(u.x, v.x) < d.x + W - 1 &&
          Math.max(u.y, v.y) > d.y + 1 && Math.min(u.y, v.y) < d.y + height(d) - 1
      )
    );
  const paths: (Pt[] | null)[] = cables.map((c, i) => {
    const p = state.saved.get(c.id);
    return p && same(p[0], ends[i][0]) && same(p[p.length - 1], ends[i][1]) && !hits(p) ? p : null;
  });
  const dirty: number[] = [];
  paths.forEach((p, i) => {
    if (!p) dirty.push(i);
  });
  for (const i of dirty) {
    paths[i] = route(
      ends[i][0],
      ends[i][1],
      paths.filter(Boolean) as Pt[][],
      devs
    );
  }
  // Where a rerouted cable crosses another, try the pair again in both orders.
  for (const i of dirty) {
    for (let j = 0; j < paths.length; j++) {
      if (i === j) continue;
      const pi = paths[i]!;
      const pj = paths[j]!;
      if (score([pi, pj]) - score([pi]) - score([pj]) < 250) continue;
      let best = score(paths as Pt[][]);
      for (const [a, b] of [[i, j], [j, i]] as const) {
        const t = paths.slice() as (Pt[] | null)[];
        const rest = t.filter((_, k) => k !== i && k !== j) as Pt[][];
        t[a] = route(ends[a][0], ends[a][1], rest, devs);
        t[b] = route(ends[b][0], ends[b][1], [...rest, t[a]!], devs);
        const c = score(t as Pt[][]);
        if (c < best) {
          best = c;
          paths[i] = t[i];
          paths[j] = t[j];
        }
      }
    }
  }
  state.saved = new Map(cables.map((c, i) => [c.id, paths[i]!]));
  return paths as Pt[][];
}

// Put each label where it covers the least equipment, cable and other labels.
export function placeLabels(paths: Pt[][], cables: Cable[], devs: Dev[]) {
  const taken: { x: number; y: number; w: number; h: number; c: number }[] = devs.map((d) => ({
    x: d.x, y: d.y, w: W, h: height(d), c: 1000,
  }));
  paths.forEach((p) =>
    segs(p).forEach(([u, v]) =>
      taken.push({
        x: Math.min(u.x, v.x) - 2,
        y: Math.min(u.y, v.y) - 2,
        w: Math.abs(v.x - u.x) + 4,
        h: Math.abs(v.y - u.y) + 4,
        c: 100,
      })
    )
  );
  return cables.map((c, i) => {
    if (!c.label) return null;
    const w = c.label.length * 7 + 10;
    const h = 16;
    let best: { x: number; y: number; w: number; h: number } | null = null;
    let min = Infinity;
    for (const [u, v] of segs(paths[i])) {
      for (const f of [0.5, 0.3, 0.7, 0.15, 0.85]) {
        const x = u.x + (v.x - u.x) * f;
        const y = u.y + (v.y - u.y) * f;
        const spots: [number, number][] =
          u.y === v.y
            ? [[x - w / 2, y - h - 5], [x - w / 2, y + 5]]
            : [[x + 7, y - h / 2], [x - w - 7, y - h / 2]];
        for (const [l, t] of spots) {
          let m = Math.abs(f - 0.5) * 10 - Math.min(Math.abs(v.x - u.x) + Math.abs(v.y - u.y), 200) / 20;
          for (const r of taken) {
            if (l < r.x + r.w + 3 && l + w + 3 > r.x && t < r.y + r.h + 3 && t + h + 3 > r.y) m += r.c;
          }
          if (m < min) {
            min = m;
            best = { x: l, y: t, w, h };
          }
        }
      }
    }
    if (best) taken.push({ ...best, c: 2000 });
    return best;
  });
}

// PCB-style trace: 45° corners, with a hop where it crosses another trace.
export function pathD(path: Pt[], i: number, all: Pt[][]): string {
  let d = `M${path[0].x} ${path[0].y}`;
  const len = (a: Pt, b: Pt) => Math.abs(b.x - a.x) + Math.abs(b.y - a.y);
  const toward = (a: Pt, b: Pt, n: number): Pt => ({
    x: a.x + Math.sign(b.x - a.x) * n,
    y: a.y + Math.sign(b.y - a.y) * n,
  });
  const cut = (k: number) =>
    k > 0 && k < path.length - 1
      ? Math.min(7, len(path[k - 1], path[k]) / 2, len(path[k], path[k + 1]) / 2)
      : 0;
  segs(path).forEach(([p, q], k) => {
    const a = toward(p, q, cut(k));
    const b = toward(q, p, cut(k + 1));
    if (k) d += ` L${a.x} ${a.y}`;
    if (p.y === q.y) {
      const dir = Math.sign(q.x - p.x);
      const xs: number[] = [];
      all.forEach((o, j) => {
        if (j !== i) {
          for (const [u, v] of segs(o)) {
            if (u.x === v.x && between(u.x, a.x + 5 * dir, b.x - 5 * dir) && between(p.y, u.y, v.y)) {
              xs.push(u.x);
            }
          }
        }
      });
      let last: number | null = null;
      for (const x of xs.sort((m, n) => (m - n) * dir)) {
        if (last !== null && Math.abs(x - last) < 13) continue;
        d += ` L${x - 6 * dir} ${p.y} A6 6 0 0 ${dir > 0 ? 1 : 0} ${x + 6 * dir} ${p.y}`;
        last = x;
      }
    }
    d += ` L${b.x} ${b.y}`;
  });
  return d;
}

export const usedPort = (cables: Cable[], p: PortRef) =>
  cables.some((c) =>
    [c.from, c.to].some((q) => q.dev === p.dev && q.side === p.side && q.i === p.i)
  );

export const sampleSystem = (): { devs: Dev[]; cables: Cable[]; nextId: number } => {
  let n = 1;
  const add = (type: string, x: number, y: number): Dev => ({ id: n++, type, x, y });
  const lap = add('Laptop', 0, 0);
  const c1 = add('Camera', 0, 160);
  const c2 = add('Camera', 0, 320);
  const m1 = add('Microphone', 0, 480);
  const m2 = add('Microphone', 0, 620);
  const sw = add('Video switcher', 280, 80);
  const mix = add('Audio mixer', 280, 500);
  const tv = add('Display', 580, 0);
  const mon = add('SDI monitor', 580, 160);
  const net = add('Network switch', 580, 320);
  const amp = add('Amplifier', 580, 520);
  const s1 = add('Speaker', 860, 440);
  const s2 = add('Speaker', 860, 600);
  const devs = [lap, c1, c2, m1, m2, sw, mix, tv, mon, net, amp, s1, s2];
  devs.forEach((d) => (d.y = Math.round(d.y * 1.2)));
  const cables: Cable[] = [];
  const pairs: [Dev, number, Dev, number][] = [
    [lap, 0, sw, 0], [c1, 0, sw, 1], [c2, 1, sw, 2],
    [sw, 0, tv, 0], [sw, 1, mon, 0], [sw, 2, net, 0],
    [net, 0, tv, 1], [net, 1, c1, 0],
    [m1, 0, mix, 0], [m2, 0, mix, 1], [lap, 1, mix, 2],
    [mix, 0, amp, 0], [amp, 0, s1, 0], [amp, 1, s2, 0],
  ];
  pairs.forEach(([a, o, b, i], k) => {
    const from: PortRef = { dev: a.id, side: 1, i: o };
    const to: PortRef = { dev: b.id, side: 0, i };
    cables.push({ id: n++, from, to, label: `${portType(devs, from)} ${k + 1}` });
  });
  return { devs, cables, nextId: n };
};
