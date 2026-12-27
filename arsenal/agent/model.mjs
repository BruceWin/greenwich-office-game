import { WEAPONS } from '../shared/arms.mjs';
import { STANDS } from '../shared/world.mjs';

const exhibits = new Set([...WEAPONS, ...STANDS].map(item => item.id));

const prompt = `Play a four-floor gallery deathmatch. A kill scores one point; death makes you a ghost.
Ghost: bind a nearby statue. Unarmed: take a nearby gun. Stick with a reachable target until it becomes unavailable.
Armed: engage exposed rivals, flank a tough fight, break contact when hurt or reloading, seek supplies when low. Without contact, explore other floors. Vary equally good routes and weapons.
Reply with one exact string from choices. No quotes, explanation or formatting.`;

export function endpoint(value, game = false) {
  const url = new URL(value);
  const local = ['127.0.0.1', '[::1]', 'localhost'].includes(url.hostname);
  const allowed = game ? url.protocol === 'wss:' || (local && url.protocol === 'ws:')
    : local && ['http:', 'https:'].includes(url.protocol);
  if (!allowed || url.username || url.password || /[?#]/.test(url.href) ||
      (game && url.pathname !== '/bot')) throw Error();
  if (url.hostname === 'localhost' && ['ws:', 'http:'].includes(url.protocol)) url.hostname = '127.0.0.1';
  return url;
}

export function modelConfig() {
  const { MODEL_NAME: model, MODEL_KEY, MODEL_URL, BOT_TIMEOUT_MS = '850' } = process.env;
  const timeout = Number(BOT_TIMEOUT_MS);
  if (!model?.trim() || !Number.isInteger(timeout) || timeout < 1 || timeout > 5000) throw Error();
  if (MODEL_KEY && MODEL_KEY === process.env.BOT_KEY) throw Error();
  const headers = { 'Content-Type': 'application/json' };
  if (MODEL_KEY) headers.Authorization = `Bearer ${MODEL_KEY}`;
  return { url: endpoint(MODEL_URL), model, headers, timeout };
}

// Only gameplay fields cross the inference and recording boundary, never the envelope.
export function observation(data) {
  if (!['ghost', 'unarmed', 'armed'].includes(data?.phase) || !Array.isArray(data.choices)) return;
  const frame = { phase: data.phase, choices: [...new Set(data.choices)] };
  // Keep the small model's menu bounded without losing movement or combat
  // when several players fall nearby. The assistant API still offers every drop.
  if (frame.choices.length > 26 && Array.isArray(data.room?.drops)) {
    const offered = new Set(frame.choices);
    frame.choices = frame.choices.filter(c => !/^(take|collect):drop-\d+$/.test(c));
    for (const drop of data.room.drops.toSorted((a, b) => a.metres - b.metres)) {
      for (const choice of [`take:${drop.id}`, `collect:${drop.id}`]) {
        if (frame.choices.length < 26 && offered.delete(choice)) frame.choices.push(choice);
      }
    }
  }
  if (frame.choices.length > 26 || !frame.choices.every(c => typeof c === 'string' && /^[a-z0-9:_-]{1,64}$/.test(c))) return;
  for (const key of ['floor', 'hp', 'mag', 'reserve']) {
    if (Number.isFinite(data[key])) frame[key] = data[key];
  }
  if (typeof data.reloading === 'boolean') frame.reloading = data.reloading;
  if (exhibits.has(data.weapon)) frame.weapon = data.weapon;
  for (const key of ['contact', 'supply']) {
    const item = data[key];
    if (Number.isFinite(item?.metres) && ['ahead', 'left', 'right'].includes(item.direction)) {
      frame[key] = { metres: item.metres, direction: item.direction };
    }
  }
  if (data.floors) frame.floors = Object.fromEntries(Object.entries(data.floors)
    .filter(([id, floor]) => exhibits.has(id) && Number.isInteger(floor)));
  if (Array.isArray(data.visible)) frame.visible = data.visible.filter(id => exhibits.has(id));
  const json = JSON.stringify(frame);
  const { BOT_ROOM, BOT_KEY } = process.env;
  if ((BOT_ROOM && json.toUpperCase().includes(BOT_ROOM.trim().toUpperCase())) ||
      (BOT_KEY && json.includes(BOT_KEY))) return;
  return frame;
}

export async function decide(config, frame, started, cancel) {
  const remaining = Math.ceil(config.timeout - (performance.now() - started));
  if (remaining <= 0) return { result: 'timeout' };
  const deadline = AbortSignal.timeout(remaining);
  const signal = cancel ? AbortSignal.any([cancel, deadline]) : deadline;
  try {
    const response = await fetch(config.url, {
      method: 'POST', headers: config.headers, signal, redirect: 'error',
      body: JSON.stringify({ model: config.model, temperature: 0, max_tokens: 16, stream: false,
        structured_outputs: { choice: frame.choices }, chat_template_kwargs: { enable_thinking: false },
        messages: [{ role: 'system', content: prompt }, { role: 'user', content: JSON.stringify(frame) }] }),
    });
    if (!response.ok) {
      await response.body?.cancel();
      return { result: 'http', status: response.status };
    }
    const chunks = [];
    let bytes = 0;
    for await (const chunk of response.body) {
      bytes += chunk.length;
      if (bytes > 16384) return { result: 'invalid' };
      chunks.push(chunk);
    }
    const content = JSON.parse(Buffer.concat(chunks))?.choices?.[0]?.message?.content;
    const choice = typeof content === 'string' && content.trim();
    if (performance.now() - started >= config.timeout) return { result: 'timeout' };
    return frame.choices.includes(choice) ? { result: 'valid', choice } : { result: 'invalid' };
  } catch (error) {
    if (cancel?.aborted) return { result: 'stale' };
    if (deadline.aborted) return { result: 'timeout' };
    return { result: error instanceof SyntaxError ? 'invalid' : 'network' };
  }
}

export function metrics() {
  const counts = {}, times = [];
  return {
    log(seq, phase, started, decision) {
      const ms = Math.round(performance.now() - started);
      counts[decision.result] = (counts[decision.result] ?? 0) + 1;
      if (decision.choice) times.push(ms);
      console.log(JSON.stringify({ seq, phase, ms, ...decision }));
    },
    summary() {
      times.sort((a, b) => a - b);
      const percentile = p => times[Math.ceil(times.length * p) - 1] ?? null;
      console.log(JSON.stringify({ counts, p50Ms: percentile(.5), p95Ms: percentile(.95) }));
    },
  };
}
