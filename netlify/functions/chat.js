import { ApiError, GoogleGenAI } from '@google/genai';

const json = (status, body) => Response.json(body, { status });

export default async (request) => {
  if (request.method !== 'POST') {
    return json(405, { error: 'Method not allowed' });
  }

  let body;
  try {
    body = JSON.parse(await request.text() || '{}');
  } catch {
    return json(400, { error: 'Invalid JSON' });
  }

  const { messages, instructions = '' } = body ?? {};
  if (!Array.isArray(messages) || messages.length === 0 ||
      messages[messages.length - 1]?.role !== 'user') {
    return json(400, { error: 'The last message must be from the user' });
  }

  const contents = messages.slice(-50).map(m => ({
    role: m.role === 'assistant' ? 'model' : 'user',
    parts: [{ text: String(m.content).slice(0, 8000) }]
  }));

  const config = { temperature: 0.7, maxOutputTokens: 2048 };
  if (typeof instructions === 'string' && instructions.trim()) {
    config.systemInstruction = instructions.slice(0, 1500);
  }

  try {
    const ai = new GoogleGenAI({});
    const result = await ai.models.generateContent({
      model: process.env.GEMINI_MODEL || 'gemini-3.5-flash',
      contents,
      config
    });
    if (!result.text) {
      return json(502, { error: 'Empty reply from Gemini' });
    }
    return json(200, { text: result.text });
  } catch (error) {
    if (error instanceof ApiError && error.status >= 400 && error.status <= 599) {
      return json(error.status, { error: `Gemini error (${error.status})` });
    }
    return json(502, { error: 'Could not reach Gemini' });
  }
};
