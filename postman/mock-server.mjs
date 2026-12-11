import { readFileSync } from 'node:fs';
import { createServer } from 'node:http';

const collection = JSON.parse(readFileSync(new URL('./QR_Archive_API_Collection.json', import.meta.url), 'utf8'));
const examples = collection.item.flatMap((folder) => folder.item.flatMap((item) => item.response));

function routeKey(method, url) {
  const query = new URLSearchParams(url.searchParams);
  query.sort();
  return `${method} ${url.pathname}?${query}`;
}

const routes = new Map();
for (const example of examples) {
  const request = example.originalRequest;
  const key = routeKey(request.method, new URL(request.url.raw.replace('{{base_url}}', 'http://localhost')));
  if (!routes.has(key)) routes.set(key, []);
  routes.get(key).push(example);
}

const port = Number(process.env.MOCK_PORT ?? 3010);
const server = createServer((request, response) => {
  const key = routeKey(request.method, new URL(request.url, 'http://localhost'));
  const matches = routes.get(key) ?? [];
  const name = request.headers['x-mock-response-name'];
  const example = name ? matches.find((entry) => entry.name === name) : matches[0];

  if (!example) {
    response.writeHead(404, { 'Content-Type': 'application/json' });
    response.end(JSON.stringify({ error: { code: 'MOCK_EXAMPLE_NOT_FOUND', message: 'Сохранённый пример не найден' } }));
    return;
  }

  const headers = Object.fromEntries(example.header.map(({ key, value }) => [key, value]));
  response.writeHead(example.code, headers);
  response.end(example.body);
});

server.listen(port, '127.0.0.1', () => {
  console.log(`QR Archive Mock: http://127.0.0.1:${server.address().port}`);
});
