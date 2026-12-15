import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const distDir = resolve(fileURLToPath(new URL('./dist', import.meta.url)));
const port = Number(process.env.PORT ?? 4173);
const host = '0.0.0.0';

const contentTypes = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.txt': 'text/plain; charset=utf-8',
};

function resolveFilePath(urlPath) {
  const decoded = decodeURIComponent(urlPath.split('?')[0] ?? '/');
  const relative = decoded === '/' ? '/index.html' : decoded;
  const filePath = resolve(distDir, `.${relative}`);
  if (filePath !== distDir && !filePath.startsWith(`${distDir}${sep}`)) {
    return null;
  }
  return filePath;
}

async function sendFile(res, filePath) {
  const body = await readFile(filePath);
  const type =
    contentTypes[extname(filePath).toLowerCase()] ??
    'application/octet-stream';
  res.writeHead(200, { 'Content-Type': type });
  res.end(body);
}

const server = createServer(async (req, res) => {
  const filePath = resolveFilePath(req.url ?? '/');
  if (!filePath) {
    res.writeHead(400, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Bad request');
    return;
  }

  try {
    await sendFile(res, filePath);
  } catch {
    try {
      await sendFile(res, resolve(distDir, 'index.html'));
    } catch {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Not found');
    }
  }
});

server.listen(port, host, () => {
  console.log(`Warehouse Web listening on http://${host}:${port}`);
});
