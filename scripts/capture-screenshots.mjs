#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import { spawn } from 'node:child_process';

const ROOT = path.resolve(import.meta.dirname, '..');
const OUT_DIR = path.join(ROOT, 'docs', 'play-store', 'assets', 'screenshots');
const CHROME = '/usr/bin/google-chrome';

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.json': 'application/json',
  '.webp': 'image/webp'
};

const APPS = ['blokemons', 'outbreakprotocol', 'apexshift', 'abyssalrift'];

function startStaticServer(rootDir) {
  return new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      const reqUrl = new URL(req.url || '/', 'http://127.0.0.1');
      let relPath = decodeURIComponent(reqUrl.pathname);
      if (relPath === '/' || !relPath) relPath = '/index.html';
      const filePath = path.join(rootDir, path.normalize(relPath).replace(/^(\.\.(\/|\\|$))+/, ''));
      if (!filePath.startsWith(rootDir) || !fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
        res.writeHead(404);
        res.end('Not found');
        return;
      }
      const ext = path.extname(filePath).toLowerCase();
      res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream' });
      fs.createReadStream(filePath).pipe(res);
    });
    server.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      resolve({ server, port: addr.port });
    });
  });
}

function runChrome(args, timeoutMs = 45000) {
  return new Promise((resolve, reject) => {
    const child = spawn(CHROME, args, { stdio: ['ignore', 'ignore', 'pipe'] });
    let stderr = '';
    child.stderr.on('data', (chunk) => {
      if (stderr.length < 4096) stderr += chunk.toString('utf8');
    });
    const timer = setTimeout(() => {
      child.kill('SIGKILL');
      reject(new Error(`Chrome timed out after ${timeoutMs}ms\n${stderr}`));
    }, timeoutMs);
    child.on('error', (err) => {
      clearTimeout(timer);
      reject(err);
    });
    child.on('close', (code) => {
      clearTimeout(timer);
      if (code === 0) resolve();
      else reject(new Error(`Chrome exited with code ${code}\n${stderr}`));
    });
  });
}

async function main() {
  fs.mkdirSync(OUT_DIR, { recursive: true });
  const results = [];
  for (const app of APPS) {
    const assetsDir = path.join(ROOT, 'android', app, 'assets');
    const outPath = path.join(OUT_DIR, `${app}-screen-1.png`);
    const { server, port } = await startStaticServer(assetsDir);
    try {
      const url = `http://127.0.0.1:${port}/index.html`;
      await runChrome([
        '--headless=new',
        '--no-sandbox',
        '--disable-gpu',
        '--disable-dev-shm-usage',
        '--hide-scrollbars',
        '--window-size=1080,1920',
        '--force-device-scale-factor=1',
        '--virtual-time-budget=2500',
        `--screenshot=${outPath}`,
        url
      ]);
      const size = fs.statSync(outPath).size;
      results.push({ app, outPath: path.relative(ROOT, outPath), size });
    } finally {
      await new Promise((r) => server.close(r));
    }
  }
  console.log(JSON.stringify({ screenshots: results }, null, 2));
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
