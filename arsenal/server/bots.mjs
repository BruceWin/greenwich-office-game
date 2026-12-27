import { EYE, GRAVITY, MAX_HEALTH, RESERVE, WEAPONS, sightPitch } from '../shared/arms.mjs';
import { canTake, canTakeDrop, cover, move, STANDS } from '../shared/world.mjs';
import { steer } from './navigation.mjs';

// Never serialize intentions, target observations or random state onto a player.
const memories = new WeakMap();
const intentions = new WeakMap();
const support = new WeakMap();
const guns = new Map(WEAPONS.map(w => [w.id, w]));
const clamp = (n, lo, hi) => Math.max(lo, Math.min(hi, n));
const angle = n => Math.atan2(Math.sin(n), Math.cos(n));
const distance = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const travel = (p, g) => distance(p, g) + Math.abs(p.level - g.level) * 24;
const patrols = [[0, 20], [-7, 24], [7, 25], [0, 27], [0, 9], [0, 0], [0, -8]];

// Only change decisions, never projectile stats or movement physics. Timings
// are in ms; error and strafe are lateral distances in metres.
const skills = {
  easy:   { reaction: 1550, error: .78, lead: .10, strafe: .8, pause: 650, burst: .4, pursuit: 800 },
  normal: { reaction: 980, error: .43, lead: .32, strafe: 1.15, pause: 300, burst: .7, pursuit: 1500 },
  hard:   { reaction: 520, error: .15, lead: .55, strafe: 1.5, pause: 0, burst: 1, pursuit: 2400 },
};

function random(m) {
  m.seed = (Math.imul(m.seed, 1664525) + 1013904223) >>> 0;
  return m.seed / 4294967296;
}

function memory(p, now) {
  let m = memories.get(p);
  if (!m) {
    let seed = 2166136261;
    for (const c of String(p.id)) seed = Math.imul(seed ^ c.charCodeAt(0), 16777619) >>> 0;
    m = { seed, body: undefined, weapon: undefined, yaw: p.yaw, pitch: p.pitch, at: now,
      unavailable: new Map(), caches: new Map(), patrolIndex: seed % patrols.length, visits: 0 };
    memories.set(p, m);
  }
  return m;
}

function movement(controls, v, run = true) {
  const c = Math.cos(controls.yaw), s = Math.sin(controls.yaw);
  controls.right = clamp(c * v.x - s * v.z, -1, 1);
  controls.forward = clamp(-s * v.x - c * v.z, -1, 1);
  controls.run = run;
}

function visible(p, t, yaw, lift) {
  // The client selects a floor. Conservatively omit even the adjacent stair
  // actors it can sometimes draw, and never use ghosts as combat targets.
  if (t === p || !t.body || t.hp <= 0 || t.level !== p.level) return false;
  const dx = t.x - p.x, dz = t.z - p.z, d = Math.hypot(dx, dz);
  if (d > 25 || Math.abs(angle(Math.atan2(-dx, -dz) - yaw)) > 1.05) return false;
  return clearSight(p, t, lift);
}

function clearSight(p, t, lift) {
  const eye = { x: p.x, y: p.y + EYE, z: p.z };
  return cover(eye, { x: t.x, y: t.y + 1.5, z: t.z }, lift) === null;
}

function closestVisible(match, p, yaw, tracked) {
  let nearest, best = Infinity;
  const allyId = support.get(p);
  for (const t of match.players) {
    if (t.id === allyId || !visible(p, t, yaw, match.lift)) continue;
    const score = distance(p, t) - (tracked === t.id ? 4 : 0);
    if (score < best) { best = score; nearest = t; }
  }
  return nearest;
}

function observe(match, p, m, now, skill) {
  if (now < m.scanAt) return;
  m.scanAt = now + 180;
  const nearest = closestVisible(match, p, m.yaw, m.target?.id);
  if (!nearest) return;
  if (m.target?.id !== nearest.id || now - m.seenAt > 550) {
    // Allow one more observation to line up the first shot on a new track.
    m.reactAt = now + skill.reaction + random(m) * 330;
    m.aimAt = now;
    // Vary aim across rooms without changing the opening race for statues.
    m.aim ??= { seed: m.seed ^ parseInt(match.code, 36) };
  }
  // Copy only a visible observation. Pursuit cannot read subsequent hidden
  // movement, death, floor changes, velocity or health from the live target.
  m.target = { id: nearest.id, x: nearest.x, y: nearest.y, z: nearest.z,
    level: nearest.level, vx: nearest.vx ?? 0, vz: nearest.vz ?? 0 };
  m.seenAt = now;
}

