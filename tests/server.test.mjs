import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import os from 'node:os';
import fs from 'node:fs';
import { WebSocket } from 'ws';
import { createGameServer, getLanIp } from '../server/index.js';

function createTempDist() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'tmp-dist-'));
  fs.writeFileSync(path.join(dir, 'index.html'), '<!doctype html><html><body>OK</body></html>');
  return dir;
}

function waitForOpen(ws) {
  return new Promise((resolve, reject) => {
    if (ws.readyState === WebSocket.OPEN) return resolve();
    ws.once('open', resolve);
    ws.once('error', reject);
  });
}

function nextMessage(ws) {
  return new Promise((resolve, reject) => {
    ws.once('message', (data) => resolve(JSON.parse(data.toString())));
    ws.once('error', reject);
  });
}

test('getLanIp returns a non-empty string', () => {
  const ip = getLanIp();
  assert.equal(typeof ip, 'string');
  assert.ok(ip.length > 0);
});

test('GET /api/network-info returns ip, port, and url', async () => {
  const distDir = createTempDist();
  const srv = createGameServer({ distDir, port: 0 });
  const port = await srv.start();

  try {
    const res = await fetch(`http://127.0.0.1:${port}/api/network-info`);
    assert.equal(res.status, 200);
    const data = await res.json();
    assert.equal(data.app, 'trivia-murder-party-classroom');
    assert.equal(typeof data.ip, 'string');
    assert.equal(data.port, port);
    assert.ok(data.url.startsWith('http://'));
  } finally {
    await srv.stop();
    fs.rmSync(distDir, { recursive: true, force: true });
  }
});

test('WebSocket relay handles host + 40 players, direct reply, broadcast, and disconnect', async () => {
  const distDir = createTempDist();
  const srv = createGameServer({ distDir, port: 0 });
  const port = await srv.start();

  const hostWs = new WebSocket(`ws://127.0.0.1:${port}/ws?role=host&room=TEST`);
  const players = [];

  try {
    await waitForOpen(hostWs);

    // Connect 40 students simultaneously
    for (let i = 0; i < 40; i++) {
      const p = new WebSocket(`ws://127.0.0.1:${port}/ws?role=player&room=TEST`);
      players.push(p);
    }
    await Promise.all(players.map(waitForOpen));

    // Player 0 sends join_player -> Host receives player_message with connId
    const hostMsgPromise = nextMessage(hostWs);
    players[0].send(JSON.stringify({ type: 'join_player', roomCode: 'TEST', name: 'Student 1' }));
    const hostMsg = await hostMsgPromise;
    assert.equal(hostMsg.type, 'player_message');
    assert.equal(typeof hostMsg.connId, 'string');
    assert.equal(hostMsg.payload.name, 'Student 1');

    // Host replies directly to targetConnId -> only Player 0 receives it
    const p0Reply = nextMessage(players[0]);
    hostWs.send(JSON.stringify({
      targetConnId: hostMsg.connId,
      payload: { type: 'joined', playerId: 'p-1' }
    }));
    const joined = await p0Reply;
    assert.deepEqual(joined, { type: 'joined', playerId: 'p-1' });

    // Host broadcasts state -> all 40 players receive it
    const allReceive = Promise.all(players.map((p) => nextMessage(p)));
    hostWs.send(JSON.stringify({
      broadcast: true,
      payload: { type: 'state', state: { phase: 'LOBBY', count: 40 } }
    }));
    const states = await allReceive;
    assert.equal(states.length, 40);
    assert.equal(states[39].state.count, 40);

    // Player 0 disconnects -> Host receives player_disconnected
    const dcPromise = nextMessage(hostWs);
    players[0].close();
    const dcMsg = await dcPromise;
    assert.equal(dcMsg.type, 'player_disconnected');
    assert.equal(dcMsg.connId, hostMsg.connId);
  } finally {
    hostWs.close();
    players.forEach((p) => p.close());
    await srv.stop();
    fs.rmSync(distDir, { recursive: true, force: true });
  }
});
