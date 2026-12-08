import express from 'express';
import { fileURLToPath } from 'node:url';
import { loadData } from './data.js';
import { dashboard } from './metrics.js';

const app = express();
const data = loadData();
app.get('/api/meta', (_req, res) => res.json({ services: data.services, from: data.from, to: data.to,
  rawCount: data.rawCount, acceptedCount: data.records.length, quality: data.issues }));
app.get('/api/dashboard', (req, res, next) => {
  try { res.json(dashboard(data, req.query)); } catch (error) { next(error); }
});
app.use('/api', (_req, res) => res.status(404).json({ error: 'API endpoint not found.' }));
app.use(express.static(fileURLToPath(new URL('../dist', import.meta.url))));
app.use((error, _req, res, _next) => res.status(error.status || 500).json({ error: error.status ? error.message : 'Unable to serve dataset.' }));
const PORT = process.env.PORT || 3001;
const HOST = process.env.NODE_ENV === 'production'
  ? '0.0.0.0'
  : '127.0.0.1';

const server = app.listen(PORT, HOST, () => {
  console.log(`ServicePulse API listening on ${HOST}:${PORT}`);
});
server.on('error', (error) => {
  console.error(`Unable to start API: ${error.message}`);
  process.exitCode = 1;
});
