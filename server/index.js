import http from 'node:http';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { upgradeWebSocket } from './ws.js';
import { RoomManager } from './rooms.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const PUBLIC_DIR = path.join(ROOT, 'public');
const SHARED_DIR = path.join(ROOT, 'shared');

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
};

const rooms = new RoomManager();

async function serveFile(res, filePath) {
  try {
    const data = await fs.readFile(filePath);
    const ext = path.extname(filePath);
    res.writeHead(200, {
      'Content-Type': MIME_TYPES[ext] || 'application/octet-stream',
      'Cache-Control': 'no-cache',
    });
    res.end(data);
  } catch {
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Not Found');
  }
}

export function createServer() {
  const server = http.createServer(async (req, res) => {
    const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
    const pathname = decodeURIComponent(url.pathname);

    if (pathname === '/api/health') {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ ok: true, rooms: rooms.rooms.size }));
      return;
    }

    // Serve shared ES modules under /shared/
    if (pathname.startsWith('/shared/')) {
      const rel = path.normalize(pathname.slice('/shared/'.length)).replace(/^(\.\.(\/|\\|$))+/, '');
      return serveFile(res, path.join(SHARED_DIR, rel));
    }

    // Serve static frontend files from /public/
    const target = pathname === '/' ? 'index.html' : pathname.slice(1);
    const rel = path.normalize(target).replace(/^(\.\.(\/|\\|$))+/, '');
    return serveFile(res, path.join(PUBLIC_DIR, rel));
  });

  server.on('upgrade', (req, socket) => {
    const ws = upgradeWebSocket(req, socket);
    if (ws) {
      rooms.handleConnection(ws);
    }
  });

  return server;
}

const PORT = Number(process.env.PORT || 3000);
const HOST = process.env.HOST || '0.0.0.0';

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const server = createServer();
  server.listen(PORT, HOST, () => {
    console.log(`Carcassonne Online server running at http://localhost:${PORT}`);
  });
}
