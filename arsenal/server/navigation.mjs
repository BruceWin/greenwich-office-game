import suites from '../shared/blockers.json' with { type: 'json' };
import { quayBlocked } from '../shared/world.mjs';

// Keep the indoor lattice aligned to the world origin. Only the ground
// floor can use the extra cells out to the promenade rails.
const spacing = .4, originX = 58, originZ = 50, width = 117, depth = 146;
const column = x => Math.round(x / spacing) + originX;
const row = z => Math.round(z / spacing) + originZ;
const nodes = [], floors = [], states = new WeakMap();
const bins = suites.map(() => Array.from({ length: 28 * 42 }, () => []));
const distance = (a, b) => Math.sqrt((a.x - b.x) ** 2 + (a.z - b.z) ** 2);
const stairwell = (x, z) => x > 7.55 && x < 14 && z >= 12 && z < 19.2;
const liftFront = 15.56;

function free(x, z, level) {
  if (level === 0) {
    if (quayBlocked(x, z, .52)) return false;
    if (Math.abs(x) >= 14 || z < -12 || z > 30) return true;
  } else if (Math.abs(x) > 13.35 || z < -11.35 || z > 29.35) return false;
  if (Math.abs(z - 12) < .54 && Math.abs(x) > .94) return false;
  if (z >= 11.94 && z < liftFront && Math.abs(x + 9) < 2.58) return false;
  if (stairwell(x, z)) return false;
  for (const b of bins[level][Math.floor(z + 12) * 28 + Math.floor(x + 14)]) {
    const dx = Math.max(0, Math.abs(x - b.x) - b.w);
    const dz = Math.max(0, Math.abs(z - b.z) - b.d);
    if (dx * dx + dz * dz < .52 ** 2) return false;
  }
  return true;
}

function visible(a, b) {
  if (a.level !== b.level || a.stair || b.stair) return false;
  const steps = Math.ceil(distance(a, b) / .12);
  for (let i = 1; i <= steps; i++) {
    const t = i / steps;
    if (!free(a.x + (b.x - a.x) * t, a.z + (b.z - a.z) * t, a.level)) return false;
  }
  return true;
}

// Shared immutable graph, built during module loading before traffic. Edges
// cannot cut through chairs or walls. Only the real stairs connect floors.
function build() {
  if (floors.length) return;
  for (let level = 0; level < suites.length; level++) {
    // One-metre spatial bins keep visibility checks independent of the
    // hundreds of boxes elsewhere in the furnished office.
    for (const b of suites[level]) {
      if (b.top <= 0) continue;
      for (let z = Math.max(0, Math.floor(b.z - b.d - .52 + 12)); z <= Math.min(41, Math.floor(b.z + b.d + .52 + 12)); z++) {
        for (let x = Math.max(0, Math.floor(b.x - b.w - .52 + 14)); x <= Math.min(27, Math.floor(b.x + b.w + .52 + 14)); x++) {
          bins[level][z * 28 + x].push(b);
        }
      }
    }
    const grid = new Int32Array(width * depth).fill(-1);
    floors.push(grid);
    for (let iz = 0; iz < depth; iz++) for (let ix = 0; ix < width; ix++) {
      const x = (ix - originX) * spacing, z = (iz - originZ) * spacing;
      if (!free(x, z, level)) continue;
      grid[iz * width + ix] = nodes.length;
      nodes.push({ x, z, level, edges: [], weights: [] });
    }
    for (let iz = 0; iz < depth; iz++) for (let ix = 0; ix < width; ix++) {
      const id = grid[iz * width + ix];
      if (id < 0) continue;
      for (const [dx, dz] of [[1, 0], [0, 1], [1, 1], [-1, 1]]) {
        if (ix + dx < 0 || ix + dx >= width || iz + dz >= depth) continue;
        const next = grid[(iz + dz) * width + ix + dx];
        if (next >= 0 && visible(nodes[id], nodes[next])) link(id, next);
      }
    }
  }
  const entrance = (x, level) => floors[level][row(19.6) * width + column(x)];
  for (let level = 0; level < suites.length - 1; level++) {
    let previous = entrance(9.6, level);
    // z=14 is below the spine barrier's 14.27 m end. Cross it here,
    // changing suite at x=10.5 while world Y remains continuous.
    for (const point of [
      { x: 9.6, z: 14, level },
      { x: 11.6, z: 14, level: level + 1 },
    ]) {
      const id = nodes.length;
      nodes.push({ ...point, stair: true, edges: [], weights: [] });
      link(previous, id);
      previous = id;
    }
    link(previous, entrance(11.6, level + 1));
  }
}

