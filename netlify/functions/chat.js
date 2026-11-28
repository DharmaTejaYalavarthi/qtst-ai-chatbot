const json = (status, obj) => ({
  statusCode: status,
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify(obj)
});

export const handler = async (event) => {
  if (event.httpMethod !== 'POST') {
    return json(405, { error: 'Method not allowed' });
  }

  const KEY = process.env.GEMINI_API_KEY;
  const MODEL = process.env.GEMINI_MODEL || 'gemini-2.5-flash';
  if (!KEY) {
    return json(500, { error: 'GEMINI_API_KEY is not set in Netlify settings' });
  }

  let body;
  try {
    body = JSON.parse(event.body || '{}');
  } catch {
    return json(400, { error: 'Invalid JSON' });
  }

  const { messages, instructions = '' } = body;
  if (!Array.isArray(messages) || messages.length === 0 ||
      messages[messages.length - 1].role !== 'user') {
    return json(400, { error: 'The last message must be from the user' });
  }

  const contents = messages.slice(-50).map(m => ({
    role: m.role === 'assistant' ? 'model' : 'user',
    parts: [{ text: String(m.content).slice(0, 8000) }]
  }));

  const payload = {
    contents,
    generationConfig: { temperature: 0.7, maxOutputTokens: 2048 }
  };
  if (typeof instructions === 'string' && instructions.trim()) {
    payload.systemInstruction = { parts: [{ text: instructions.slice(0, 1500) }] };
  }

  const res = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(MODEL)}:generateContent`,
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': KEY
      },
      body: JSON.stringify(payload)
    }
  );

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    return json(res.status, { error: data.error?.message || `Gemini error (${res.status})` });
  }

  const text = data.candidates?.[0]?.content?.parts?.map(p => p.text || '').join('') || '';
  if (!text) {
    return json(502, { error: 'Empty reply from Gemini' });
  }

  return json(200, { text });
};