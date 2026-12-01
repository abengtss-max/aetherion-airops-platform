'use strict';

const assert = require('node:assert/strict');
const { spawn } = require('node:child_process');
const { once } = require('node:events');
const http = require('node:http');
const path = require('node:path');
const { test } = require('node:test');

const appRoot = path.resolve(__dirname, '..');
const bootstrap = `
  const net = require('node:net');
  const listen = net.Server.prototype.listen;
  net.Server.prototype.listen = function (...args) {
    this.once('listening', () => process.send({ port: this.address().port }));
    return listen.apply(this, args);
  };
  require('./src/server.js');
`;

async function startRole(t, role, extraEnvironment = {}) {
  const child = spawn(process.execPath, ['-e', bootstrap], {
    cwd: appRoot,
    env: {
      ...process.env,
      PORT: '0',
      ROLE: role,
      PGHOST: '',
      REDIS_HOST: '',
      APPLICATIONINSIGHTS_CONNECTION_STRING: '',
      ...extraEnvironment
    },
    stdio: ['ignore', 'pipe', 'pipe', 'ipc']
  });
  let logs = '';
  child.stdout.on('data', (data) => { logs += data; });
  child.stderr.on('data', (data) => { logs += data; });
  t.after(async () => {
    if (child.exitCode === null && child.signalCode === null) {
      const exited = once(child, 'exit');
      child.kill();
      await exited;
    }
  });
  const address = await new Promise((resolve, reject) => {
    const timeout = setTimeout(() => reject(new Error(`Role ${role} did not start: ${logs}`)), 10000);
    child.once('message', (message) => { clearTimeout(timeout); resolve(message); });
    child.once('error', (error) => { clearTimeout(timeout); reject(error); });
    child.once('exit', (code) => { clearTimeout(timeout); reject(new Error(`Role ${role} exited (${code}): ${logs}`)); });
  });
  return `http://127.0.0.1:${address.port}`;
}

for (const role of ['gateway', 'flight-ops', 'crew-scheduling', 'booking', 'baggage', 'telemetry-ingest']) {
  test(`${role} starts and preserves its health endpoint shapes`, async (t) => {
    const url = await startRole(t, role, {
      SVC_FLIGHT_OPS: 'http://127.0.0.1:1',
      SVC_CREW: 'http://127.0.0.1:1',
      SVC_BOOKING: 'http://127.0.0.1:1',
      SVC_BAGGAGE: 'http://127.0.0.1:1',
      SVC_TELEMETRY: 'http://127.0.0.1:1'
    });
    const live = await fetch(`${url}/health/live`);
    assert.equal(live.status, 200);
    const liveness = await live.json();
    assert.equal(liveness.status, 'alive');
    assert.equal(liveness.role, role);
    assert.equal(typeof liveness.uptimeSec, 'number');
    const ready = await fetch(`${url}/health/ready`);
    assert.equal(ready.status, 200);
    assert.deepEqual(await ready.json(), { status: 'ready', role });
  });
}

test('gateway preserves the Operations Center and independent backend status', async (t) => {
  const backend = http.createServer((_request, response) => {
    response.writeHead(200, { 'content-type': 'application/json' });
    response.end(JSON.stringify({ ok: true, flights: [], crew: [], bookings: 0 }));
  });
  backend.listen(0, '127.0.0.1');
  await once(backend, 'listening');
  t.after(() => new Promise((resolve) => backend.close(resolve)));
  const backendUrl = `http://127.0.0.1:${backend.address().port}`;
  const url = await startRole(t, 'gateway', {
    SVC_FLIGHT_OPS: backendUrl,
    SVC_CREW: backendUrl,
    SVC_BOOKING: backendUrl,
    SVC_BAGGAGE: backendUrl,
    SVC_TELEMETRY: backendUrl
  });
  const page = await fetch(url);
  assert.equal(page.status, 200);
  assert.match(await page.text(), /Aetherion/i);
  const response = await fetch(`${url}/api/status`);
  assert.equal(response.status, 200);
  const status = await response.json();
  assert.ok(['operational', 'degraded'].includes(status.overall));
  assert.deepEqual(Object.keys(status.services).sort(),
    ['flight-ops', 'crew-scheduling', 'booking', 'baggage', 'telemetry-ingest'].sort());
  for (const service of Object.values(status.services)) {
    assert.equal(typeof service.ok, 'boolean');
    assert.equal(typeof service.p95Ms, 'number');
  }
});
