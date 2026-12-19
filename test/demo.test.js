import { test } from 'node:test';
import assert from 'node:assert/strict';
import { demoApi } from '../src/demo.js';
test('demo persists edits across service instances and rejects stale versions', async () => {
  const store = new Map(); const storage = {getItem:key=>store.get(key)??null,setItem:(key,value)=>store.set(key,value)};
  const demo = demoApi(storage); assert.equal((await demo.list()).length,6);
  const created = await demo.create({ title:'Broken chair',location:'Lab B',reporter:'Demo',description:'Seat damaged',category:'Furniture',priority:'Normal' });
  await demo.update(created.id,{version:1,status:'Resolved',priority:'Normal',assignee:'Maintenance',note:'Repaired'});
  const read = (await demoApi(storage).list()).find(ticket=>ticket.id===created.id);
  assert.equal(read.status,'Resolved'); assert.equal(read.history.length,2);
  await assert.rejects(demo.update(created.id,{version:1}),/changed/);
});