function inspect(p, q, yaw, lift, height = 2.15) {
  if (q.level !== p.level || distance(p, q) > 10) return false;
  if (Math.abs(angle(Math.atan2(p.x - q.x, p.z - q.z) - yaw)) > 1.2) return false;
  return cover({ x: p.x, y: p.y + (p.body ? EYE : 1.25), z: p.z },
    { x: q.x, y: q.y + height, z: q.z }, lift) === null;
}

// Unlike fixed displays, loose gear has no known location before we see it.
function nearerDrop(match, p, yaw, part, alternative) {
  let nearest;
  let best = alternative ? travel(p, alternative) : Infinity;
  for (const q of match.drops ?? []) {
    if (q.level !== p.level || !q[part]) continue;
    const d = distance(p, q);
    if (d >= best || !inspect(p, q, yaw, match.lift, .25)) continue;
    nearest = q;
    best = d;
  }
  return nearest;
}

function bearing(p, q) {
  const turn = angle(Math.atan2(p.x - q.x, p.z - q.z) - p.yaw);
  return { metres: Math.round(distance(p, q)), direction: Math.abs(turn) < .25 ? 'ahead' : turn > 0 ? 'left' : 'right' };
}

// Probe a short straight lane on a copy, using the same body clearance as a
// human. Never turn an advance into a detour around a wall or a lift ride.
function lane(p, yaw) {
  const goal = { level: p.level, x: p.x - 3 * Math.sin(yaw), z: p.z - 3 * Math.cos(yaw), radius: .3 };
  const probe = { ...p, vx: 0, vz: 0 };
  move(probe, { yaw, forward: 1, run: true }, .92);
  if (probe.level === p.level && Math.abs(probe.y - p.y) < .01 && distance(probe, goal) < .1) return goal;
}

// Build both the public menu and its private, fixed destinations from the
// current view. Polling must not advance the bot's scans, RNG or reaction time.
function menu(match, p, now) {
  const phase = !p.body ? 'ghost' : !p.weapon ? 'unarmed' : 'armed';
  const view = { phase, floor: p.level };
  const plans = new Map();
  if (!p.bot || !p.online || !match.players.includes(p) || match.ended || !Number.isFinite(now) || now >= match.endsAt) {
    return { view, plans };
  }
  const m = memories.get(p);
  if (phase !== 'armed') {
    view.floors = {};
    view.visible = [];
    const ghost = phase === 'ghost';
    const exhibits = ghost ? STANDS : WEAPONS;
    for (const q of [...exhibits].sort((a, b) => travel(p, a) - travel(p, b))) {
      if (q.level !== p.level) continue;
      view.floors[q.id] = q.level;
      const item = (ghost ? match.bodies : match.weapons).find(r => r.id === q.id);
      if (!item || item.owner || item.readyAt > now || item.hp === 0) continue;
      if (inspect(p, q, p.yaw, match.lift)) view.visible.push(q.id);
      plans.set(`${ghost ? 'bind' : 'take'}:${q.id}`, { id: q.id });
    }
    if (ghost) {
      for (let level = 0; level < 4; level++) {
        if (level !== p.level) plans.set(`fly:${level}`, { flight: level });
      }
      return { view, plans };
    }
  }
  view.hp = p.hp;
  for (const [items, needed] of [[match.ammo, p.reserve < RESERVE], [match.health, p.hp < MAX_HEALTH]]) {
    if (!needed) continue;
    for (const q of items) {
      if (q.level === p.level && !q.readyAt) plans.set(`collect:${q.id}`, { supply: q, goal: { x: q.x, z: q.z, level: q.level, radius: .45 } });
    }
  }
  for (const drop of match.drops ?? []) {
    if (drop.level !== p.level) continue;
    if (drop.weapon && drop.weapon !== p.weapon && !p.reloadAt) plans.set(`take:${drop.id}`, { drop, take: true });
    if (drop.rounds > 0 && p.reserve < RESERVE) plans.set(`collect:${drop.id}`, { drop, goal: drop });
  }
  const target = closestVisible(match, p, p.yaw, m?.target?.id);
  if (target) view.contact = { ...bearing(p, target), id: target.id, name: target.name };
  const grounded = !p.jumps && !p.jumpHeld && Math.abs(p.y - p.level * 4.4) < .01 &&
    Math.abs(p.z - 12) > .5 && !(p.z < 15.5 && p.z > 12 && Math.abs(p.x + 9) < 2.52);
  if (phase === 'armed') {
    Object.assign(view, { weapon: p.weapon, mag: p.mag, reserve: p.reserve, reloading: !!p.reloadAt });
    const cache = match.ammo.find(q => inspect(p, q, p.yaw, match.lift, .4) && q.readyAt <= now);
    const supply = nearerDrop(match, p, p.yaw, 'rounds', cache) ?? cache;
    if (supply) view.supply = bearing(p, supply);
    if (target && (p.mag || p.reserve)) plans.set('engage');
    if (p.reserve < RESERVE) plans.set('seek-supplies', { rounds: p.mag + p.reserve });
    for (let level = 0; level < 4; level++) plans.set(`patrol:${level}`, { level });
    if (grounded) {
      const goal = lane(p, p.yaw);
      if (goal) plans.set('advance:3m', { goal });
      plans.set('jump');
    }
  }
  if (target && grounded) {
    const yaw = Math.atan2(p.x - target.x, p.z - target.z);
    const left = lane(p, yaw + Math.PI / 2), right = lane(p, yaw - Math.PI / 2);
    const away = lane(p, yaw + Math.PI) ?? left ?? right;
    if (away) plans.set('break-contact', { goal: away });
    if (p.weapon && left) plans.set('flank-left', { goal: left });
    if (p.weapon && right) plans.set('flank-right', { goal: right });
  }
  return { view, plans };
}

