import assert from 'node:assert/strict';
import http from 'node:http';
import https from 'node:https';
import net from 'node:net';
import { test } from 'node:test';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(fileURLToPath(new URL('..', import.meta.url)));
const cases = JSON.parse(fs.readFileSync(path.join(ROOT, 'pipeline.json'), 'utf8')).cases;
const simulationFor = (pair) => cases.find((item) => item.pair === pair).assertion.inputs.simulation;

const listen = (server) => new Promise((resolve, reject) => {
  server.once('error', reject);
  server.listen(0, '127.0.0.1', () => resolve(server.address().port));
});

const close = (server) => new Promise((resolve, reject) => {
  server.close((error) => error ? reject(error) : resolve());
  server.closeAllConnections?.();
});

const get = (client, url) => new Promise((resolve, reject) => {
  const request = client.get(url, { agent: false, rejectUnauthorized: false, timeout: 2000 }, (response) => {
    const chunks = [];
    response.on('data', (chunk) => chunks.push(chunk));
    response.on('end', () => resolve({ status: response.statusCode, body: Buffer.concat(chunks).toString() }));
  });
  request.once('timeout', () => request.destroy(new Error('fixture request timed out')));
  request.once('error', reject);
});

test('the no-answer case uses a closed loopback port and reads no page', async () => {
  assert.deepEqual(simulationFor('site_unreachable_no_answer'), {
    transport: 'loopback-fault-injection', protocol: 'https', fault: 'connection-refused',
  });
  const reservation = net.createServer();
  const port = await listen(reservation);
  await close(reservation);
  await assert.rejects(get(https, `https://127.0.0.1:${port}/`));
});

test('the TLS-refused case sends a local handshake-failure alert before HTTP', async () => {
  assert.deepEqual(simulationFor('site_unreachable_tls'), {
    transport: 'loopback-fault-injection', protocol: 'https', fault: 'tls-handshake-refused',
  });
  const sockets = new Set();
  const server = net.createServer((socket) => {
    sockets.add(socket);
    socket.once('close', () => sockets.delete(socket));
    socket.end(Buffer.from([0x15, 0x03, 0x03, 0x00, 0x02, 0x02, 0x28]));
  });
  const port = await listen(server);
  try {
    await assert.rejects(get(https, `https://127.0.0.1:${port}/`));
  } finally {
    for (const socket of sockets) socket.destroy();
    await close(server);
  }
});

test('the partial-site case serves its entry and refuses its linked page locally', async () => {
  assert.deepEqual(simulationFor('site_partial'), {
    transport: 'loopback-fault-injection', protocol: 'http', fault: 'second-page-unreachable',
  });
  const server = http.createServer((request, response) => {
    if (request.url === '/') {
      response.writeHead(200, { 'content-type': 'text/html' });
      response.end('<a href="/results.html">Open results</a>');
    } else {
      request.socket.destroy();
    }
  });
  const port = await listen(server);
  try {
    const entry = await get(http, `http://127.0.0.1:${port}/`);
    assert.equal(entry.status, 200);
    assert.match(entry.body, /results\.html/);
    await assert.rejects(get(http, `http://127.0.0.1:${port}/results.html`));
  } finally {
    await close(server);
  }
});
