// Frozen Office, seed 731: JSON.stringify(suites.map(s => s.blockers)) after
// furnish(). Each box uses half-extents w,d and a floor-relative top in metres.
import suites from './blockers.json' with { type: 'json' };

const storey = 4.4, half = storey / 2, last = suites.length - 1;
const sill = 19.2, landing = 14.7, spine = 10.5;
export const OFFICE_DOOR = { x: 0, z: 12 };
export const WALK = 2.4, SPRINT = 3.5;
export const QUAY_DOORS = [{ x: -14, start: 16, end: 28 }, { x: 14, start: 20, end: 28 }];
// Converting absolute Y back to local height can put the feet a few ulps
// below the surface they just landed on, especially on the upper floors.
const epsilon = 1e-8;
const clamp = (n, lo, hi) => Math.max(lo, Math.min(n, hi));

// Preserve the ground pair and right-hand exhibits. New casts replace the
// three duplicate Kestrels on the upper landings, not their gameplay slots.
const roster = [[0, 1], [3, 2], [4, 1], [5, 2]];
export const STANDS = suites.flatMap((_, level) => [-3.3, 3.3].map((x, side) => ({
  id: `b${2 * level + side}`, x, y: level * storey, z: 16, level,
  model: roster[level][side]
})));

const rest = { vx: 0, vy: 0, vz: 0, jumps: 0, jumpHeld: false, pitch: 0 };

export function spawn(index) {
  const angle = index * Math.PI / 4;
  return { ...rest, x: Math.sin(angle), y: 0, z: 21 + Math.cos(angle), level: 0, yaw: 0 };
}

// Stacked statues have overlapping reach, but only one floor is visible.
export function canBind(p, b) {
  return !p.body && p.level === b.level && !b.owner && !b.readyAt &&
    Math.hypot(p.x - b.x, p.y - (b.y + 1), p.z - b.z) <= 2.6;
}

export function bindPosition({ x, y, z, level }) {
  // Face into the gallery, clear of the stone and its waking replacement.
  return { ...rest, x, y, z: z + 1.25, level, yaw: Math.PI };
}

// Static geometry: bucket in 2 m cells, preserving source order. A 32-cell
// row spans more than the office width, including the padded outer walls.
function spatialIndex(boxes, padding, bounds) {
  const cells = new Map(), empty = [];
  const cell = v => Math.floor(v / 2);
  for (const box of boxes) {
    const [x0, x1, z0, z1] = bounds(box);
    for (let z = cell(z0 - padding); z <= cell(z1 + padding); z++) {
      for (let x = cell(x0 - padding); x <= cell(x1 + padding); x++) {
        const key = z * 32 + x;
        if (!cells.has(key)) cells.set(key, []);
        cells.get(key).push(box);
      }
    }
  }
  return (x, z) => cells.get(cell(z) * 32 + cell(x)) ?? empty;
}

// Include the largest shoulder radius (.46 m) and the smaller foot probe.
const nearby = suites.map(boxes => spatialIndex(boxes, .5,
  ({ x, z, w, d }) => [x - w, x + w, z - d, z + d]));

function distanceSq(b, x, z) {
  const dx = Math.max(0, Math.abs(x - b.x) - b.w);
  const dz = Math.max(0, Math.abs(z - b.z) - b.d);
  return dx * dx + dz * dz;
}

// Slatted benches follow the four rotated runs of the riverside railing.
const benches = [];
for (const side of [-1, 1]) {
  for (let i = -15; i < 26; i += 12) {
    benches.push({ x: side * 20.45, z: 9 - side * i, w: .32, d: 1.06 });
    if (i < 20) benches.push({ x: side * i, z: 9 + side * 26.45, w: 1.06, d: .32 });
  }
}

