import { AMMO, RESERVE, HEALTH, MAX_HEALTH, EYE, GRAVITY, WEAPONS, sightPitch, reloadPlan, reloadPhase } from '../shared/arms.mjs';
import { canTake, canTakeDrop, withinDropReach, cover, bodyHit, dropHeight } from '../shared/world.mjs';

const weapons = new Map(WEAPONS.map(w => [w.id, w]));
// One of each supply per gallery and office. The two share walkable spots.
const routes = [
  [[-8, 21.5], [8, 22], [0, 18.5], [0, 28], [-11.5, 26], [11, 27]],
  [[6, 0], [-6, 0], [0, 6.5], [0, -6.5], [-10, 6.5], [10, 6.5]],
];

function supplies(prefix, other = []) {
  const items = [];
  for (let level = 0; level < 4; level++) {
    for (const [route, spots] of routes.entries()) {
      // A restored ammo supply may be anywhere on this route.
      let [x, z] = spots[level];
      if (other.some(q => q.level === level && q.x === x && q.z === z)) [x, z] = spots[level + 1];
      items.push({ id: `${prefix}-${level}-${route}`, route, x, y: level * 4.4, z, level, readyAt: 0 });
    }
  }
  return items;
}

export function initCombat(match) {
  match.shotSeq ??= 0;
  match.dropSeq ??= 0;
  match.drops ??= [];
  // Older saves only tell us about shots still in flight. Count those once
  // so a hit after recovery always has a corresponding shot.
  for (const p of match.players) {
    p.stats ??= { shots: match.shots.filter(s => s.owner === p.id).length, hits: 0, deaths: 0 };
  }
  match.weapons ??= WEAPONS.map(({ id, x, y, z, level }) => ({ id, x, y, z, level, readyAt: 0 }));
  match.ammo ??= supplies('cache');
  match.health ??= supplies('health', match.ammo);
  for (const cache of match.ammo) delete cache.moveAt; // Retire old idle relocation deadlines.
}

export function pickup(match, p, id, now) {
  if (match.ended || !p.online) return false;
  const rack = match.weapons.find(w => w.id === id);
  let drop;
  if (rack) {
    if (!canTake(p, rack, now)) return false;
    rack.readyAt = now + 8000;
  } else {
    drop = match.drops.find(d => d.id === id);
    if (!drop || !canTakeDrop(p, drop, match.lift)) return false;
    id = drop.weapon;
    drop.weapon = null;
  }
  // Only the first rack supplies ammunition. A smaller chamber may push
  // reserve above the cache limit. Neither that surplus nor fireAt is lost.
  const capacity = weapons.get(id).mag;
  if (p.weapon) {
    p.reserve += Math.max(0, p.mag - capacity);
    p.mag = Math.min(p.mag, capacity);
  } else if (drop) {
    // The rounds may already have been collected by walking over this gun.
    const loaded = Math.min(capacity, drop.rounds);
    drop.rounds -= loaded;
    p.mag = Math.min(capacity, loaded + p.reserve);
    p.reserve -= p.mag - loaded;
  } else {
    p.mag = capacity;
  }
  if (drop && !drop.rounds) match.drops.splice(match.drops.indexOf(drop), 1);
  p.weapon = id;
  match.events.push({ type: 'pickup', owner: p.id, weapon: id });
  return true;
}

export function reload(match, p, now) {
  const w = weapons.get(p.weapon);
  if (match.ended || !p.online || !p.body || !w || p.reloadAt || !p.reserve) return false;
  // R can arrive before the tick that consumes the click. Resolve that edge
  // with the normal firing delay before counting the missing rounds.
  if (p.triggerAim) fire(match, p, now);
  if (p.mag >= w.mag) return false;
  p.loading = reloadPlan(w, p.mag, p.reserve);
  p.reloadAt = now + p.loading.duration;
  match.events.push({ type: 'reload', owner: p.id, weapon: p.weapon });
  return true;
}

function resupply(match, cache, now, healing) {
  if (cache.readyAt > now) return false;
  if (cache.readyAt) {
    // Decide only at respawn. Never spawn under a body or on the other
    // supply. Prefer the clearest lane, randomising beyond six metres.
    const other = healing ? match.ammo : match.health;
    let best = -1, next;
    for (const [x, z] of routes[cache.route]) {
      if (x === cache.x && z === cache.z) continue;
      if (other.some(q => q.level === cache.level && q.x === x && q.z === z)) continue;
      let distance = 6;
      for (const p of match.players) {
        if (p.body && p.level === cache.level) distance = Math.min(distance, Math.hypot(p.x - x, p.z - z));
      }
      if (distance <= 1.1) continue;
      const score = distance === 6 ? 6 + Math.random() : distance;
      if (score > best) { best = score; next = { x, z }; }
    }
    if (next) Object.assign(cache, next, { readyAt: 0 });
    else cache.readyAt = now + 500; // Retry if every alternative is occupied.
    return true;
  }
  return match.players.some(p => !p.direct && takeSupply(match, p, cache, now, healing));
}

function takeSupply(match, p, cache, now, healing) {
  if (cache.readyAt || !p.online || !p.body || p.hp <= 0 || p.level !== cache.level || Math.abs(p.y - cache.y) > 1) return false;
  if (healing ? p.hp >= MAX_HEALTH : p.reserve >= RESERVE) return false;
  if (Math.hypot(p.x - cache.x, p.z - cache.z) > 1.1) return false;
  if (healing) {
    p.hp = Math.min(MAX_HEALTH, p.hp + HEALTH);
    match.events.push({ type: 'health', owner: p.id });
  } else {
    p.reserve = Math.min(RESERVE, p.reserve + AMMO);
    match.events.push({ type: 'ammo', owner: p.id, weapon: p.weapon });
  }
  cache.readyAt = now + 4500;
  return true;
}

