import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { createTicket, updateTicket } from '../shared/tickets.js';
const uri = process.env.TEST_MONGODB_URI;
test('MongoDB accepts only one competing update and persists the event after reconnecting', { skip: !uri }, async () => {
  const { MongoClient } = await import('mongodb');
  const { connectTickets } = await import('../server/repository.js');
  const database = 'fixlog_test_' + randomUUID().replaceAll('-', '');
  let repo;
  try {
    repo = await connectTickets(uri, database);
    const created = await repo.create(createTicket({title:'Door jammed',location:'Lab',reporter:'Demo',description:'Door will not open freely',category:'Other',priority:'High'}));
    const id = String(created._id);
    const change = updateTicket(created,{status:'In progress',priority:'High',assignee:'Maintenance',note:'Checking hinge'});
    const updates = await Promise.all([repo.update(id,1,change),repo.update(id,1,change)]);
    assert.equal(updates.filter(Boolean).length,1);
    await repo.close(); repo = await connectTickets(uri,database);
    const saved = await repo.get(id); assert.equal(saved.version,2); assert.equal(saved.history.length,2); assert.equal(saved.assignee,'Maintenance');
  } finally { await repo?.close(); const client = new MongoClient(uri); try { await client.db(database).dropDatabase(); } finally { await client.close(); } }
});
