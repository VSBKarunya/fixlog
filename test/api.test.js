import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { createApp } from '../server/app.js';
import { applyUpdate } from '../shared/tickets.js';
const records = new Map();
let server, base;
const repository = {
  async list() { return [...records.values()]; }, async get(id) { return records.get(id); }, async ping() {},
  async create(ticket) { const row = { ...ticket, _id: String(records.size + 1).padStart(24, '0') }; records.set(row._id, row); return row; },
  async update(id, version, change) { const current = records.get(id); if (current.version !== version) return null; const updated = applyUpdate(current, change); records.set(id, updated); return updated; },
};
const input = { title: 'Projector issue', location: 'Room 101', reporter: 'Demo', description: 'No HDMI output', category: 'IT & network', priority: 'High' };
before(async () => { server = createApp(repository).listen(0, '127.0.0.1'); if (!server.listening) await once(server, 'listening'); base = `http://127.0.0.1:${server.address().port}/api`; });
after(() => new Promise(resolve => server.close(resolve)));
const send = (path, method, body) => fetch(base + path, { method, headers: {'Content-Type':'application/json'}, body: JSON.stringify(body) });
test('creates, assigns, resolves and reopens a request with immutable history', async () => {
  const createdResponse = await send('/tickets', 'POST', input); assert.equal(createdResponse.status, 201);
  const ticket = await createdResponse.json(); const path = `/tickets/${ticket.id}`;
  const assigned = await (await send(path, 'PATCH', { version: 1, status:'In progress', priority:'High', assignee:'AV team', note:'Inspect today' })).json(); assert.equal(assigned.version, 2);
  assert.equal((await send(path, 'PATCH', { version: 1, status:'Open', priority:'High', assignee:'' })).status, 409);
  const resolved = await (await send(path, 'PATCH', { version: 2, status:'Resolved', priority:'High', assignee:'AV team', note:'Replaced cable' })).json(); assert.equal(resolved.history.length, 3);
  const reopened = await (await send(path, 'PATCH', { version: 3, status:'Open', priority:'High', assignee:'', note:'Issue recurred' })).json(); assert.equal(reopened.status, 'Open'); assert.equal(reopened.history.length, 4);
  const list = await (await fetch(base+'/tickets')).json(); assert.equal(list.tickets[0].version, 4);
});
test('validates requests, returns 404 for missing IDs and rejects malformed JSON', async () => {
  assert.equal((await send('/tickets', 'POST', {...input,title:''})).status,400);
  assert.equal((await send('/tickets/bad', 'PATCH', {})).status,400);
  assert.equal((await send('/tickets/ffffffffffffffffffffffff', 'PATCH', {})).status,404);
  assert.equal((await fetch(base+'/tickets',{method:'POST',headers:{'Content-Type':'application/json'},body:'{'})).status,400);
  assert.equal((await fetch(base+'/health')).status,200);
});


test('rejects unassigned work through HTTP and accepts exactly one update at the same version', async () => {
  const created = await (await send('/tickets', 'POST', { ...input, title: 'Concurrent repair' })).json();
  const path = `/tickets/${created.id}`;
  const invalid = await send(path, 'PATCH', { version: 1, status: 'In progress', priority: 'High', assignee: '' });
  assert.equal(invalid.status, 400);
  assert.ok((await invalid.json()).fields.assignee);
  const change = { version: 1, status: 'In progress', priority: 'High', assignee: 'AV team', note: 'Inspection' };
  const results = await Promise.all(Array.from({ length: 10 }, () => send(path, 'PATCH', change)));
  assert.equal(results.filter(response => response.status === 200).length, 1);
  assert.equal(results.filter(response => response.status === 409).length, 9);
  const stored = await repository.get(created.id);
  assert.equal(stored.version, 2);
  assert.equal(stored.history.length, 2);
});
