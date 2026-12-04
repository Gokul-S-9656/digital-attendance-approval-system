import 'dotenv/config';
import express from 'express';
import cookieParser from 'cookie-parser';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import './db.js';
import { auth, requireAuth } from './auth.js';
import { api } from './routes.js';

const app = express();
app.use(express.json({ limit: '200kb' }));
app.use(cookieParser());

app.use('/api/auth', auth);
app.use('/api', requireAuth, api); // every non-auth API route requires login; role checks are inside

app.use('/api', (req, res) => res.status(404).json({ error: 'Not found' }));
app.use((err, req, res, next) => {
  if (!err.status || err.status >= 500) console.error(err); // 4xx are expected user/permission errors
  res.status(err.status || 500).json({ error: err.status ? err.message : 'Server error' });
});

// Serve the built frontend if present (npm run build && npm start)
const dist = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'dist');
if (fs.existsSync(dist)) {
  app.use(express.static(dist));
  app.get(/^(?!\/api).*/, (req, res) => res.sendFile(path.join(dist, 'index.html')));
}

const port = Number(process.env.PORT) || 3001;
app.listen(port, () => console.log(`[api] listening on http://localhost:${port}`));