function link(a, b) {
  if (a < 0 || b < 0) return;
  nodes[a].edges.push(b);
  nodes[b].edges.push(a);
  const cost = distance(nodes[a], nodes[b]);
  nodes[a].weights.push(cost);
  nodes[b].weights.push(cost);
}

build();
// Searches run synchronously. Only the resulting path of nodes escapes plan().
const costs = new Float64Array(nodes.length);
const parents = new Int32Array(nodes.length);

function plan(p, goal, radius) {
  // Attach to a visible nearby node, never through an intervening desk.
  let start = -1, nearest = Infinity, flightExit = -1, landingExit = -1, alignment;
  const ix = column(p.x), iz = row(p.z);
  for (let z = Math.max(0, iz - 4); z <= Math.min(depth - 1, iz + 4); z++) {
    for (let x = Math.max(0, ix - 4); x <= Math.min(width - 1, ix + 4); x++) {
      const id = floors[p.level][z * width + x];
      if (id < 0) continue;
      const n = nodes[id], d = distance(p, n);
      if (d < nearest && d < 1.5 && visible(p, n)) { start = id; nearest = d; }
    }
  }
  // A goal can change while on a flight. Attach only to the ends of that
  // flight, not to a nearby floor at an entirely different world height.
  if (stairwell(p.x, p.z) || (p.z >= 19.2 && p.z < 19.8 &&
      Math.abs(p.x - (p.x < 10.5 ? 9.6 : 11.6)) < .4)) {
    const left = p.x < 10.5;
    const lower = p.level - (left ? 0 : 1);
    const n = nodes.length - (suites.length - 1) * 2 + lower * 2 + (left ? 0 : 1);
    if (lower >= 0 && lower < suites.length - 1) {
      start = n;
      flightExit = nodes[n].edges.find(id => !nodes[id].stair);
      if (p.z <= 14.2) landingExit = nodes[n].edges.find(id => nodes[id].stair);
      alignment = { x: nodes[n].x, z: p.z, level: p.level, stair: true };
    }
  }
  if (start < 0) return [];
  const goalFree = free(goal.x, goal.z, goal.level);
  // Reject impossible solid/out-of-bounds targets without searching all four
  // suites. A rack's centre needs a pickup radius, rather than a walk into it.
  let reachable = goalFree;
  const gx = column(goal.x), gz = row(goal.z);
  const reach = Math.ceil(radius / spacing) + 1;
  for (let z = Math.max(0, gz - reach); !reachable && z <= Math.min(depth - 1, gz + reach); z++) {
    for (let x = Math.max(0, gx - reach); x <= Math.min(width - 1, gx + reach); x++) {
      const id = floors[goal.level][z * width + x];
      if (id >= 0 && distance(nodes[id], goal) <= radius) { reachable = true; break; }
    }
  }
  if (!reachable) return [];
  // A* counts the unavoidable 13.2 m stair dogleg plus the 2 m between
  // consecutive flights. A plain X/Z heuristic searches entire wrong floors.
  const heuristic = n => {
    if (n.stair) {
      const left = n.x < 10.5;
      return Math.min(5.6 + heuristic({ x: n.x, z: 19.6, level: n.level }),
        7.6 + heuristic({ x: left ? 11.6 : 9.6, z: 19.6, level: n.level + (left ? 1 : -1) }));
    }
    const levels = Math.abs(n.level - goal.level);
    if (!levels) return Math.max(0, distance(n, goal) - radius);
    const up = n.level < goal.level;
    return Math.max(0, distance(n, { x: up ? 9.6 : 11.6, z: 19.6 }) +
      levels * 13.2 + (levels - 1) * 2 + distance(goal, { x: up ? 11.6 : 9.6, z: 19.6 }) - radius);
  };
  costs.fill(Infinity);
  const heap = [];
  // Set each predecessor on insertion instead of clearing the expanded
  // graph's entire parent array for every short indoor search.
  const push = (id, cost, from = -1) => {
    costs[id] = cost;
    parents[id] = from;
    const priority = cost + heuristic(nodes[id]);
    let i = heap.length;
    heap.push({ id, cost, priority });
    while (i) {
      const parent = (i - 1) >> 1;
      if (heap[parent].priority <= priority) break;
      heap[i] = heap[parent]; i = parent;
    }
    heap[i] = { id, cost, priority };
  };
  push(start, distance(p, nodes[start]));
  if (flightExit >= 0) {
    push(flightExit, distance(p, alignment) + distance(alignment, nodes[flightExit]));
  }
  if (landingExit >= 0) push(landingExit, distance(p, nodes[landingExit]));
  let end = -1, finish = false;
  while (heap.length) {
    const head = heap[0], tail = heap.pop();
    if (heap.length) {
      let i = 0;
      while (i * 2 + 1 < heap.length) {
        let child = i * 2 + 1;
        if (child + 1 < heap.length && heap[child + 1].priority < heap[child].priority) child++;
        if (heap[child].priority >= tail.priority) break;
        heap[i] = heap[child]; i = child;
      }
      heap[i] = tail;
    }
    const { id, cost } = head;
    if (cost !== costs[id]) continue;
    const n = nodes[id];
    if (n.level === goal.level && !n.stair) {
      if (distance(n, goal) <= radius) { end = id; break; }
      if (goalFree && distance(n, goal) < 1 && visible(n, goal)) {
        end = id; finish = true; break;
      }
    }
    for (let edge = 0; edge < n.edges.length; edge++) {
      const next = n.edges[edge], candidate = cost + n.weights[edge];
      if (candidate >= costs[next]) continue;
      push(next, candidate, id);
    }
  }
  if (end < 0) return [];
  const path = [];
  for (let id = end; id >= 0; id = parents[id]) path.push(nodes[id]);
  path.reverse();
  if (flightExit >= 0 && stairwell(p.x, p.z) && path[0] === nodes[flightExit]) path.unshift(alignment);
  if (finish) path.push({ x: goal.x, z: goal.z, level: goal.level });
  return path;
}

