import { GoogleGenerativeAI } from '@google/generative-ai';
import dotenv from 'dotenv';
dotenv.config();

const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY!);

// Main model for complex reasoning (task extraction, document analysis)
export const geminiPro = genAI.getGenerativeModel({
  model: 'gemini-2.0-flash',
  generationConfig: {
    temperature: 0.1, // Low temp for medical accuracy — deterministic
    responseMimeType: 'application/json', // Enforce JSON output natively
  },
});

// Chat model — same model, different config for conversational tone
export const geminiChat = genAI.getGenerativeModel({
  model: 'gemini-2.0-flash',
  generationConfig: {
    temperature: 0.7, // Slightly warmer for natural conversation
    maxOutputTokens: 512,
  },
});
