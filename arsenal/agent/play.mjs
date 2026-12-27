import { closeSync, openSync, writeFileSync } from 'node:fs';
import WebSocket from 'ws';
import { decide, endpoint, metrics, modelConfig, observation } from './model.mjs';

function play() {
  const { BOT_URL, BOT_ID, BOT_KEY, BOT_ROOM, BOT_RECORD } = process.env;
  const url = endpoint(BOT_URL, true), config = modelConfig(), stats = metrics();
  if (!BOT_ID?.trim() || !BOT_KEY?.trim() || !BOT_ROOM?.trim()) throw Error();
  const recording = BOT_RECORD ? openSync(BOT_RECORD, 'wx', 0o600) : undefined;
  const ws = new WebSocket(url, {
    headers: { 'X-Bot-Id': BOT_ID, Authorization: `Bearer ${BOT_KEY}` },
    handshakeTimeout: 10000, maxPayload: 16384, perMessageDeflate: false,
  });
  const idle = setTimeout(() => ws.terminate(), 15000);
  let lastSeq = -1, active, pending;

  ws.on('open', () => ws.send(JSON.stringify({ type: 'join', code: BOT_ROOM })));
  ws.on('error', () => {
    console.error('Bot connection failed. Check the endpoint and credentials.');
    process.exitCode = 1;
  });
  ws.on('close', code => {
    clearTimeout(idle);
    active?.cancel.abort();
    pending = undefined;
    if (recording !== undefined) closeSync(recording);
    if (code !== 1000) {
      console.error(`Bot connection closed (${code}).`);
      process.exitCode = 1;
    }
    if (!active) stats.summary();
  });

  // The server keeps earlier offers open for slow models. A newer observation
  // can invalidate the phase, weapon or individual choice before we reply.
  async function drain() {
    while (pending && ws.readyState === WebSocket.OPEN) {
      const { seq, frame, started } = pending;
      pending = undefined;
      const cancel = new AbortController();
      active = { frame, cancel };
      let decision = await decide(config, frame, started, cancel.signal);
      active = undefined;
      if (cancel.signal.aborted || ws.readyState !== WebSocket.OPEN ||
          (decision.choice && pending && !pending.frame.choices.includes(decision.choice))) {
        decision = { result: 'stale' };
      } else if (decision.choice) {
        ws.send(JSON.stringify({ type: 'choose', seq, choice: decision.choice }));
        decision.result = 'sent';
      }
      stats.log(seq, frame.phase, started, decision);
    }
    if (ws.readyState === WebSocket.CLOSED) stats.summary();
  }

  ws.on('message', (bytes, binary) => {
    const started = performance.now();
    if (binary) return;
    let msg;
    try { msg = JSON.parse(bytes); } catch { return; }
    if (msg?.type === 'error') return stats.log(undefined, undefined, started, { result: 'rejected' });
    if (msg?.type !== 'state' || !Number.isSafeInteger(msg.seq) || msg.seq <= lastSeq) return;
    const seq = lastSeq = msg.seq;
    idle.refresh();
    const frame = observation(msg.observation);
    if (pending) stats.log(pending.seq, pending.frame.phase, pending.started, { result: 'skipped' });
    pending = undefined;
    if (frame && recording !== undefined) {
      try { writeFileSync(recording, JSON.stringify(frame) + '\n'); }
      catch {
        console.error('Observation recording failed.');
        return ws.terminate();
      }
    }
    if (!frame?.choices.length) {
      active?.cancel.abort();
      return stats.log(seq, frame?.phase, started, { result: frame ? 'empty' : 'malformed' });
    }
    pending = { seq, frame, started };
    if (!active) return void drain();
    if (active.frame.phase !== frame.phase || active.frame.weapon !== frame.weapon ||
        !active.frame.choices.some(c => frame.choices.includes(c))) active.cancel.abort();
  });
}

try { play(); } catch {
  console.error('Check BOT_URL, BOT_ID, BOT_KEY, BOT_ROOM, BOT_RECORD, MODEL_URL, MODEL_NAME and BOT_TIMEOUT_MS.');
  process.exitCode = 1;
}
