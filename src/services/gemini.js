import { config } from '../config.js';

export async function* streamGemini({ messages, instructions, signal }) {
  const url =
    `https://generativelanguage.googleapis.com/v1beta/models/` +
    `${encodeURIComponent(config.geminiModel)}:streamGenerateContent?alt=sse`;

  const body = {
    contents: messages.map(m => ({
      role: m.role === 'assistant' ? 'model' : 'user',
      parts: [{ text: m.content }]
    })),
    generationConfig: {
      temperature: 0.7,
      maxOutputTokens: 2048
    }
  };

  if (instructions.trim()) {
    body.systemInstruction = { parts: [{ text: instructions }] };
  }

  const res = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-goog-api-key': config.geminiKey
    },
    body: JSON.stringify(body),
    signal
  });

  if (!res.ok) {
    let message = `Gemini request failed (${res.status})`;
    try {
      const data = await res.json();
      if (data.error?.message) message = data.error.message;
    } catch {}
    throw new Error(message);
  }

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;

    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split('\n');
    buffer = lines.pop();

    for (const line of lines) {
      if (!line.startsWith('data:')) continue;
      const data = JSON.parse(line.slice(5).trim());
      const text = data.candidates?.[0]?.content?.parts
        ?.map(p => p.text || '')
        .join('') || '';
      if (text) yield text;
    }
  }
}