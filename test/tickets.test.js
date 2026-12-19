import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createTicket, updateTicket, applyUpdate, ValidationError } from '../shared/tickets.js';
const input = { title: 'Loose socket', location: 'Lab A', reporter: 'Demo', description: 'Socket is loose', category: 'Electrical', priority: 'High' };
const now = new Date('2026-12-20T08:00:00Z');
test('creates a normalized open request with a first history event', () => {
  const ticket = createTicket({ ...input, title: '  Loose socket  ' }, now);
  assert.equal(ticket.title, 'Loose socket'); assert.equal(ticket.status, 'Open'); assert.equal(ticket.version, 1); assert.equal(ticket.history.length, 1);
});
test('rejects invalid categories, priorities and blank required text', () => {
  assert.throws(() => createTicket({ ...input, title: ' ', category: 'invalid', priority: 'invalid' }), error => error instanceof ValidationError && Boolean(error.fields.title && error.fields.category && error.fields.priority));
});
test('progress requires assignment; resolution and reopening require notes', () => {
  const ticket = createTicket(input, now);
  assert.throws(() => updateTicket(ticket, { status: 'In progress', priority: 'High', assignee: '' }), error => Boolean(error.fields.assignee));
  assert.throws(() => updateTicket(ticket, { status: 'Resolved', priority: 'High', assignee: 'Team' }), error => Boolean(error.fields.note));
  const resolved = applyUpdate(ticket, updateTicket(ticket, { status: 'Resolved', priority: 'High', assignee: 'Team', note: 'Socket replaced' }, now));
  assert.equal(resolved.history.at(-1).note, 'Socket replaced'); assert.equal(resolved.version, 2);
  assert.throws(() => updateTicket(resolved, { status: 'In progress', assignee: 'Team', priority: 'High' }), error => Boolean(error.fields.status));
  assert.throws(() => updateTicket(resolved, { status: 'Open', assignee: '', priority: 'High' }), error => Boolean(error.fields.note));
});
test('a change appends exactly one event and does not mutate old history', () => {
  const ticket = createTicket(input, now);
  const change = updateTicket(ticket, { status: 'In progress', priority: 'Urgent', assignee: 'Electrician', note: 'Inspection arranged' }, now);
  const updated = applyUpdate(ticket, change);
  assert.equal(ticket.history.length, 1); assert.equal(updated.history.length, 2); assert.equal(updated.version, 2); assert.match(updated.history[1].text, /Assigned to Electrician/);
});
