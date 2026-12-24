'use strict';

const http = require('http');
const fs = require('fs');
const path = require('path');
const { execFile } = require('child_process');

const ROOT_DIR = path.resolve(__dirname, '..');
const PREVIEW_PATH = '/miniprogram/preview/index.html';
const HOST = '127.0.0.1';
const DEFAULT_PORT = 4173;
const MAX_PORT_TRIES = 20;

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.webp': 'image/webp'
};

function parseArgs(argv) {
  let port = Number(process.env.PORT) || DEFAULT_PORT;
  let shouldOpen = true;

  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index];
    if (arg === '--no-open') {
      shouldOpen = false;
    } else if (arg === '--port' && argv[index + 1]) {
      const parsed = Number(argv[index + 1]);
      if (Number.isInteger(parsed) && parsed > 0 && parsed < 65536) {
        port = parsed;
      }
      index += 1;
    } else if (arg.startsWith('--port=')) {
      const parsed = Number(arg.slice('--port='.length));
      if (Number.isInteger(parsed) && parsed > 0 && parsed < 65536) {
        port = parsed;
      }
    }
  }

  return { port, shouldOpen };
}

function openBrowser(targetUrl) {
  if (process.platform === 'win32') {
    execFile('cmd.exe', ['/c', 'start', '', targetUrl], { windowsHide: true }, () => {});
    return;
  }
  if (process.platform === 'darwin') {
    execFile('open', [targetUrl], () => {});
    return;
  }
  execFile('xdg-open', [targetUrl], () => {});
}

function resolveSafeFilePath(requestUrl) {
  const rawPathname = (requestUrl || '/').split('?')[0];
  let decodedPathname = '/';
  try {
    decodedPathname = decodeURIComponent(rawPathname);
  } catch (err) {
    return null;
  }

  const normalized = path.normalize(decodedPathname).replace(/^([/\\])+/, '');
  const fullPath = path.resolve(ROOT_DIR, normalized);
  if (fullPath !== ROOT_DIR && !fullPath.startsWith(ROOT_DIR + path.sep)) {
    return null;
  }
  return fullPath;
}

function handleRequest(req, res) {
  const pathname = (req.url || '/').split('?')[0];
  if (pathname === '/' || pathname === '/preview' || pathname === '/preview/') {
    res.writeHead(302, { Location: PREVIEW_PATH });
    res.end();
    return;
  }

  const fullPath = resolveSafeFilePath(req.url);
  if (!fullPath) {
    res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Forbidden');
    return;
  }

  fs.stat(fullPath, (statErr, stats) => {
    if (statErr || !stats.isFile()) {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Not Found');
      return;
    }

    const ext = path.extname(fullPath).toLowerCase();
    res.writeHead(200, {
      'Content-Type': MIME_TYPES[ext] || 'application/octet-stream',
      'Cache-Control': 'no-store'
    });
    const stream = fs.createReadStream(fullPath);
    stream.on('error', () => {
      if (!res.headersSent) {
        res.writeHead(500, { 'Content-Type': 'text/plain; charset=utf-8' });
      }
      res.end('Internal Server Error');
    });
    stream.pipe(res);
  });
}

function listenWithFallback(startPort, shouldOpen, attempt) {
  const port = startPort + attempt;
  const server = http.createServer(handleRequest);

  server.on('error', (err) => {
    if (err.code === 'EADDRINUSE' && attempt + 1 < MAX_PORT_TRIES) {
      listenWithFallback(startPort, shouldOpen, attempt + 1);
      return;
    }
    console.error('预览服务启动失败:', err.message);
    process.exit(1);
  });

  server.listen(port, HOST, () => {
    const previewUrl = 'http://' + HOST + ':' + port + PREVIEW_PATH;
    console.log('');
    console.log('《养鼠鼠》本地预览服务已启动');
    console.log('预览地址: ' + previewUrl);
    console.log('按 Ctrl+C 可停止服务');
    console.log('');
    if (shouldOpen) {
      openBrowser(previewUrl);
    }
  });
}

const options = parseArgs(process.argv.slice(2));
listenWithFallback(options.port, options.shouldOpen, 0);
