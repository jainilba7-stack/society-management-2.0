import { GoogleGenAI } from '@google/genai';

const getAIClient = () => {
  const aiApiKey = process.env.AI_API_KEY || process.env.my_api_key;
  if (!aiApiKey) {
    throw new Error('AI_API_KEY is not configured in .env');
  }
  return new GoogleGenAI({ apiKey: aiApiKey });
};

/**
 * Generates an AI response using @google/genai interactions API
 * with gemini-3.1-flash-lite, matching the configured project setup.
 */
export const generateAIResponse = async (input) => {
  const ai = getAIClient();
  const response = await ai.interactions.create({
    model: 'gemini-3.1-flash-lite',
    input,
  });
  return response.output_text || '';
};

/**
 * Safely extracts a JSON object from an AI response string.
 */
export const parseAIJson = (rawText, fallback = null) => {
  try {
    const cleaned = rawText
      .replace(/```json\s*/gi, '')
      .replace(/```\s*/g, '')
      .trim();
    const start = cleaned.indexOf('{');
    const end = cleaned.lastIndexOf('}');
    if (start !== -1 && end !== -1 && end > start) {
      return JSON.parse(cleaned.slice(start, end + 1));
    }
    return JSON.parse(cleaned);
  } catch {
    return fallback;
  }
};
