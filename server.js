import 'dotenv/config';
import express from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { config } from './src/config.js';
import chatRouter from './src/routes/chat.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const app = express();
app.disable('x-powered-by');
app.use(express.json({ limit: '200kb' }));

app.use('/api', chatRouter);
app.get('/api/health', (req, res) => {
  res.json({ ok: true, model: config.geminiModel });
});

app.use(express.static(path.join(__dirname, 'public')));

app.use('/api', (req, res) => {
  res.status(404).json({ error: 'Not found' });
});

app.use((err, req, res, next) => {
  res.status(err.status || 400).json({ error: 'Invalid request' });
});

app.listen(config.port, () => {
  console.log(`QTST AI ASSISTANT backend running at http://localhost:${config.port}`);
});