export function quayBlocked(x, z, radius) {
  const dx = Math.abs(x), dz = Math.abs(z - 9);
  if (dx < 13.4 && dz < 20.4) return false;
  if (dx > 23.2 || dz > 29.2) return true;
  if (Math.abs(dz - 21) < radius && dx <= 14 + radius) return true;
  if (Math.abs(dx - 14) < radius && dz <= 21 + radius) {
    const door = QUAY_DOORS[x < 0 ? 0 : 1];
    return z < door.start + radius || z > door.end - radius;
  }
  if (dx > 19 || dz > 25) {
    for (const seat of benches) if (distanceSq(seat, x, z) < radius * radius) return true;
  }
  return false;
}

export function canTake(p, rack, now) {
  if (!p.body || p.hp <= 0 || p.reloadAt || p.weapon === rack.id || rack.readyAt > now ||
      p.level !== rack.level || Math.abs(p.y - rack.y) > 1.25) return false;
  // Keep the original frontal reach (1.85 m minus the 34 cm half-depth)
  // all around the actual case, including the ends of long rifle displays.
  const box = nearby[rack.level](rack.x, rack.z).find(b => b.x === rack.x && b.z === rack.z);
  return !!box && distanceSq(box, p.x, p.z) <= 1.51 ** 2 + epsilon;
}

export function withinDropReach(p, drop, lift, radius) {
  if (!p.body || p.hp <= 0 || p.level !== drop.level || Math.abs(p.y - drop.y) > 1.25 ||
      (p.x - drop.x) ** 2 + (p.z - drop.z) ** 2 > radius ** 2 + epsilon) return false;
  // Clear individual stair treads, but never reach through glass or a closed lift.
  return cover({ x: p.x, y: p.y + 1, z: p.z }, { x: drop.x, y: drop.y + .3, z: drop.z }, lift) === null;
}

export function canTakeDrop(p, drop, lift) {
  return !!drop.weapon && p.weapon !== drop.weapon && !p.reloadAt && withinDropReach(p, drop, lift, 1.85);
}

function clearance(x, z) {
  if (Math.abs(Math.abs(x) - 14) < .55 && z >= 16 && z <= 28) return 1.1;
  // Leave room for the crown below the frozen office's 5 × 3 m LED grid.
  const dx = x - clamp(Math.round(x / 5), -2, 2) * 5;
  const dz = z - clamp(Math.round(z / 3), -3, 3) * 3;
  return dx * dx + dz * dz < 1.08 ** 2 ? 1.54 : 1.68;
}

function onStairs(x, z) {
  return x >= 8.5 && x <= 12.5 && z >= 12.65 && z < sill;
}

function onLiftFloor(p) {
  return Math.abs(p.x + 9) <= 1.3 && p.z >= 12.78 && p.z <= 14.5;
}

export function inCabin(p) {
  return !!p.body && onLiftFloor(p);
}

export function rideLift(p, lift) {
  if (!onLiftFloor(p)) return false;
  p.level = Math.round(lift.at);
  p.y = lift.at * storey + .032;
  return true;
}

export function atCallButton(p) {
  return !!p.body && !p.jumps && Math.abs(p.x + 9) < 2.22 && p.z >= 15.5 && p.z < 17.45;
}

export function doorGap(lift, level) {
  if (!lift || lift.to !== null || lift.at !== level) return 0;
  const t = lift.open;
  return 1.1 * t * t * (3 - 2 * t);
}

function blocked(p, x, z, height, lift) {
  if (height > clearance(x, z) + epsilon) return true;
  if (p.level === 0) {
    if (quayBlocked(x, z, .52)) return true;
    // The stairwell and the office partition end at the outside wall.
    if (Math.abs(x) >= 14 || z < -12 || z > 30) return false;
  } else if (Math.abs(x) > 13.42 || z < -11.4 || z > 29.45) return true;
  if (Math.abs(z - OFFICE_DOOR.z) < .48 && (Math.abs(x - OFFICE_DOOR.x) > 1.02 || p.jumps)) return true;
  if (z >= 12 && z < 15.5 && Math.abs(x + 9) < 2.52) {
    if (z < 12.78 || Math.abs(x + 9) > 1.3 || p.jumps || lift?.at !== p.level) return true;
    if (z > 14.5 && (lift.open < .96 || lift.to !== null || Math.abs(x + 9) > .72)) return true;
  }
  if (x > 7.55 && z >= 12 && z < sill) {
    if (!onStairs(x, z) || p.jumps || (z > landing - .43 && Math.abs(x - spine) < .51)) return true;
    if (!onStairs(p.x, p.z) && (x < spine ? p.level === last : p.level === 0)) return true;
  }
  for (const b of nearby[p.level](x, z)) {
    if (b.top <= height + epsilon) continue;
    const radius = height === 0 ? .46 : b.top - height > 1 ? .4 : b.top - height > .35 ? .3 : .215;
    const d = distanceSq(b, x, z);
    // On stepping down, allow sliding along or away from a nearby shoulder.
    if (d < radius * radius && d < distanceSq(b, p.x, p.z)) return true;
  }
  return false;
}

