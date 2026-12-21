import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';

const html = await readFile(new URL('./index.html', import.meta.url));
const demoKey = process.env.GOOGLE_MAPS_DEMO_KEY?.trim() ?? '';
const port = Number(process.env.SUROY_MAP_PREVIEW_PORT ?? 8191);

createServer((request, response) => {
  response.setHeader('Cache-Control', 'no-store');
  if (request.method === 'GET' && request.url === '/') {
    response.setHeader('Content-Type', 'text/html; charset=utf-8');
    response.end(html);
  } else if (request.method === 'GET' && request.url === '/config') {
    response.setHeader('Content-Type', 'application/json; charset=utf-8');
    response.end(JSON.stringify({ demoKey }));
  } else {
    response.writeHead(404).end();
  }
}).listen(port, '127.0.0.1', () => {
  console.log(`Santo Tomas map preview: http://127.0.0.1:${port}/`);
});
