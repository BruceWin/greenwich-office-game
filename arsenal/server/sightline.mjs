import { EYE, WEAPONS, sightPitch } from '../shared/arms.mjs';
import { cover, inCabin, sightedPlayer } from '../shared/world.mjs';

// Match drawActors' 68° vertical camera. Assistant seats have no viewport;
// use a fixed 16:9 frame rather than granting panoramic stair vision.
const vertical = Math.tan(34 * Math.PI / 180);
const horizontal = vertical * 16 / 9;

function spotted(match, viewer, target, camera) {
  if (!target.online || viewer.id === target.id) return false;
  // Survey from the ghost itself, never from a chase camera behind a wall.
  const base = viewer.level * 4.4;
  const eye = { x: viewer.x, z: viewer.z, y: viewer.body ? viewer.y + EYE :
    base + Math.max(0, Math.min(1.6, viewer.y - base)) + 1.25 };
  const x = target.x - eye.x, z = target.z - eye.z;
  // A balustrade can hide the chest but leave the head in plain sight. Use
  // the human reticle's first hit, including intervening players and statues.
  for (const height of target.body ? [1.5, EYE, .9] : [1.25, .7]) {
    const y = target.y + height - eye.y;
    if (camera) {
      const { right, ahead, sin, cos } = camera;
      const depth = ahead * cos + y * sin;
      if (depth < .035 || Math.abs(right) > depth * horizontal ||
          Math.abs(y * cos - ahead * sin) > depth * vertical) continue;
    }
    // A flying ghost's near edge can protrude through a closed door. Require
    // an open ray to the sampled point, not just to the edge of its cylinder.
    if (cover(eye, { x: target.x, y: target.y + height, z: target.z }, match.lift) !== null) continue;
    const d = Math.hypot(x, y, z);
    if (d && sightedPlayer(match, viewer, eye, { x: x / d, y: y / d, z: z / d })?.id === target.id) return true;
  }
  return false;
}

// Exact local rows may be shared after looking around, never across floors.
export function inSight(match, viewer, target) {
  if (viewer.level !== target.level) return false;
  if (match.lift?.to != null && inCabin(viewer) !== inCabin(target)) return false;
  return spotted(match, viewer, target);
}

export function stairContacts(match, viewer, now = Date.now()) {
  if (!viewer.body || inCabin(viewer)) return [];
  // As in client/main.js and drawActors, populate the adjacent flight only
  // on the stairs. Near the half landing actors can also straddle the switch.
  const { x, y, z, yaw, level } = viewer;
  const onFlight = x >= 8.5 && x <= 12.5 && z >= 12.65 && z < 19.2;
  const neighbour = onFlight ? level + Math.sign(y - level * 4.4) : null;
  const weapon = WEAPONS.find(w => w.id === viewer.weapon);
  const pitch = weapon ? sightPitch(viewer, weapon, now) : viewer.pitch;
  const contacts = [];
  for (const target of match.players) {
    if (Math.abs(target.level - level) !== 1 || inCabin(target)) continue;
    if (target.level !== neighbour && Math.abs(target.y - y) >= 2.4) continue;
    const dx = target.x - x, dz = target.z - z;
    const right = dx * Math.cos(yaw) - dz * Math.sin(yaw);
    const ahead = -dx * Math.sin(yaw) - dz * Math.cos(yaw);
    if (!spotted(match, viewer, target, { right, ahead, sin: Math.sin(pitch), cos: Math.cos(pitch) })) continue;
    const turn = Math.atan2(right, ahead);
    contacts.push({ name: target.name, direction: Math.abs(turn) < .25 ? 'ahead' : turn < 0 ? 'left' : 'right',
      metres: Math.round(Math.hypot(dx, target.y - y, dz)), floor: target.level });
  }
  return contacts;
}