function supportHeight(p, height) {
  let support = 0;
  for (const b of nearby[p.level](p.x, p.z)) {
    if (b.top > support && b.top <= height + epsilon && distanceSq(b, p.x, p.z) < .135 ** 2) support = b.top;
  }
  return support;
}

export function dropHeight(p) {
  if (!p.jumps || onStairs(p.x, p.z)) return p.y;
  const floor = p.level * storey;
  return floor + supportHeight(p, p.y - floor);
}

function walk(p, right, forward, run, dt, lift) {
  const stairs = onStairs(p.x, p.z), left = p.x < spine;
  const floor = p.level * storey;
  const height = stairs ? 0 : Math.max(0, p.y - floor);
  // The second push stretches a sprint over a bank of desks, as in walk.js.
  const t = p.jumps === 2 && run ? clamp((height - 1.4) / .13, 0, 1) : 0;
  const carry = t * t * (3 - 2 * t);
  const speed = (run ? SPRINT * (1 + .8 * carry) : WALK) / Math.max(1, Math.hypot(right, forward));
  const ease = 1 - Math.exp(-15 * dt);
  p.vx += (right * speed - p.vx) * ease;
  p.vz += (forward * speed - p.vz) * ease;
  const x = p.x + p.vx * dt, z = p.z + p.vz * dt;
  if (x !== p.x && !blocked(p, x, p.z, height, lift)) p.x = x;
  if (z !== p.z && !blocked(p, p.x, z, height, lift)) p.z = z;

  if (p.z >= 12.78 && p.z < 15.5 && Math.abs(p.x + 9) <= 1.3) {
    p.y = floor + .032 * clamp((15 - p.z) / .2, 0, 1);
    return;
  }

  if (onStairs(p.x, p.z)) {
    // Crossing the half landing changes the displayed suite, not world Y.
    if (stairs && left !== (p.x < spine)) p.level += left ? 1 : -1;
    const slope = Math.min(1, (sill - p.z) / (sill - landing));
    p.y = p.level * storey + (p.x < spine ? half : -half) * slope;
    return;
  }
  const support = supportHeight(p, height);
  if (height > support + epsilon && !p.jumps) p.jumps = 1;
  const step = dt * (1 - .75 * carry);
  const next = height + (p.vy - 8 * step) * step;
  p.vy -= 16 * step;
  const cap = clearance(p.x, p.z);
  if (next <= support && p.vy <= 0) {
    p.y = floor + support;
    p.vy = p.jumps = 0;
  } else {
    p.y = floor + Math.min(next, cap);
    if (next > cap) p.vy = 0;
  }
}

