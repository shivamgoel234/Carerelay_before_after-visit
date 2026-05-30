import dotenv from 'dotenv';
dotenv.config();

type ChatRole = 'system' | 'user' | 'assistant';

type TextMessage = {
  role: ChatRole;
  content: string;
};

type ContentPart =
  | { type: 'text'; text: string }
  | { type: 'image_url'; image_url: { url: string } };

type MultiModalMessage = {
  role: ChatRole;
  content: string | ContentPart[];
};

const OPENROUTER_URL = 'https://openrouter.ai/api/v1/chat/completions';
const DEFAULT_MODEL = 'google/gemma-4-26b-a4b-it';

const apiKey = process.env.OPENROUTER_API_KEY;
const model = process.env.OPENROUTER_MODEL || DEFAULT_MODEL;

export function hasOpenRouterKey(): boolean {
  return Boolean(apiKey);
}

export async function openRouterText(
  messages: TextMessage[],
  options: { temperature?: number; maxTokens?: number } = {}
): Promise<string> {
  const response = await callOpenRouter(messages, {
    temperature: options.temperature ?? 0.4,
    maxTokens: options.maxTokens ?? 700,
  });
  return response;
}

export async function openRouterJson(
  prompt: string,
  options: { temperature?: number; maxTokens?: number } = {}
): Promise<string> {
  return openRouterText(
    [
      {
        role: 'system',
        content: 'Return only valid JSON. Do not include markdown fences or explanatory text.',
      },
      { role: 'user', content: prompt },
    ],
    {
      temperature: options.temperature ?? 0.1,
      maxTokens: options.maxTokens ?? 2400,
    }
  );
}

export async function openRouterDocumentJson(
  prompt: string,
  file: { buffer: Buffer; mimeType: string },
  options: { temperature?: number; maxTokens?: number } = {}
): Promise<string> {
  if (!file.mimeType.startsWith('image/')) {
    return openRouterJson(prompt, options);
  }

  const dataUrl = `data:${file.mimeType};base64,${file.buffer.toString('base64')}`;
  return callOpenRouter(
    [
      {
        role: 'system',
        content: 'Analyze the provided medical document image and return only valid JSON.',
      },
      {
        role: 'user',
        content: [
          { type: 'text', text: prompt },
          { type: 'image_url', image_url: { url: dataUrl } },
        ],
      },
    ],
    {
      temperature: options.temperature ?? 0.1,
      maxTokens: options.maxTokens ?? 1800,
    }
  );
}

async function callOpenRouter(
  messages: MultiModalMessage[],
  options: { temperature: number; maxTokens: number }
): Promise<string> {
  if (!apiKey) {
    throw new Error('Missing OPENROUTER_API_KEY');
  }

  const response = await fetch(OPENROUTER_URL, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
      'HTTP-Referer': process.env.FRONTEND_URL || 'http://localhost:5173',
      'X-Title': 'CareRelay',
    },
    body: JSON.stringify({
      model,
      messages,
      temperature: options.temperature,
      max_tokens: options.maxTokens,
    }),
  });

  if (!response.ok) {
    const details = await response.text();
    throw new Error(`OpenRouter ${response.status}: ${details}`);
  }

  const data = await response.json() as {
    choices?: Array<{ message?: { content?: string } }>;
  };
  const content = data.choices?.[0]?.message?.content?.trim();
  if (!content) throw new Error('OpenRouter returned an empty response');
  return content;
}