export function observeBot(match, p, now) {
  const { view, plans } = menu(match, p, now);
  return { ...view, choices: [...plans.keys()] };
}

function currentIntent(match, p, now) {
  const intent = intentions.get(p);
  if (!intent) return;
  // connect() replaces input and resets seq even if a displaced ghost returns
  // between decisions with the same player object, body and weapon.
  if (intent.match !== match || intent.body !== p.body || intent.weapon !== p.weapon ||
      (p.seq === -1 && intent.input !== p.input) || now < intent.start || now >= intent.until ||
      (intent.supply && (intent.supply.readyAt || intent.supply.level !== p.level)) ||
      (intent.drop && (intent.drop.level !== p.level || !match.drops?.includes(intent.drop) ||
        (intent.take ? !intent.drop.weapon : !intent.drop.rounds || p.reserve >= RESERVE))) ||
      (intent.id && memories.get(p)?.unavailable.get(intent.id) > now) ||
      (intent.choice === 'seek-supplies' && p.mag + p.reserve > intent.rounds)) {
    clearBot(p);
    return;
  }
  return intent;
}

export function directBot(match, p, choice, now) {
  const { plans } = menu(match, p, now);
  if (!plans.has(choice)) return false;
  const plan = plans.get(choice);
  if (plan?.id) memories.get(p)?.unavailable.delete(plan.id);
  if (plan?.level !== undefined) {
    // Renew the current leg. Reversing at every new observation would trap
    // a patrolling bot on opposite sides of the office door.
    const previous = currentIntent(match, p, now);
    const { level } = plan;
    const z = level === p.level && p.z > 12 ? 0 : 20;
    plan.goal = previous?.choice === choice && (p.level !== level || distance(p, previous.goal) > 1)
      ? previous.goal : { x: 0, z, level };
  }
  const duration = choice === 'jump' ? 300 : choice === 'advance:3m' || choice === 'break-contact' ? 2000 : 5000;
  intentions.set(p, { ...plan, choice, match, body: p.body, weapon: p.weapon,
    input: p.input, start: now, until: now + duration });
  return true;
}

export function clearBot(p) {
  intentions.delete(p);
}

// A room owns its player objects. The controller resolves the public id in
// that room and clears the order on detach. A new body is still the same seat.
export function supportBot(p, allyId) {
  if (!p.bot || (allyId !== null && (!allyId || typeof allyId !== 'string' || allyId === p.id))) return false;
  if (allyId === null) support.delete(p);
  else {
    support.set(p, allyId);
    const m = memories.get(p);
    if (m?.target?.id === allyId) {
      m.target = null;
      m.scanAt = 0;
    }
  }
  return true;
}

function blocksFire(p, ally, yaw, speed) {
  // Allow for a crossing during flight and the next input tick.
  const dx = ally.x - p.x, dz = ally.z - p.z;
  const s = Math.sin(yaw), c = Math.cos(yaw);
  const along = -dx * s - dz * c;
  if (along < 0) return false;
  const side = dx * c - dz * s;
  const drift = ((ally.vx ?? 0) * c - (ally.vz ?? 0) * s) * (along / speed + .1);
  return Math.abs(side) < .85 + Math.max(0, -Math.sign(side) * drift);
}