function takeRounds(match, p, drop) {
  if (!drop.rounds || !p.online || p.reserve >= RESERVE || !withinDropReach(p, drop, match.lift, 1.1)) return false;
  const take = Math.min(drop.rounds, RESERVE - p.reserve);
  p.reserve += take;
  drop.rounds -= take;
  match.events.push({ type: 'ammo', owner: p.id, weapon: p.weapon });
  return true;
}

export function collect(match, p, id, now) {
  const drop = match.drops.find(d => d.id === id);
  if (drop) {
    if (!takeRounds(match, p, drop)) return false;
    if (!drop.rounds && !drop.weapon) match.drops.splice(match.drops.indexOf(drop), 1);
    return true;
  }
  const kit = match.health.find(q => q.id === id);
  const cache = kit ?? match.ammo.find(q => q.id === id);
  return !!cache && takeSupply(match, p, cache, now, !!kit);
}

function fire(match, p, now) {
  const w = weapons.get(p.weapon);
  if (p.reloadAt) {
    // Old checkpoints have only a deadline. Finish those once, as before.
    if (!p.loading && now < p.reloadAt) return;
    const target = p.loading ? p.loading.from + reloadPhase(p, now).loaded : w.mag;
    const rounds = Math.min(target - p.mag, p.reserve);
    p.mag += rounds;
    p.reserve -= rounds;
    if (now < p.reloadAt) return;
    p.reloadAt = 0;
    p.loading = undefined;
  }
  const aim = p.triggerAim ?? (w.mode === 'auto' && p.input.fire ? p.input : null);
  if (!p.online || !aim || !p.mag || now < p.fireAt) return;
  p.mag--;
  p.fireAt = now + w.interval;
  const pitch = sightPitch(p, w, now, aim.pitch);
  p.recoil = pitch - aim.pitch + w.rise;
  p.recoilAt = now;
  // Start at the actual eye ray, never in front of intervening cover.
  const horizontal = Math.cos(pitch) * w.speed;
  const shot = {
    id: String(++match.shotSeq), owner: p.id, weapon: w.id, expiresAt: now + 2000,
    x: p.x, y: p.y + EYE, z: p.z,
    vx: -Math.sin(aim.yaw) * horizontal, vy: Math.sin(pitch) * w.speed, vz: -Math.cos(aim.yaw) * horizontal,
  };
  match.shots.push(shot);
  p.stats.shots++;
  match.events.push({ type: 'fire', ...shot });
}

function advance(match, shot, dt, kill) {
  const d = { x: shot.vx * dt, y: (shot.vy - GRAVITY * dt / 2) * dt, z: shot.vz * dt };
  const end = { x: shot.x + d.x, y: shot.y + d.y, z: shot.z + d.z };
  let first = cover(shot, end, match.lift) ?? Infinity, target, statue;
  for (const group of [match.players, match.bodies]) {
    const unbound = group === match.bodies;
    for (const t of group) {
      if (unbound ? t.owner || t.readyAt : !t.body || t.id === shot.owner) continue;
      const hit = bodyHit(shot, d, t, unbound);
      if (hit < first) { first = hit; target = t; statue = unbound; }
    }
  }
  if (first === Infinity) {
    Object.assign(shot, end);
    shot.vy -= GRAVITY * dt;
    return true;
  }
  const event = {
    type: target ? 'hit' : 'impact', owner: shot.owner, id: shot.id, weapon: shot.weapon,
    x: shot.x + first * d.x, y: shot.y + first * d.y, z: shot.z + first * d.z,
  };
  if (target) {
    const damage = Math.min(weapons.get(shot.weapon).damage, target.hp - (statue ? 20 : 0));
    target.hp -= damage;
    Object.assign(event, { target: target.id, statue, damage });
    // The shooter may have moved since firing. Only the incoming path matters.
    if (!statue && target.hp && Math.hypot(shot.vx, shot.vz) > .01) {
      event.incoming = Math.atan2(-shot.vx, shot.vz);
    }
  }
  match.events.push(event);
  if (target && !statue) {
    const shooter = match.players.find(p => p.id === shot.owner);
    if (shooter) shooter.stats.hits++;
    if (!target.hp) {
      const { weapon, mag, reserve, x, z, level } = target;
      if (weapon || reserve) match.drops.push({ id: `drop-${++match.dropSeq}`, weapon,
        rounds: mag + reserve, x, y: dropHeight(target), z, level });
      kill(shooter, target);
    }
  }
  return false;
}

export function combatStep(match, dt, now, kill) {
  if (match.ended) return false;
  for (const rack of match.weapons) if (rack.readyAt && rack.readyAt <= now) rack.readyAt = 0;
  let changed = false;
  for (let i = match.drops.length - 1; i >= 0; i--) {
    const drop = match.drops[i];
    if (!drop.rounds) continue;
    for (const p of match.players) {
      if (p.direct || !takeRounds(match, p, drop)) continue;
      changed = true;
      if (!drop.rounds) break;
    }
    if (!drop.rounds && !drop.weapon) match.drops.splice(i, 1);
  }
  for (const cache of match.ammo) if (resupply(match, cache, now, false)) changed = true;
  for (const kit of match.health) if (resupply(match, kit, now, true)) changed = true;
  for (const p of match.players) if (p.body && p.weapon) fire(match, p, now);
  match.shots = match.shots.filter(shot => shot.expiresAt > now && advance(match, shot, dt, kill));
  return changed;
}
