import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { createServer } from 'node:net';
import { setTimeout as delay } from 'node:timers/promises';
import { MongoClient } from 'mongodb';
import { chromium } from 'playwright';
const uri = process.env.TEST_MONGODB_URI;
if (!uri) throw new Error('Set TEST_MONGODB_URI');
const database = 'fixlog_browser_' + randomUUID().replaceAll('-', '');
const mongo = new MongoClient(uri);
const listener = createServer();
const port = await new Promise(resolve => listener.listen(0,'127.0.0.1',()=>{const port=listener.address().port;listener.close(()=>resolve(port));}));
const base = `http://127.0.0.1:${port}`;
const server = spawn(process.execPath,['server/index.js'],{env:{...process.env,MONGODB_URI:uri,MONGODB_DATABASE:database,HOST:'127.0.0.1',PORT:String(port)},stdio:'inherit'});
const stopped = new Promise(resolve=>server.once('close',resolve));
let browser;
try {
  let ready = false;
  for (let attempt=0;attempt<100;attempt++) {
    const response = await fetch(base+'/api/health').catch(()=>null); if(response?.ok){ready=true;break;} await delay(100);
  }
  assert.ok(ready,'API started');
  browser = await chromium.launch();
  const page = await browser.newPage({viewport:{width:390,height:844},hasTouch:true});
  await page.goto(base);
  await page.getByRole('button',{name:'Report issue'}).click();
  const form = page.getByRole('dialog');
  await form.getByLabel('Issue title').fill('Projector issue');
  await form.getByLabel('Location').fill('Room 103');
  await form.getByLabel('Reported by').fill('Demo reporter');
  await form.getByLabel('Category').selectOption('IT & network');
  await form.getByLabel('Priority').selectOption('High');
  await form.getByLabel('Description').fill('HDMI connection fails');
  await form.getByRole('button',{name:'Create request'}).click();
  await form.waitFor({state:'hidden'});
  const detail = page.getByRole('region',{name:'Request details'});
  await detail.getByRole('heading',{name:'Projector issue'}).waitFor();
  await detail.getByRole('combobox',{name:'Status',exact:true}).selectOption('In progress');
  await detail.getByRole('textbox',{name:'Assigned to'}).fill('AV team');
  await detail.getByRole('textbox',{name:'Progress note'}).fill('Inspection scheduled');
  await detail.getByRole('button',{name:'Save update'}).click();
  await detail.getByText('Inspection scheduled',{exact:true}).waitFor();
  await detail.getByRole('combobox',{name:'Status',exact:true}).selectOption('Resolved');
  await detail.getByRole('textbox',{name:'Resolution / reopening note (required)'}).fill('Replaced faulty cable');
  await detail.getByRole('button',{name:'Save update'}).click();
  await detail.getByText('Replaced faulty cable',{exact:true}).waitFor();
  const stored = await mongo.db(database).collection('tickets').findOne({title:'Projector issue'});
  assert.equal(stored.status,'Resolved'); assert.equal(stored.history.length,3);
  await page.reload();
  await page.getByRole('button',{name:/FX-.*Projector issue/}).click();
  await detail.getByText('Replaced faulty cable',{exact:true}).waitFor();
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth));
  console.log('Browser workflow passed: reports, assigns, resolves and reloads a MongoDB-backed request.');
} finally {
  await browser?.close(); if(server.exitCode===null)server.kill(); await stopped;
  try {await mongo.db(database).dropDatabase();}finally{await mongo.close();}
}