export function move(p, input, dt, lift) {
  const { forward = 0, right = 0, up = 0, run = false, jump = false } = input;
  p.yaw = input.yaw ?? p.yaw;
  p.pitch = input.pitch ?? p.pitch;
  const c = Math.cos(p.yaw), s = Math.sin(p.yaw);
  const pressed = jump && !p.jumpHeld;
  p.jumpHeld = jump;
  if (p.body == null) {
    // Fly through every partition and slab. Only the map envelope limits travel.
    const ahead = forward * Math.cos(p.pitch), vertical = up + forward * Math.sin(p.pitch);
    const speed = 10 / Math.max(1, Math.hypot(right, ahead, vertical));
    p.vx = (c * right - s * ahead) * speed;
    p.vz = (-s * right - c * ahead) * speed;
    p.vy = vertical * speed;
    p.x = clamp(p.x + p.vx * dt, -24, 24);
    p.y = clamp(p.y + p.vy * dt, 0, last * storey + 1.68);
    p.z = clamp(p.z + p.vz * dt, -21, 39);
    p.level = Math.min(last, Math.round(p.y / storey));
    return;
  }
  // Only a body that walked through an open doorway can be in this shaft.
  // Carry everyone inside together, including a disconnected passenger.
  if (lift?.to != null && rideLift(p, lift)) {
    p.vx = p.vz = p.vy = 0;
    return;
  }
  p.vx ??= 0;
  p.vz ??= 0;
  p.jumps ??= 0;
  const sprint = run && Math.hypot(right, forward) > .08;
  if (pressed && p.jumps < 2 && !onStairs(p.x, p.z) && (Math.abs(p.x) > 14 || Math.abs(p.z - OFFICE_DOOR.z) > .5) &&
      !(p.z > 12 && p.z < 15.5 && Math.abs(p.x + 9) < 2.52)) {
    const cap = p.jumps && sprint ? 1.54 : clearance(p.x, p.z);
    const room = Math.max(0, cap - (p.y - p.level * storey));
    p.vy = Math.min(5.6 * (p.jumps ? 1.26 : 1), Math.sqrt(32 * room));
    p.jumps++;
  }
  const steps = Math.ceil(dt * 120);
  for (let i = 0; i < steps; i++) {
    walk(p, c * right - s * forward, -s * right - c * forward, sprint, dt / steps, lift);
  }
}

// Projectile volumes use absolute Y. The slabs leave the real stairwell open;
// the glass, risers and half landing can still intercept a round inside it.
const coverBoxes = [];
function box(x, z, w, d, bottom, top, finish = 'stone', motion) {
  coverBoxes.push({ x0: x - w / 2, x1: x + w / 2, z0: z - d / 2, z1: z + d / 2, bottom, top, finish, motion });
}

