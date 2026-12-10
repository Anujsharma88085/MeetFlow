import Groq, { toFile } from 'groq-sdk';
import { env } from '../config/env.js';
import { AppError } from '../utils/AppError.js';

let groqClient = null;

function getGroqClient() {
  if (!env.groqApiKey) {
    throw new AppError('Groq API key is not configured on the server.', 500);
  }
  if (!groqClient) {
    groqClient = new Groq({
      apiKey: env.groqApiKey,
      timeout: 120000,
      maxRetries: 1,
    });
  }
  return groqClient;
}

export async function transcribeAudioFromUrl(audioUrl, { filename = 'meeting.mp3', mimeType } = {}) {
  if (!audioUrl) {
    throw new AppError('Meeting audio URL is missing.', 400);
  }

  let audioBuffer;
  try {
    const response = await fetch(audioUrl, {
      signal: AbortSignal.timeout(60000),
    });
    if (!response.ok) {
      throw new AppError(`Failed to fetch audio recording (HTTP ${response.status}).`, 502);
    }
    const arrayBuffer = await response.arrayBuffer();
    audioBuffer = Buffer.from(arrayBuffer);
  } catch (err) {
    if (err instanceof AppError) throw err;
    throw new AppError(`Unable to retrieve audio recording for transcription: ${err.message}`, 502);
  }

  if (!audioBuffer || audioBuffer.length === 0) {
    throw new AppError('Uploaded audio file is empty.', 400);
  }

  if (audioBuffer.length > env.maxAudioSizeBytes) {
    throw new AppError(
      `Audio file exceeds the ${env.maxAudioSizeMb} MB transcription size limit.`,
      400
    );
  }

  const groq = getGroqClient();

  try {
    const uploadable = await toFile(audioBuffer, filename, {
      type: mimeType || undefined,
    });

    const transcription = await groq.audio.transcriptions.create({
      file: uploadable,
      model: env.groqTranscriptionModel || 'whisper-large-v3-turbo',
      response_format: 'verbose_json',
    });

    const text = (transcription?.text || '').trim();
    if (!text) {
      throw new AppError(
        'Transcription completed but no speech was detected in the recording.',
        422
      );
    }

    const segments = Array.isArray(transcription?.segments)
      ? transcription.segments
          .filter((seg) => seg && typeof seg.text === 'string' && seg.text.trim())
          .map((seg) => ({
            start: typeof seg.start === 'number' ? Number(seg.start.toFixed(2)) : 0,
            end: typeof seg.end === 'number' ? Number(seg.end.toFixed(2)) : 0,
            text: seg.text.trim(),
          }))
      : [];

    const duration =
      typeof transcription?.duration === 'number'
        ? Number(transcription.duration.toFixed(2))
        : segments.length > 0
        ? segments[segments.length - 1].end
        : null;

    return {
      transcript: text,
      segments,
      duration,
      model: env.groqTranscriptionModel || 'whisper-large-v3-turbo',
    };
  } catch (err) {
    if (err instanceof AppError) throw err;

    const status = err?.status || err?.statusCode;
    if (status === 429) {
      throw new AppError('Groq transcription rate limit reached. Please retry shortly.', 429);
    }
    if (status === 400 || status === 413 || status === 415) {
      throw new AppError(
        `Audio format or size was rejected by transcription service: ${err.message}`,
        400
      );
    }
    if (err?.name === 'APIConnectionTimeoutError') {
      throw new AppError('Groq transcription request timed out. Please retry.', 504);
    }

    throw new AppError(`Transcription service failed: ${err.message || 'Unknown error'}`, 502);
  }
}