function resources(match, p, m, now) {
  if (now < (m.resourceAt ?? 0)) return;
  m.resourceAt = now + 350;
  for (const q of [...match.bodies, ...match.weapons]) {
    if (!inspect(p, q, m.yaw, match.lift)) continue;
    if (q.owner || q.readyAt > now || q.hp === 0) m.unavailable.set(q.id, now + 5000);
    else m.unavailable.delete(q.id);
  }
  for (const q of match.ammo) {
    if (!inspect(p, q, m.yaw, match.lift)) continue;
    if (q.readyAt > now) m.caches.delete(q.id);
    else m.caches.set(q.id, { x: q.x, y: q.y, z: q.z, level: q.level, seenAt: now });
  }
}

function ghost(p, m, controls, now, statue) {
  // Static exhibit locations are known; remote ownership/cooldowns are not.
  const free = STANDS.filter(b => !(m.unavailable.get(b.id) > now));
  let goal = free.find(b => b.id === statue);
  if (!goal) {
    let best = Infinity;
    for (const b of free) {
      const score = Math.hypot(p.x - b.x, p.y - b.y - 1, p.z - b.z);
      if (score < best) { best = score; goal = b; }
    }
    m.statue = goal?.id;
  }
  if (!goal) return;
  const dx = goal.x - p.x, dy = goal.y + 1 - p.y, dz = goal.z - p.z;
  const d = Math.hypot(dx, dy, dz);
  controls.yaw = m.yaw = Math.atan2(-dx, -dz);
  controls.pitch = m.pitch = 0;
  // Proportional arrival avoids overshooting a statue at ghost flight speed.
  const scale = Math.max(2, d);
  movement(controls, { x: dx / scale, z: dz / scale }, false);
  controls.up = dy / scale;
  if (d < 2.3 && now >= m.bindAt) return { type: 'bind', id: goal.id };
}

