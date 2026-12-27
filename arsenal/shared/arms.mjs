// The gallery order and the recording directories are stable even when a
// cast is replaced. Times are milliseconds; distances are world metres.
export const EYE = 2.06;
export const GRAVITY = 1.4;
export const AMMO = 15, RESERVE = 120, HEALTH = 30, MAX_HEALTH = 200;
export const WEAPONS = [
  // id, name, floor, x, capacity, damage, interval, empty reload, speed, trigger, rise (rad), return
  ['colt-saa', 'Colt Single Action Army', 0, -4.65, 6, 42, 610, null, 36, 'revolver', .044, 420],
  ['winchester-1873', 'Winchester Model 1873', 0, 4.65, 15, 47, 680, null, 49, 'lever', .032, 370],
  ['colt-m1911', 'Colt M1911', 1, -4.65, 7, 35, 225, 1200, 38, 'semi', .026, 270],
  ['m1-garand', 'M1 Garand', 1, 4.65, 8, 40, 310, 1600, 53, 'semi', .034, 350],
  ['browning-hi-power', 'Browning Hi-Power', 2, -4.65, 13, 26, 180, 1250, 39, 'semi', .019, 210],
  ['lee-enfield-no4', 'Lee-Enfield No. 4', 2, 4.65, 10, 58, 880, null, 56, 'bolt', .048, 510],
  ['sa-r1', 'South African R1', 3, -6.65, 20, 26, 135, 1750, 54, 'auto', .024, 390],
  ['ak-47', 'AK-47', 3, -3.65, 30, 21, 105, 1950, 50, 'auto', .019, 350],
  ['m16a1', 'M16A1', 3, 5.15, 20, 18, 85, 1550, 58, 'auto', .011, 265],
].map(([id, name, level, x, mag, damage, interval, reload, speed, mode, rise, settle]) => ({
  id, name, level, x, y: level * 4.4, z: 26.75, sidearm: level < 3 && x < 0,
  mag, damage, interval, reload, speed, mode, rise, settle,
}));
for (const w of WEAPONS) w.reload ??= reloadPlan(w, 0, w.mag).duration;

// Freeze the stroke count at acceptance. Later cache pickups stay in reserve.
export function reloadPlan(w, from, reserve) {
  const count = Math.min(w.mag - from, reserve);
  if (count <= 0) return;
  let open = 0, close = 0, batch = count, beat = w.reload;
  if (w.mode === 'revolver') {
    open = 360; close = 320; batch = 1; beat = 640;
  } else if (w.mode === 'lever') {
    open = 330; close = from ? 305 : 640; batch = 1; beat = 285;
  } else if (w.mode === 'bolt') {
    open = 420; close = 490; batch = 5; beat = 840;
  } else if (w.id === 'm1-garand') {
    if (from) open = 420; // Withdraw the part-used clip first.
  } else if (from) {
    beat -= w.sidearm ? 180 : w.id === 'ak-47' ? 340 : 220;
  }
  const duration = open + Math.ceil(count / batch) * beat + close;
  return { from, count, batch, open, beat, duration };
}

// The hand seats the load before withdrawing. Never count a stroke twice,
// even when a single simulation step spans several of them after a restart.
export const SEAT = .72;
export function reloadPhase({ loading, reloadAt }, now) {
  const { count, batch, open, beat, duration } = loading;
  const elapsed = now - reloadAt + duration;
  const strokes = Math.ceil(count / batch);
  const progress = Math.max(0, (elapsed - open) / beat);
  const index = Math.min(strokes - 1, Math.floor(progress));
  const phase = Math.min(1, progress - index);
  const size = Math.min(batch, count - index * batch);
  const loaded = index * batch + (elapsed >= open + (index + SEAT) * beat ? size : 0);
  return { elapsed, index, phase, size, loaded, finish: elapsed - open - strokes * beat };
}

// The input remains the player's aim. Apply the same returning offset to
// the server's next shot and the client's sight, never back into mouse input.
export function sightPitch(p, w, now, pitch = p.pitch) {
  const remaining = Math.max(0, 1 - Math.max(0, now - p.recoilAt) / w.settle);
  return Math.min(Math.PI / 2, pitch + (p.recoil ? p.recoil * remaining ** 2 : 0));
}

// Rotate sidearms at the wrist. Stocks take more of the impulse backwards
// and rock out of the sightline while the shooter works a manual action.
export function handling(p, w, now) {
  const age = p.recoil ? Math.max(0, now - p.recoilAt) : Infinity;
  const kick = w.rise * Math.max(0, 1 - age / w.settle) ** 3;
  const phase = (age / w.interval - .18) / .72;
  const manual = w.mode !== 'auto' && w.mode !== 'semi';
  const cycle = manual && phase > 0 && phase < 1 ? Math.sin(Math.PI * phase) ** 2 : 0;
  const dip = p.reloadAt > now ? Math.min(1, (p.reloadAt - now) / 300,
    Math.max(0, (now - p.reloadAt + (p.loading?.duration ?? w.reload)) / 300)) : 0;
  const lift = kick * (w.sidearm ? 5.6 : 1.9) - cycle * (w.mode === 'lever' ? .12 : .045);
  const push = kick * (w.sidearm ? 1.05 : 1.55);
  const roll = kick * (w.sidearm ? 1.8 : .75) + cycle * (w.mode === 'bolt' ? -.28 : .11);
  return { lift, push, roll, dip, cycle };
}