const roof = last * storey + 4;
box(0, 9, 48, 60, -.4, 0);
box(0, 9, 28, 42, roof, roof + .4);
for (const { x, start, end } of QUAY_DOORS) {
  box(x, (start - 12) / 2, .12, start + 12, 0, roof, 'facade');
  box(x, (end + 30) / 2, .12, 30 - end, 0, roof, 'facade');
  box(x, (start + end) / 2, .12, end - start, 3.4, roof, 'facade');
}
for (const seat of benches) box(seat.x, seat.z, 2 * seat.w, 2 * seat.d, .36, .87, 'wood');
for (const side of [-1, 1]) {
  box(0, 9 + side * 21, 28, .12, 0, roof, 'facade');
  box(side * 7.71, 12, 12.58, .07, 0, roof, 'glass');
}
// Index the closed doors. Only collision needs the current aperture; an
// impact still belongs to the door even if it opened before the next packet.
box(-9, 12.2, 4.18, .4, 0, roof);
box(-9, 13.675, 3.8, 2.65, 0, .032, 'stone', 'car');
box(-9, 13.675, 3.8, 2.65, 3.075, 3.24, 'stone', 'car');
for (const side of [-1, 1]) {
  box(-9 + side * 1.96, 13.55, .26, 3.1, 0, roof, 'metal');
  box(-9 + side * 1.59, 15, .98, .21, 0, roof, 'metal');
}
box(8, 15.6, .045, 7.2, 0, roof, 'glass');
// Floor-relative tops from the same frozen furnishings as movementSurface.
const timber = new Set([.779, .879, .8145, 1.025, .565, 1.186]);
for (const [level, blockers] of suites.entries()) {
  const y = level * storey;
  for (const b of blockers) {
    // A statue is a damageable combat target; only its plinth is static cover.
    const top = b.z === 16 && Math.abs(b.x) === 3.3 ? .82 : b.top;
    const finish = timber.has(top) ? 'wood' :
      top === 1.432 ? 'glass' : top === 1.526 || top === 1.373 ? 'metal' : 'stone';
    box(b.x, b.z, b.w * 2, b.d * 2, y, y + top, finish);
  }
  // The bronze jamb and marble facing stand proud of the glass on both sides.
  for (const side of [-1, 1]) {
    box(side * 1.49, 12, .14, .21, y, y + 3.04, 'metal');
    box(side * 1.8, 12, .48, .35, y, y + .176, 'metal');
    box(side * 1.8, 12, .48, .332, y + .176, y + 3.04);
  }
  box(0, 12, 4.56, .211, y + 3.04, y + storey, 'metal');
  box(-9, 15, 2.2, .21, y + 3, y + storey, 'metal');
  for (const side of [-1, 1]) box(-9 + side * .55, 15, 1.1, .1, y, y + 3, 'metal', side);
  if (!level || level === last) box(!level ? 11.75 : 9.25, 19.19, 2.48, .12, y, y + 1.16, 'glass');
  if (level === last) continue;
  box(0, 0, 28, 24, y + 4, y + storey);
  box(-12.5, 15.6, 3, 7.2, y + 4, y + storey);
  box(.5, 15.6, 15, 7.2, y + 4, y + storey);
  box(-9, 17.1, 4, 4.2, y + 4, y + storey);
  box(13.5, 15.6, 1, 7.2, y + 4, y + storey);
  box(0, 24.6, 28, 10.8, y + 4, y + storey);
  box(spine, 13.35, 5, 2.7, y + half - .16, y + half);
  for (const side of [-1, 1]) {
    const x = spine + side * 1.25;
    const rise = half / 12, going = (sill - landing) / 12;
    for (let i = 0; i < 12; i++) {
      const z = (side < 0 ? sill : landing) + side * (i + .5) * going;
      const top = y + (side < 0 ? 0 : half) + (i + 1) * rise;
      box(x, z, 2.266, going, top - rise - .16, top);
      for (const edge of [-1, 1]) box(x + edge * 1.18, z, .094, going, top - rise - .18, top + 1.122, 'glass');
    }
  }
}

// One metre covers a 58 m/s shot's 60 Hz step. Keep all floors in each
// cell for vertical shots. Long sightlines usually stay on one floor.
const nearbyCover = spatialIndex(coverBoxes, 1 + epsilon,
  ({ x0, x1, z0, z1 }) => [x0, x1, z0, z1]);
const floorCover = suites.map((_, level) => coverBoxes.filter(b => b.motion === 'car' ||
  (Math.floor(b.bottom / storey) <= level && Math.floor(b.top / storey) >= level)));

// Resolve the server's contact point in the same tie order as cover().
export function impactMaterial({ x, y, z }) {
  for (const b of nearbyCover(x, z)) {
    // The moving floor and ceiling use the stone fallback, not their rest Y.
    if (b.motion === 'car') continue;
    if (x < b.x0 - epsilon || x > b.x1 + epsilon || z < b.z0 - epsilon || z > b.z1 + epsilon ||
        y < b.bottom - epsilon || y > b.top + epsilon) continue;
    if (b.finish === 'facade') {
      if (z >= 12) return 'glass';
      if (x > 13.9 && z > -11.94) return 'wood';
      return y % storey < .68 ? 'stone' : 'glass';
    }
    return b.finish;
  }
  return 'stone';
}

