import Groq from 'groq-sdk';
import dotenv from 'dotenv';
dotenv.config();

const groq = new Groq({ apiKey: process.env.GROQ_API_KEY! });

/**
 * Transcribe an audio buffer using Groq's Whisper large-v3.
 * Identical quality to OpenAI Whisper. ~10x faster. Free tier.
 */
export async function transcribeAudio(
  audioBuffer: Buffer,
  filename: string,
  mimeType: string = 'audio/mp3'
): Promise<string> {
  const file = new File([audioBuffer], filename, { type: mimeType });

  const transcription = await groq.audio.transcriptions.create({
    file,
    model: 'whisper-large-v3',
    response_format: 'text',
    language: 'en',
  });

  return transcription as unknown as string;
}
