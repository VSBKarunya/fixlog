import express from 'express';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { createTicket, updateTicket, ValidationError } from '../shared/tickets.js';

const publicDir = fileURLToPath(new URL('../dist/', import.meta.url));
const serialize = ({ _id, ...ticket }) => ({ ...ticket, id: String(_id) });
const route = handler => (req, res, next) => Promise.resolve(handler(req, res)).catch(next);

export function createApp(repository, clock = () => new Date()) {
  const app = express();
  app.disable('x-powered-by');
  app.use('/api', (_req, res, next) => { res.set('Cache-Control', 'no-store'); next(); });
  app.use('/api', express.json({ limit: '12kb' }));
  app.get('/api/health', route(async (_req, res) => {
    try { await repository.ping(); res.json({ status: 'ready' }); }
    catch { res.status(503).json({ message: 'Database unavailable.' }); }
  }));
  app.get('/api/tickets', route(async (_req, res) => res.json({ tickets: (await repository.list()).map(serialize) })));
  app.post('/api/tickets', route(async (req, res) => {
    if (!req.is('application/json')) return res.status(415).json({ message: 'Send JSON request data.' });
    const ticket = await repository.create(createTicket(req.body, clock()));
    res.status(201).json(serialize(ticket));
  }));
  app.patch('/api/tickets/:id', route(async (req, res) => {
    if (!/^[a-f0-9]{24}$/i.test(req.params.id)) return res.status(400).json({ message: 'Invalid ticket ID.' });
    if (!req.is('application/json')) return res.status(415).json({ message: 'Send JSON request data.' });
    const ticket = await repository.get(req.params.id);
    if (!ticket) return res.status(404).json({ message: 'Request was not found.' });
    const { version } = req.body;
    if (!Number.isInteger(version) || version < 1) return res.status(400).json({ message: 'A valid record version is required.' });
    if (ticket.version !== version) return res.status(409).json({ message: 'This request changed. Refresh it before saving.' });
    const change = updateTicket(ticket, req.body, clock());
    const updated = await repository.update(req.params.id, version, change);
    if (!updated) return res.status(409).json({ message: 'This request changed. Refresh it before saving.' });
    res.json(serialize(updated));
  }));
  app.use('/api', (_req, res) => res.status(404).json({ message: 'Endpoint not found.' }));
  if (existsSync(publicDir)) app.use(express.static(publicDir));
  app.use((error, _req, res, _next) => {
    if (error instanceof ValidationError) return res.status(400).json({ message: error.message, fields: error.fields });
    if (error.type === 'entity.parse.failed') return res.status(400).json({ message: 'Invalid JSON.' });
    if (error.type === 'entity.too.large') return res.status(413).json({ message: 'Request is too large.' });
    if (error.type === 'charset.unsupported' || error.type === 'encoding.unsupported') return res.status(415).json({ message: 'Unsupported encoding.' });
    if (error.name?.startsWith('Mongo') && ['MongoNetworkError', 'MongoNetworkTimeoutError', 'MongoServerSelectionError'].includes(error.name)) return res.status(503).json({ message: 'Database unavailable. Retry shortly.' });
    console.error('API error:', error.name);
    res.status(500).json({ message: 'Something went wrong. Please retry.' });
  });
  return app;
}