// Intersect the full tick segment with a vertical cylinder. Clip the
// horizontal chord to the height interval, including vertical shots.
function cylinder(a, d, target, bottom, top, radius) {
  const x = a.x - target.x, z = a.z - target.z;
  const length2 = d.x * d.x + d.z * d.z, dot = x * d.x + z * d.z;
  const offset = x * x + z * z - radius * radius;
  let enter = 0, exit = 1;
  if (length2 < 1e-12) {
    if (offset > 0) return Infinity;
  } else {
    const disc = dot * dot - length2 * offset;
    if (disc < 0) return Infinity;
    const root = Math.sqrt(disc);
    enter = Math.max(enter, (-dot - root) / length2);
    exit = Math.min(exit, (-dot + root) / length2);
  }
  if (d.y === 0) {
    if (a.y < bottom || a.y > top) return Infinity;
  } else {
    const lo = (bottom - a.y) / d.y, hi = (top - a.y) / d.y;
    enter = Math.max(enter, Math.min(lo, hi));
    exit = Math.min(exit, Math.max(lo, hi));
  }
  return enter <= exit ? enter : Infinity;
}

export function bodyHit(a, d, target, statue) {
  const y = target.y + (statue ? .82 : 0);
  return Math.min(cylinder(a, d, target, y, y + 1.91, .34), cylinder(a, d, target, y + 1.91, y + 2.26, .19));
}

// Use the same silhouette as combat, but only scan cover as far as the
// nearest person. A statue can obscure a player, never lend them a name.
export function sightedPlayer(match, viewer, eye, direction, renderedPosition) {
  const d = { x: direction.x * 64, y: direction.y * 64, z: direction.z * 64 };
  let first = Infinity, target;
  for (const p of match.players) {
    if (p.id === viewer.id || (!p.online && !p.body)) continue;
    const pos = renderedPosition ? renderedPosition(p.id) : p;
    if (!pos) continue;
    const hit = p.body ? bodyHit(eye, d, pos, false) : cylinder(eye, d, pos, pos.y + .17, pos.y + 1.8, .24);
    if (hit < first) { first = hit; target = p; }
  }
  if (!target?.online) return;
  for (const b of match.bodies) {
    if (!b.owner && !b.readyAt && bodyHit(eye, d, b, true) <= first) return;
  }
  const end = { x: eye.x + first * d.x, y: eye.y + first * d.y, z: eye.z + first * d.z };
  if (cover(eye, end, match.lift) === null) return target;
}

// Segment vs slabs, including starts inside cover and axis-parallel shots.
export function cover(a, b, lift) {
  const dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z;
  const loX = Math.min(a.x, b.x), hiX = Math.max(a.x, b.x);
  const loY = Math.min(a.y, b.y), hiY = Math.max(a.y, b.y);
  const loZ = Math.min(a.z, b.z), hiZ = Math.max(a.z, b.z);
  let first = Infinity;
  let boxes = coverBoxes;
  if (Math.abs(dx) <= 1 && Math.abs(dz) <= 1) boxes = nearbyCover(a.x, a.z);
  else {
    const level = Math.floor(loY / storey);
    if (level === Math.floor(hiY / storey)) boxes = floorCover[level] ?? coverBoxes;
  }
  for (let { x0, x1, z0, z1, bottom, top, motion } of boxes) {
    if (motion === 'car') {
      const offset = (lift?.at ?? 0) * storey;
      bottom += offset; top += offset;
    }
    if (top < loY || bottom > hiY || x1 < loX || x0 > hiX || z1 < loZ || z0 > hiZ) continue;
    if (motion && motion !== 'car') {
      const gap = doorGap(lift, Math.round(bottom / storey));
      if (motion < 0) x1 = -9 - gap;
      else x0 = -9 + gap;
      if (x1 < loX || x0 > hiX) continue;
    }
    const enter = Math.max(0, dx ? ((dx > 0 ? x0 : x1) - a.x) / dx : 0,
      dy ? ((dy > 0 ? bottom : top) - a.y) / dy : 0, dz ? ((dz > 0 ? z0 : z1) - a.z) / dz : 0);
    if (enter >= first) continue;
    const exit = Math.min(1, dx ? ((dx > 0 ? x1 : x0) - a.x) / dx : 1,
      dy ? ((dy > 0 ? top : bottom) - a.y) / dy : 1, dz ? ((dz > 0 ? z1 : z0) - a.z) / dz : 1);
    if (enter <= exit) first = enter;
  }
  return first === Infinity ? null : first;
}
