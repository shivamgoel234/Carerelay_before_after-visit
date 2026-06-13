import dotenv from 'dotenv';

dotenv.config();

type GeminiPart = { text: string };
type GeminiContent = { role: 'user' | 'model'; parts: GeminiPart[] };

const GEMINI_API_BASE = 'https://generativelanguage.googleapis.com/v1beta/models';
const DEFAULT_MODEL = 'gemini-2.5-flash';

const apiKey = process.env.GEMINI_API_KEY;
const model = process.env.GEMINI_TEXT_MODEL || DEFAULT_MODEL;

export function hasGeminiKey(): boolean {
  return Boolean(apiKey);
}

export async function geminiTextJson(
  systemInstruction: string,
  prompt: string,
  options: { temperature?: number; maxOutputTokens?: number } = {}
): Promise<string> {
  if (!apiKey) {
    throw new Error('Missing GEMINI_API_KEY');
  }

  const contents: GeminiContent[] = [
    {
      role: 'user',
      parts: [{ text: prompt }],
    },
  ];

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 18000);

  const response = await fetch(`${GEMINI_API_BASE}/${model}:generateContent?key=${apiKey}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    signal: controller.signal,
    body: JSON.stringify({
      systemInstruction: {
        parts: [{ text: systemInstruction }],
      },
      contents,
      generationConfig: {
        temperature: options.temperature ?? 0.2,
        maxOutputTokens: options.maxOutputTokens ?? 1400,
        responseMimeType: 'application/json',
      },
    }),
  }).finally(() => clearTimeout(timeout));

  if (!response.ok) {
    const details = await response.text();
    throw new Error(`Gemini ${response.status}: ${details}`);
  }

  const data = await response.json() as {
    candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
  };
  const text = data.candidates?.[0]?.content?.parts?.map((part) => part.text ?? '').join('').trim();
  if (!text) throw new Error('Gemini returned an empty response');
  return text;
}
