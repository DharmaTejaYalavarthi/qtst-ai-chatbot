export const config = {
  port: Number(process.env.PORT) || 3000,
  geminiKey: process.env.GEMINI_API_KEY,
  geminiModel: process.env.GEMINI_MODEL || 'gemini-2.5-flash'
};

if (!config.geminiKey) {
  throw new Error('GEMINI_API_KEY is missing. Add it to backend/.env');
}