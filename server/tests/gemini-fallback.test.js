import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import mongoose from 'mongoose';
import request from 'supertest';
import { buildGeminiModelSequence, parseModelList } from '../config/env.js';
import {
  classifyGeminiError,
  extractMeetingInsights,
  resolveConfiguredGeminiModels,
} from '../services/gemini.service.js';
import { AppError } from '../utils/AppError.js';

const VALID_AI_PAYLOAD = {
  summary: {
    executiveSummary: 'Team aligned on Q1 release milestones and documentation.',
    mainTopics: ['Release milestones', 'API documentation'],
    context: 'Weekly engineering sync',
  },
  keyPoints: [
    {
      title: 'Release date',
      description: 'Target launch set for January 15.',
    },
  ],
  decisions: [
    {
      description: 'Launch on January 15',
      context: 'Release timeline',
      evidence: 'We decided to launch on January 15.',
    },
  ],
  actionItems: [
    {
      title: 'Publish API docs',
      description: 'Update webhook examples and publish docs.',
      suggestedAssigneeName: 'Priya',
      deadline: '2026-12-20',
      priority: 'HIGH',
      evidence: 'Priya please publish the API docs by December 20.',
      timestamp: '01:15',
      confidence: 0.93,
    },
  ],
};

describe('Gemini Model Fallback Service', () => {
  it('deduplicates and ignores empty model names from configuration', () => {
    expect(parseModelList(' gemini-3.5-flash , , gemini-3-flash-preview , ')).toEqual([
      'gemini-3.5-flash',
      'gemini-3-flash-preview',
    ]);

    expect(
      buildGeminiModelSequence('gemini-3.5-flash-lite', [
        'gemini-3.5-flash-lite',
        '',
        'gemini-3.5-flash',
        'gemini-3.5-flash',
        'gemini-3-flash-preview',
      ])
    ).toEqual([
      'gemini-3.5-flash-lite',
      'gemini-3.5-flash',
      'gemini-3-flash-preview',
    ]);
  });

  it('Test 1 & Test 7: Primary model succeeds without calling fallback and preserves output structure', async () => {
    const generateContent = vi.fn(async () => ({
      text: JSON.stringify(VALID_AI_PAYLOAD),
    }));

    const result = await extractMeetingInsights(
      {
        transcript: 'Priya please publish the API docs by December 20. We decided to launch on January 15.',
        title: 'Engineering Sync',
        meetingDate: '2026-12-10',
      },
      {
        client: { models: { generateContent } },
        models: ['gemini-3.5-flash-lite', 'gemini-3.5-flash', 'gemini-3-flash-preview'],
      }
    );

    expect(generateContent).toHaveBeenCalledTimes(1);
    expect(generateContent.mock.calls[0][0].model).toBe('gemini-3.5-flash-lite');

    expect(result.summary).toEqual(VALID_AI_PAYLOAD.summary);
    expect(result.keyPoints).toEqual(VALID_AI_PAYLOAD.keyPoints);
    expect(result.decisions).toEqual(VALID_AI_PAYLOAD.decisions);
    expect(result.actionItems).toHaveLength(1);
    expect(result.actionItems[0]).toMatchObject({
      title: 'Publish API docs',
      suggestedAssigneeName: 'Priya',
      priority: 'HIGH',
      evidence: 'Priya please publish the API docs by December 20.',
      sourceTimestamp: '01:15',
      aiConfidence: 0.93,
    });
    expect(result.actionItems[0].deadline).toBeInstanceOf(Date);
    expect(result.actionItems[0].deadline.toISOString().slice(0, 10)).toBe('2026-12-20');
  });

  it('Test 2: Primary model returns 429 and falls back to secondary model', async () => {
    const generateContent = vi.fn(async ({ model }) => {
      if (model === 'gemini-3.5-flash-lite') {
        const err = new Error('RESOURCE_EXHAUSTED: Quota exceeded for model');
        err.status = 429;
        throw err;
      }
      return { text: JSON.stringify(VALID_AI_PAYLOAD) };
    });

    const result = await extractMeetingInsights(
      { transcript: 'Sample meeting transcript', title: 'Sync' },
      {
        client: { models: { generateContent } },
        models: ['gemini-3.5-flash-lite', 'gemini-3.5-flash', 'gemini-3-flash-preview'],
      }
    );

    expect(generateContent).toHaveBeenCalledTimes(2);
    expect(generateContent.mock.calls[0][0].model).toBe('gemini-3.5-flash-lite');
    expect(generateContent.mock.calls[1][0].model).toBe('gemini-3.5-flash');
    expect(result.summary.executiveSummary).toContain('Q1 release milestones');
  });

  it('Test 3: Primary model returns 503 and falls back successfully; 500 uses bounded retry before fallback', async () => {
    const calls503 = [];
    const generate503 = vi.fn(async ({ model }) => {
      calls503.push(model);
      if (model === 'gemini-3.5-flash-lite') {
        const err = new Error('503 Service Unavailable');
        err.status = 503;
        throw err;
      }
      return { text: JSON.stringify(VALID_AI_PAYLOAD) };
    });

    const res503 = await extractMeetingInsights(
      { transcript: 'Sample meeting transcript', title: 'Sync' },
      {
        client: { models: { generateContent: generate503 } },
        models: ['gemini-3.5-flash-lite', 'gemini-3.5-flash'],
        baseBackoffMs: 1,
      }
    );
    expect(calls503).toEqual(['gemini-3.5-flash-lite', 'gemini-3.5-flash']);
    expect(res503.decisions).toHaveLength(1);

    const calls500 = [];
    const generate500 = vi.fn(async ({ model }) => {
      calls500.push(model);
      if (model === 'gemini-3.5-flash-lite') {
        const err = new Error('500 Internal Server Error');
        err.status = 500;
        throw err;
      }
      return { text: JSON.stringify(VALID_AI_PAYLOAD) };
    });

    await extractMeetingInsights(
      { transcript: 'Sample meeting transcript', title: 'Sync' },
      {
        client: { models: { generateContent: generate500 } },
        models: ['gemini-3.5-flash-lite', 'gemini-3.5-flash'],
        baseBackoffMs: 1,
        maxSameModelRetries: 1,
      }
    );
    // 1 initial attempt + 1 bounded retry on primary, then fallback
    expect(calls500).toEqual([
      'gemini-3.5-flash-lite',
      'gemini-3.5-flash-lite',
      'gemini-3.5-flash',
    ]);
  });

  it('Test 4: Invalid JSON and Zod validation errors trigger fallback to next model', async () => {
    const generateInvalidJson = vi.fn(async ({ model }) => {
      if (model === 'gemini-3.5-flash-lite') {
        return { text: 'Not valid JSON at all {' };
      }
      if (model === 'gemini-3.5-flash') {
        // Valid JSON but fails Zod insightSchema (missing summary, invalid actionItems)
        return { text: JSON.stringify({ actionItems: [{ title: '' }] }) };
      }
      return { text: JSON.stringify(VALID_AI_PAYLOAD) };
    });

    const result = await extractMeetingInsights(
      { transcript: 'Sample meeting transcript', title: 'Sync' },
      {
        client: { models: { generateContent: generateInvalidJson } },
        models: ['gemini-3.5-flash-lite', 'gemini-3.5-flash', 'gemini-3-flash-preview'],
      }
    );

    expect(generateInvalidJson).toHaveBeenCalledTimes(3);
    expect(generateInvalidJson.mock.calls.map((c) => c[0].model)).toEqual([
      'gemini-3.5-flash-lite',
      'gemini-3.5-flash',
      'gemini-3-flash-preview',
    ]);
    expect(result.actionItems).toHaveLength(1);
  });

  it('Test 6: Authentication (401), Permission (403), Bad Request (400), and invalid config stop without fallback', async () => {
    for (const status of [400, 401, 403]) {
      const generateContent = vi.fn(async () => {
        const err = new Error(`Provider error ${status}`);
        err.status = status;
        throw err;
      });

      await expect(
        extractMeetingInsights(
          { transcript: 'Sample meeting transcript', title: 'Sync' },
          {
            client: { models: { generateContent } },
            models: ['gemini-3.5-flash-lite', 'gemini-3.5-flash', 'gemini-3-flash-preview'],
          }
        )
      ).rejects.toMatchObject({ statusCode: status });

      expect(generateContent).toHaveBeenCalledTimes(1);
    }

    expect(() =>
      resolveConfiguredGeminiModels({ models: ['', 'your_available_flash_model', 'bad model!'] })
    ).toThrowError(AppError);

    expect(classifyGeminiError({ status: 401, message: 'Unauthorized' }).shouldFallback).toBe(
      false
    );
    expect(classifyGeminiError({ status: 429, message: 'Quota exceeded' }).category).toBe(
      'QUOTA_EXHAUSTED'
    );
  });
});

