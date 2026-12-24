import { Vector3 } from "three";

// Floor plan shared by the room, camera, weather and walking code.
export const plan = {
  left: -4.28,
  right: 6.28,
  back: -3.52,
  front: 5.12,
  x: 1,
  z: 0.8,
};
// The armchair turns towards the hearth, with a table at its right arm.
const chair = { x: -0.62, z: -1.38, yaw: 1.85 };
/** A floor point measured from the armchair: to its right, and ahead of it. */
export const byChair = (right: number, ahead: number) => ({
  x: chair.x + ahead * Math.sin(chair.yaw) - right * Math.cos(chair.yaw),
  z: chair.z + ahead * Math.cos(chair.yaw) + right * Math.sin(chair.yaw),
});
export const spots = {
  chair,
  fireTable: byChair(0.88, 0.12),
  fireplace: { x: 0.93, z: -2.83 },
  rack: { x: 2.36, z: -2.22 },
  // The leg rest stands where his heels land.
  ottoman: byChair(0, 0.93),
  maple: { x: 5.2, z: -2.3 },
  table: { x: 5.5, z: 0.12 },
  lamp: { x: 5.72, z: -0.72 },
  // In the warmth of the hearth, clear of the way to the wood.
  bed: { x: 2.0, z: -0.72 },
  coffee: { x: -3.66, z: 4.03 },
  rug: { x: 0.95, z: 1.05 },
};
const walk = { left: -2.55, right: 5.75, back: -2.07, front: 4.55 };
// The desk, bookcase corner and headphone wall.
const work = { right: -1.46, front: 2.45 };
const solids = [
  { ...spots.maple, r: 0.92 },
  { ...spots.ottoman, r: 0.5 },
  { ...spots.table, r: 0.62 },
  { ...spots.lamp, r: 0.5 },
  { ...spots.bed, r: 0.62 },
  { ...spots.chair, r: 0.82 },
  { ...spots.fireTable, r: 0.52 },
  { ...spots.rack, r: 0.44 },
];

/** Move a point to the nearest free floor. Returns the last solid it touched. */
export function settle(p: Vector3) {
  let touched: (typeof solids)[number] | undefined;
  // Neighbouring solids overlap, so a second pass resolves the gaps.
  for (let pass = 0; pass < 3; pass++) {
    for (const o of solids) {
      const dx = p.x - o.x,
        dz = p.z - o.z,
        d = Math.hypot(dx, dz) || 0.001;
      if (d >= o.r) continue;
      p.x = o.x + (dx / d) * o.r;
      p.z = o.z + (dz / d) * o.r;
      touched = o;
    }
    if (p.x < work.right && p.z < work.front) {
      if (work.right - p.x < work.front - p.z) p.x = work.right;
      else p.z = work.front;
    }
    p.x = Math.min(walk.right, Math.max(walk.left, p.x));
    p.z = Math.min(walk.front, Math.max(walk.back, p.z));
  }
  return touched;
}

export function open(x: number, z: number) {
  return (
    x >= walk.left &&
    x <= walk.right &&
    z >= walk.back &&
    z <= walk.front &&
    !(x < work.right && z < work.front) &&
    solids.every((o) => Math.hypot(x - o.x, z - o.z) >= o.r)
  );
}

const clear = (a: Vector3, b: Vector3) => {
  const steps = Math.ceil(a.distanceTo(b) / 0.09);
  for (let i = 1; i < steps; i++) {
    const t = i / steps;
    if (!open(a.x + (b.x - a.x) * t, a.z + (b.z - a.z) * t)) return false;
  }
  return true;
};
let corners: Vector3[] | undefined;
/** The shortest walk between two free points, as the turns along the way. */
export function route(from: Vector3, to: Vector3): Vector3[] {
  if (clear(from, to)) return [to.clone()];
  corners ??= [
    ...solids.flatMap((o) =>
      Array.from({ length: 8 }, (_, i) => {
        const a = (i * Math.PI) / 4 + 0.2,
          r = (o.r + 0.05) / Math.cos(Math.PI / 8);
        return new Vector3(o.x + r * Math.sin(a), 0, o.z + r * Math.cos(a));
      }),
    ),
    new Vector3(work.right + 0.06, 0, work.front + 0.06),
  ].filter((p) => open(p.x, p.z));
  const nodes = [from, ...corners, to],
    cost = nodes.map((_, i) => (i ? Infinity : 0)),
    back = nodes.map(() => 0),
    left = new Set(nodes.keys());
  while (left.size) {
    let near = -1;
    for (const i of left) if (near < 0 || cost[i] < cost[near]) near = i;
    left.delete(near);
    if (near === nodes.length - 1 || cost[near] === Infinity) break;
    for (const i of left) {
      const total = cost[near] + nodes[near].distanceTo(nodes[i]);
      if (total < cost[i] && clear(nodes[near], nodes[i])) {
        cost[i] = total;
        back[i] = near;
      }
    }
  }
  const path: Vector3[] = [];
  for (let i = nodes.length - 1; i; i = back[i]) path.unshift(nodes[i].clone());
  return path;
}