export function think(match, p, now) {
  const m = memory(p, now);
  const dt = clamp((now - m.at) / 1000, .01, .2);
  const gap = now - m.at > 250;
  m.at = now;
  const controls = { forward: 0, right: 0, up: 0, run: false, jump: false,
    yaw: m.yaw, pitch: m.pitch, fire: false };
  if (!p.online || !p.bot || match.ended || now >= match.endsAt) {
    clearBot(p);
    return { controls };
  }

  const changed = m.body !== p.body || m.weapon !== p.weapon;
  if (m.body !== p.body) {
    m.target = m.goal = m.rack = m.statue = null;
    m.scanAt = 0;
    m.bindAt = now + 900 + random(m) * 700;
    m.yaw = p.yaw;
    m.pitch = p.pitch;
    controls.yaw = m.yaw;
    controls.pitch = m.pitch;
  }
  m.body = p.body;
  m.weapon = p.weapon;
  if (changed || gap) {
    m.trigger = false;
    m.nextShot = now + 180;
    m.burstEnd = 0;
  }
  resources(match, p, m, now);
  const intent = currentIntent(match, p, now);
  if (!p.body && intent?.flight !== undefined) {
    // Pause on arrival so the next state can offer the local statues.
    controls.up = clamp((intent.flight * 4.4 + 1 - p.y) / 2, -1, 1);
    return { controls };
  }
  if (!p.body) return { controls, action: ghost(p, m, controls, now, intent?.id ?? m.statue) };

  const choice = intent?.choice;
  if (choice === 'jump') {
    controls.jump = true;
    clearBot(p);
  }

  // Rooms saved before hosts could select a difficulty retain their old play.
  const skill = skills[match.difficulty ?? 'hard'];
  observe(match, p, m, now, skill);
  if (m.target && now - m.seenAt > skill.pursuit) m.target = null;
  const target = choice === 'break-contact' ? null : m.target;
  const fresh = target && now - m.seenAt < 220;
  const w = guns.get(p.weapon);
  const dry = w && p.mag === 0 && p.reserve === 0;
  const seeking = dry || choice === 'seek-supplies';
  // Remember allegiance, never track a teammate on a different floor.
  const allyId = support.get(p);
  const ally = allyId && match.players.find(t => t.id === allyId && t.level === p.level && (t.online || t.body));
  // Escort takes precedence over roaming, but honour a short move, retreat
  // or supply run. None of these choices cancel the friendly-fire check.
  const escort = ally && w && !seeking && (!intent?.goal || intent.level !== undefined);
  const nearby = escort && distance(p, ally) <= 4 && clearSight(p, ally, match.lift);
  if (!seeking) m.search = null;
  let goal = intent?.goal, action;
  let take = intent?.take && intent.drop;
  if (!w && !goal && !take) {
    let rack = WEAPONS.find(r => r.id === (intent?.id ?? m.rack) && !(m.unavailable.get(r.id) > now));
    if (!rack) {
      let best = Infinity;
      for (const r of WEAPONS) {
        if (m.unavailable.get(r.id) > now) continue;
        const score = travel(p, r) + (WEAPONS.findIndex(w => w.id === r.id) + m.seed % 3) % 3;
        if (score < best) { best = score; rack = r; }
      }
      m.rack = rack?.id;
    }
    if (!intent?.id) take = nearerDrop(match, p, m.yaw, 'weapon', rack);
    if (rack && !take) {
      goal = { ...rack, radius: 1.4 };
      if (canTake(p, { ...rack, readyAt: 0 }, now)) action = { type: 'pickup', id: rack.id };
    }
  }
  if (take) {
    goal = take;
    if (canTakeDrop(p, take, match.lift)) action = { type: 'pickup', id: take.id };
  } else if (w) {
    // Only an explicit order swaps guns. Loose rounds work with any weapon.
    const needAmmo = p.reserve < (fresh && p.mag ? 1 : 15);
    const engage = choice === 'engage' && target && !dry;
    if (escort) {
      if (nearby && distance(p, ally) < 2) {
        const away = Math.atan2(p.x - ally.x, p.z - ally.z);
        goal = { x: ally.x + 3 * Math.sin(away), z: ally.z + 3 * Math.cos(away), level: p.level };
      } else if (nearby) {
        goal = { x: ally.x, z: ally.z, level: ally.level, radius: 3.5 };
      } else {
        // A broad arrival radius could stop on the wrong side of the glass.
        goal = { x: Math.round(ally.x), z: Math.round(ally.z), level: ally.level, radius: 1 };
      }
    }
    if (!goal && !engage && (seeking || needAmmo)) {
      let best = Infinity;
      for (const [id, cache] of m.caches) {
        if (now - cache.seenAt > 15000 || cache.level !== p.level) continue;
        const score = distance(p, cache);
        // Supplies collect automatically within 1.1 m. Once inside that
        // range, there's no reason to wait for an unseen replacement.
        if (score <= .9) { m.caches.delete(id); continue; }
        if (score < best) { best = score; goal = { ...cache, radius: .45 }; }
      }
      goal = nearerDrop(match, p, m.yaw, 'rounds', goal) ?? goal;
    }
    // Each room has a supply. Sweep across this one until we actually see
    // it, rather than following a distant patrol or guessing its next spawn.
    if (seeking && !goal) {
      if (!m.search || m.search.level !== p.level || distance(p, m.search) < 1) {
        m.search = { x: p.x > 0 ? -7 : 7, z: p.z < 12 ? 0 : 24, level: p.level };
      }
      goal = m.search;
    }
    if (!p.reloadAt && p.reserve > 0 && (p.mag === 0 || (!fresh && p.mag <= w.mag / 2))) {
      action = { type: 'reload' };
    }
    if (!goal && target && !dry) {
      const d = distance(p, target);
      // Only route toward the last observation. At fighting distance hold
      // a lane; bounded strafes still use navigation's collision handling.
      if (engage && fresh) {
        // Close to firing range and hold the lane instead of strafing.
        goal = { x: Math.round(target.x), z: Math.round(target.z), level: target.level, radius: 5 };
      } else if (!fresh || d > 10) {
        goal = { x: Math.round(target.x / 2) * 2, z: Math.round(target.z / 2) * 2,
          level: target.level, radius: fresh ? 7 : 1.5 };
      } else {
        if (now >= (m.strafeAt ?? 0)) {
          m.strafeAt = now + 1200 + skill.pause;
          m.side = random(m) < .5 ? -1 : 1;
          m.combatGoal = d < 4 ? { x: p.x + (p.x - target.x) * .7,
            z: p.z + (p.z - target.z) * .7, level: p.level } : {
            x: p.x + (target.z - p.z) / d * m.side * skill.strafe,
            z: p.z - (target.x - p.x) / d * m.side * skill.strafe, level: p.level, radius: .4 };
        }
        goal = m.combatGoal;
      }
    }
  }
  if (!goal) {
    if (!m.goal || now >= m.patrolAt || (p.level === m.goal.level && distance(p, m.goal) < 1)) {
      // Visit another floor after a sweep. Pick from all other floors, not
      // just the ground floor, without consulting unseen player positions.
      const [x, z] = patrols[m.patrolIndex++ % patrols.length];
      const level = ++m.visits % patrols.length === 0 ?
        (p.level + 1 + Math.floor(random(m) * 3)) % 4 : p.level;
      m.goal = { x, z, level };
      m.patrolAt = now + (level === p.level ? 12000 : 45000);
    }
    goal = m.goal;
  }
  const v = steer(p, goal, now);
  let desiredYaw = Math.hypot(v.x, v.z) > .05 ? Math.atan2(-v.x, -v.z) : m.yaw + .35 * dt;
  let desiredPitch = 0;
  if (target && w && !dry) {
    const d = distance(p, target), flight = Math.min(.45, d / w.speed);
    // Deliberately imperfect lead and aim, sampled slowly rather than jittered
    // every frame. Recoil is added by combat; compensate its current offset once.
    if (now >= (m.aimAt ?? 0)) {
      m.aimAt = now + 350;
      // Angle alone makes nearby targets almost impossible to miss. Let
      // the initial lateral error taper off as we track the target.
      const liningUp = clamp(1 - (now - m.reactAt) / 4000, 0, 1);
      const spread = .0325 + Math.atan2(skill.error + .5 * liningUp, Math.max(3, d));
      m.errorYaw = (random(m.aim) * 2 - 1) * spread;
      m.errorPitch = (random(m.aim) - .5) * .045;
    }
    const lead = fresh ? flight * skill.lead : 0;
    desiredYaw = Math.atan2(-(target.x + target.vx * lead - p.x), -(target.z + target.vz * lead - p.z)) + m.errorYaw;
    desiredPitch = Math.atan2(target.y + 1.5 - p.y - EYE + GRAVITY * flight * flight / 2, Math.max(.1, d)) + m.errorPitch;
    desiredPitch -= sightPitch(p, w, now) - p.pitch;
  } else if (nearby) {
    desiredYaw = Math.atan2(p.x - ally.x, p.z - ally.z) + .4 * Math.sin(now / 900);
  }
  m.yaw = angle(m.yaw + clamp(angle(desiredYaw - m.yaw), -2.7 * dt, 2.7 * dt));
  m.pitch += clamp(desiredPitch - m.pitch, -1.8 * dt, 1.8 * dt);
  controls.yaw = m.yaw;
  controls.pitch = clamp(m.pitch, -1.45, 1.45);
  // Walk through a search turn so we look down the lane before sprinting past it.
  const turning = goal === m.search && Math.abs(angle(desiredYaw - m.yaw)) > .5;
  movement(controls, v, !turning && (!fresh || !w || !!p.reloadAt || p.mag === 0));

  let ready = w && fresh && now >= m.reactAt && !changed && !gap && !action &&
    !p.reloadAt && !p.fireBlocked && p.mag > 0 && now >= p.fireAt &&
    Math.abs(angle(desiredYaw - m.yaw)) < .10 && Math.abs(desiredPitch - m.pitch) < .10;
  if (ready && allyId) {
    // Recheck cover between scans. Protect both the intended lane and the
    // actual muzzle direction, including the bot's aim error.
    const blocked = ally?.body && (blocksFire(p, ally, m.yaw, w.speed) ||
      blocksFire(p, ally, Math.atan2(p.x - target.x, p.z - target.z), w.speed));
    ready = !blocked && match.players.some(t => t.id === target.id && visible(p, t, m.yaw, match.lift));
  }
  if (ready && now >= m.nextShot) {
    if (w.mode === 'auto') {
      if (!m.burstEnd) m.burstEnd = now + 300 * skill.burst + random(m) * 400 * skill.burst;
      controls.fire = now < m.burstEnd;
      if (!controls.fire) { m.burstEnd = 0; m.nextShot = now + 300 + skill.pause + random(m) * 400; }
    } else if (!m.trigger) {
      controls.fire = true;
      m.nextShot = now + w.interval + 80 + skill.pause + random(m) * 160;
    }
  }
  // A false decision is a genuine release, including on every manual-shot
  // cooldown, new body/gun, empty chamber and reload boundary.
  m.trigger = controls.fire;
  return { controls, action };
}