// now is monotonic milliseconds. State is weakly held by player identity,
// never persisted, and never writes position, velocity, level or controls.
export function steer(p, goal, now) {
  const zero = { x: 0, z: 0 };
  if (p.body == null || !goal || !Number.isFinite(now) ||
      ![p.x, p.z, goal.x, goal.z].every(Number.isFinite) ||
      !Number.isInteger(p.level) || !suites[p.level] ||
      !Number.isInteger(goal.level) || !suites[goal.level]) return zero;
  const radius = goal.radius ?? .6;
  if (!Number.isFinite(radius) || radius < 0) return zero;
  // Momentum can carry a sprint onto the open sill, outside the graph.
  // Clear the door beam before checking arrival or planning another route.
  if (p.z > 14.5 && p.z < liftFront && Math.abs(p.x + 9) <= .72) {
    states.delete(p);
    return { x: 0, z: 1 };
  }
  if (p.level === goal.level && !stairwell(p.x, p.z) && distance(p, goal) <= radius) return zero;
  let state = states.get(p);
  const key = `${goal.x},${goal.z},${goal.level},${radius}`;
  if (!state || state.key !== key || now < state.at || now - state.at > 2000 ||
      state.body !== p.body || (state.level !== p.level && !stairwell(p.x, p.z)) ||
      distance(p, state) > 2 || (now - state.progressAt > 1500)) {
    state = { key, path: plan(p, goal, radius), at: now, progressAt: now, x: p.x, z: p.z, body: p.body };
    states.set(p, state);
  }
  state.at = now; state.level = p.level;
  if (distance(p, state) > .2) { state.progressAt = now; state.x = p.x; state.z = p.z; }
  const path = state.path;
  while (path.length > 1 && distance(p, path[0]) < .16) path.shift();
  if (!path.length) return zero;
  // Only smooth floor paths; a straight line across the stairwell would cut
  // through its spine and can falsely satisfy a goal on the displayed floor.
  if (!stairwell(p.x, p.z)) {
    let furthest = 0;
    for (let i = 1; i < path.length && !path[i - 1].stair; i++) {
      if (path[i].stair || distance(p, path[i]) > 2.4 || !visible(p, path[i])) break;
      furthest = i;
    }
    if (furthest) path.splice(0, furthest);
  }
  const target = path[0], d = distance(p, target);
  if (d < 1e-6) return zero;
  const speed = Math.min(1, d / .65);
  return { x: (target.x - p.x) / d * speed, z: (target.z - p.z) / d * speed };
}