describe('Test 5: All Gemini models fail -> preserves transcript & retry skips Groq transcription', () => {
  let app;
  let transcribeSpy;
  let generateSpy;

  beforeAll(async () => {
    process.env.NODE_ENV = 'test';

    vi.resetModules();

    vi.doMock('../services/cloudinary.service.js', () => ({
      uploadAudioBuffer: vi.fn(async () => ({
        audioUrl: 'https://res.cloudinary.com/demo/video/upload/retry-test.mp3',
        cloudinaryPublicId: 'meetflow/test/retry-test',
        format: 'mp3',
        duration: 18,
        bytes: 512,
      })),
      deleteAudioFromCloudinary: vi.fn(async () => {}),
    }));

    transcribeSpy = vi.fn(async () => ({
      transcript: 'Alice: Please ship the release notes by 2026-12-22.',
      segments: [{ start: 0, end: 4, text: 'Alice: Please ship the release notes by 2026-12-22.' }],
      duration: 18,
      model: 'whisper-large-v3-turbo',
    }));

    vi.doMock('../services/groq.service.js', () => ({
      transcribeAudioFromUrl: transcribeSpy,
    }));

    let failAllGemini = true;
    generateSpy = vi.fn(async () => {
      if (failAllGemini) {
        const err = new Error('503 Service Unavailable');
        err.status = 503;
        throw err;
      }
      return { text: JSON.stringify(VALID_AI_PAYLOAD) };
    });

    vi.doMock('@google/genai', () => ({
      GoogleGenAI: vi.fn(() => ({
        models: { generateContent: generateSpy },
      })),
    }));

    const { env } = await import('../config/env.js');
    env.geminiModel = 'gemini-3.5-flash-lite';
    env.geminiFallbackModels = ['gemini-3.5-flash'];

    const { createApp } = await import('../app.js');
    await mongoose.connect(env.mongodbUri, {
      dbName: 'meetflow_test_gemini_retry',
      serverSelectionTimeoutMS: 10000,
    });
    await mongoose.connection.dropDatabase();
    app = createApp();

    // Attach toggle onto spy helper
    generateSpy.setFailAll = (val) => {
      failAllGemini = val;
    };
  });

  beforeEach(() => {
    transcribeSpy.mockClear();
    generateSpy.mockClear();
  });

  afterAll(async () => {
    vi.doUnmock('../services/cloudinary.service.js');
    vi.doUnmock('../services/groq.service.js');
    vi.doUnmock('@google/genai');
    if (mongoose.connection.readyState === 1) {
      await mongoose.connection.dropDatabase();
      await mongoose.disconnect();
    }
  });

  async function waitForStatus(agent, meetingId, targets) {
    for (let i = 0; i < 40; i += 1) {
      const res = await agent.get(`/api/meetings/${meetingId}/status`);
      if (targets.includes(res.body?.data?.processingStatus)) {
        return res.body.data;
      }
      await new Promise((r) => setTimeout(r, 80));
    }
    throw new Error('Timed out polling meeting status');
  }

  it('preserves transcript when all Gemini models fail and retries Gemini only without re-running Groq', async () => {
    const agent = request.agent(app);
    await agent.post('/api/auth/register').send({
      name: 'Retry Owner',
      email: 'retry.owner@example.com',
      password: 'Password123!',
    });

    const uploadRes = await agent
      .post('/api/meetings/upload')
      .field('title', 'Fallback Retry Test')
      .attach('audio', Buffer.from('fake-audio'), {
        filename: 'retry.mp3',
        contentType: 'audio/mpeg',
      });
    expect(uploadRes.status).toBe(201);
    const meetingId = uploadRes.body.data.meeting._id;

    const failedStatus = await waitForStatus(agent, meetingId, ['FAILED']);
    expect(failedStatus.processingStatus).toBe('FAILED');
    expect(failedStatus.processingError).toContain('overloaded');

    // Groq ran once; Gemini attempted primary + fallback
    expect(transcribeSpy).toHaveBeenCalledTimes(1);
    expect(generateSpy).toHaveBeenCalledTimes(2);

    // Transcript must be preserved in MongoDB
    const failedMeetingRes = await agent.get(`/api/meetings/${meetingId}`);
    expect(failedMeetingRes.body.data.meeting.transcript).toContain('ship the release notes');
    expect(failedMeetingRes.body.data.meeting.processingLock?.locked).toBe(false);

    // Now allow Gemini to succeed and trigger retry endpoint
    generateSpy.setFailAll(false);
    const retryRes = await agent.post(`/api/meetings/${meetingId}/retry`);
    expect(retryRes.status).toBe(200);

    const completedStatus = await waitForStatus(agent, meetingId, ['COMPLETED', 'FAILED']);
    expect(completedStatus.processingStatus).toBe('COMPLETED');

    // Groq MUST NOT have been called again; only Gemini ran on retry
    expect(transcribeSpy).toHaveBeenCalledTimes(1);
    expect(generateSpy).toHaveBeenCalledTimes(3);

    const completedMeetingRes = await agent.get(`/api/meetings/${meetingId}`);
    expect(completedMeetingRes.body.data.meeting.summary.executiveSummary).toContain(
      'Q1 release milestones'
    );
  });
});
