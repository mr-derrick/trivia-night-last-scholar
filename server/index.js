import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import crypto from 'node:crypto';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { WebSocketServer, WebSocket } from 'ws';

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.mp3': 'audio/mpeg',
  '.wav': 'audio/wav',
  '.ogg': 'audio/ogg',
  '.webmanifest': 'application/manifest+json'
};

export function getLanIp() {
  const interfaces = os.networkInterfaces();
  const candidates = [];

  for (const [name, entries] of Object.entries(interfaces)) {
    if (!entries) continue;
    for (const entry of entries) {
      if (entry.family === 'IPv4' && !entry.internal) {
        candidates.push({ name, address: entry.address });
      }
    }
  }

  // Prefer macOS Wi-Fi interface (en0) when available
  const wifi = candidates.find((c) => c.name === 'en0');
  return wifi?.address || candidates[0]?.address || 'localhost';
}

export function createGameServer({
  distDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../dist'),
  port = 3000
} = {}) {
  const resolvedDist = path.resolve(distDir);
  const rooms = new Map();
  let actualPort = port;

  function getRoom(code) {
    let room = rooms.get(code);
    if (!room) {
      room = { host: null, players: new Map() };
      rooms.set(code, room);
    }
    return room;
  }

  function cleanupRoom(code) {
    const room = rooms.get(code);
    if (room && !room.host && room.players.size === 0) {
      rooms.delete(code);
    }
  }

  function safeSend(ws, data) {
    if (ws && ws.readyState === WebSocket.OPEN) {
      ws.send(typeof data === 'string' ? data : JSON.stringify(data));
    }
  }

  const server = http.createServer((req, res) => {
    const urlObj = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);
    let pathname;
    try {
      pathname = decodeURIComponent(urlObj.pathname);
    } catch {
      res.writeHead(400);
      res.end('Bad Request');
      return;
    }

    if (pathname === '/api/network-info') {
      const ip = getLanIp();
      const rawHost = os.hostname().replace(/\.local$/i, '').toLowerCase();
      const localHost = rawHost && rawHost !== 'localhost' ? `${rawHost}.local` : null;
      const body = JSON.stringify({
        app: 'trivia-murder-party-classroom',
        ip,
        port: actualPort,
        url: `http://${ip}:${actualPort}`,
        localUrl: localHost ? `http://${localHost}:${actualPort}` : null
      });
      res.writeHead(200, {
        'Content-Type': 'application/json; charset=utf-8',
        'Cache-Control': 'no-store'
      });
      res.end(body);
      return;
    }

    const relPath = pathname === '/' ? 'index.html' : pathname.replace(/^\/+/, '');
    let filePath = path.resolve(resolvedDist, relPath);

    // Prevent path traversal outside distDir
    if (filePath !== resolvedDist && !filePath.startsWith(resolvedDist + path.sep)) {
      res.writeHead(403);
      res.end('Forbidden');
      return;
    }

    if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
      filePath = path.join(resolvedDist, 'index.html');
    }

    if (!fs.existsSync(filePath)) {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Build not found. Run npm run build first.');
      return;
    }

    const ext = path.extname(filePath).toLowerCase();
    const contentType = MIME_TYPES[ext] || 'application/octet-stream';
    const stat = fs.statSync(filePath);
    res.writeHead(200, {
      'Content-Type': contentType,
      'Content-Length': stat.size,
      'Accept-Ranges': 'bytes'
    });
    fs.createReadStream(filePath).pipe(res);
  });

  const wss = new WebSocketServer({ noServer: true });

  server.on('upgrade', (request, socket, head) => {
    const urlObj = new URL(request.url || '/', `http://${request.headers.host || 'localhost'}`);
    if (urlObj.pathname !== '/ws') {
      socket.destroy();
      return;
    }

    wss.handleUpgrade(request, socket, head, (ws) => {
      wss.emit('connection', ws, urlObj);
    });
  });

  wss.on('connection', (ws, urlObj) => {
    const role = urlObj.searchParams.get('role');
    const roomCode = (urlObj.searchParams.get('room') || '').trim().toUpperCase();

    if (!roomCode || (role !== 'host' && role !== 'player')) {
      ws.close(1008, 'Invalid role or room code');
      return;
    }

    const room = getRoom(roomCode);

    if (role === 'host') {
      if (room.host && room.host !== ws && room.host.readyState === WebSocket.OPEN) {
        room.host.close(1000, 'Replaced by new host connection');
      }
      room.host = ws;

      ws.on('message', (raw) => {
        let msg;
        try {
          msg = JSON.parse(raw.toString());
        } catch {
          return;
        }
        if (msg.broadcast) {
          const serialized = JSON.stringify(msg.payload);
          for (const playerWs of room.players.values()) {
            safeSend(playerWs, serialized);
          }
        } else if (msg.targetConnId) {
          const target = room.players.get(msg.targetConnId);
          safeSend(target, msg.payload);
        }
      });

      ws.on('close', () => {
        if (room.host === ws) {
          room.host = null;
          cleanupRoom(roomCode);
        }
      });
      return;
    }

    // Player connection
    const connId = crypto.randomUUID();
    room.players.set(connId, ws);

    ws.on('message', (raw) => {
      let payload;
      try {
        payload = JSON.parse(raw.toString());
      } catch {
        return;
      }
      if (room.host) {
        safeSend(room.host, {
          type: 'player_message',
          connId,
          payload
        });
      } else {
        safeSend(ws, {
          type: 'join_error',
          message: 'Room not found or teacher has not opened the lobby yet.'
        });
      }
    });

    ws.on('close', () => {
      room.players.delete(connId);
      if (room.host) {
        safeSend(room.host, {
          type: 'player_disconnected',
          connId
        });
      }
      cleanupRoom(roomCode);
    });
  });

  return {
    server,
    wss,
    start() {
      return new Promise((resolve, reject) => {
        server.once('error', reject);
        server.listen(port, '0.0.0.0', () => {
          const addr = server.address();
          actualPort = typeof addr === 'object' && addr ? addr.port : port;
          resolve(actualPort);
        });
      });
    },
    stop() {
      return new Promise((resolve) => {
        for (const client of wss.clients) {
          client.terminate();
        }
        wss.close(() => {
          server.close(() => resolve());
        });
      });
    }
  };
}

const isMain = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;
if (isMain) {
  const startPort = Number(process.env.PORT) || 3456;
  const maxPort = process.env.PORT ? startPort : startPort + 20;

  const tryStart = async (candidatePort) => {
    const gameServer = createGameServer({ port: candidatePort });
    try {
      const boundPort = await gameServer.start();
      fs.writeFileSync('/tmp/trivia-murder-party.port', String(boundPort), 'utf8');
      const ip = getLanIp();
      console.log('');
      console.log('  Trivia Night: Last Scholar (Offline Classroom Server)');
      console.log(`  Teacher Host:  http://localhost:${boundPort}`);
      console.log(`  Students WiFi: http://${ip}:${boundPort}`);
      console.log('');
    } catch (err) {
      if (err.code === 'EADDRINUSE' && candidatePort < maxPort) {
        return tryStart(candidatePort + 1);
      }
      console.error(`Failed to start server on port ${candidatePort}:`, err.message);
      process.exit(1);
    }
  };

  tryStart(startPort);
}
