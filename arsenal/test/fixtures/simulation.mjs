import { think } from '../../server/bots.mjs';
import { act, input, step } from '../../server/match.mjs';

// Legacy opponents drive offline route and combat fixtures only. The live
// server has no decision loop and ships without either strategy module.
export function simulate(match, now) {
  for (const p of match.players) {
    if (!p.bot || !p.online || now - p.inputAt < 95) continue;
    const { controls, action } = think(match, p, now);
    const fire = controls.fire && !p.fireBlocked && p.mag > 0 && !p.reloadAt && now - p.inputAt <= 250;
    input(p, { ...controls, fire, body: p.body, weapon: p.weapon, seq: p.seq + 1 }, now);
    if (action) act(match, p, action, now);
  }
  step(match, now);
}
