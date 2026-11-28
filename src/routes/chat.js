import { Router } from 'express';
import { streamGemini } from '../services/gemini.js';

const router = Router();

const MAX_MESSAGES = 50;
const MAX_CHARS = 8000;
const MAX_INSTRUCTIONS = 1500;

function validate(messages, instructions) {
  if (!Array.isArray(messages) || messages.length === 0) {
    return 'messages must be a non-empty array';
  }
  if (messages.length > MAX_MESSAGES) {
    return `Too many messages (max ${MAX_MESSAGES})`;
  }
  for (const m of messages) {
    if (!['user', 'assistant'].includes(m?.role) || typeof m.content !== 'string' || !m.content.trim()) {
      return 'Each message needs a role (user or assistant) and text';
    }
    if (m.content.length > MAX_CHARS) {
      return `Message too long (max ${MAX_CHARS} characters)`;
    }
  }
  if (messages[messages.length - 1].role !== 'user') {
    return 'The last message must be from the user';
  }
  if (typeof instructions !== 'string') {
    return 'instructions must be text';
  }
  return null;
}

router.post('/chat', async (req, res) => {
  const { messages, instructions = '' } = req.body ?? {};

  const problem = validate(messages, instructions);
  if (problem) {
    return res.status(400).json({ error: problem });
  }

  const controller = new AbortController();
  res.on('close', () => {
    if (!res.writableEnded) controller.abort();
  });

  res.writeHead(200, {
    'Content-Type': 'text/event-stream; charset=utf-8',
    'Cache-Control': 'no-cache',
    Connection: 'keep-alive'
  });

  const cleanMessages = messages.map(m => ({ role: m.role, content: m.content }));

  try {
    const stream = streamGemini({
      messages: cleanMessages,
      instructions: instructions.slice(0, MAX_INSTRUCTIONS),
      signal: controller.signal
    });

    for await (const text of stream) {
      res.write(`data: ${JSON.stringify({ text })}\n\n`);
    }
  } catch (err) {
    if (err.name !== 'AbortError') {
      res.write(`data: ${JSON.stringify({ error: err.message || 'Generation failed' })}\n\n`);
    }
  } finally {
    res.end();
  }
});

export default router;