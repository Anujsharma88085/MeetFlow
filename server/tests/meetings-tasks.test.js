import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import mongoose from 'mongoose';
import request from 'supertest';

// Mock external AI & storage services before importing app/routes
vi.mock('../services/cloudinary.service.js', () => ({
  uploadAudioBuffer: vi.fn(async () => ({
    audioUrl: 'https://res.cloudinary.com/demo/video/upload/sample.mp3',
    cloudinaryPublicId: 'meetflow/test/sample',
    format: 'mp3',
    duration: 42.5,
    bytes: 1024,
  })),
  deleteAudioFromCloudinary: vi.fn(async () => {}),
}));

vi.mock('../services/groq.service.js', () => ({
  transcribeAudioFromUrl: vi.fn(async () => ({
    transcript:
      'Alice: Bob please finalize the deployment guide by 2026-12-20. We decided to use Node 22.',
    segments: [{ start: 0, end: 5.5, text: 'Alice: Bob please finalize the deployment guide.' }],
    duration: 42.5,
    model: 'whisper-large-v3-turbo',
  })),
}));

vi.mock('../services/gemini.service.js', () => ({
  extractMeetingInsights: vi.fn(async () => ({
    summary: {
      executiveSummary: 'Reviewed deployment guide ownership and Node runtime decision.',
      mainTopics: ['Deployment guide', 'Runtime version'],
      context: 'Engineering sync',
    },
    keyPoints: [{ title: 'Deployment', description: 'Needs guide before release.' }],
    decisions: [
      {
        description: 'Standardize on Node 22',
        context: 'LTS support',
        evidence: 'We decided to use Node 22.',
      },
    ],
    actionItems: [
      {
        title: 'Finalize deployment guide',
        description: 'Write step-by-step Render & Vercel deployment instructions.',
        suggestedAssigneeName: 'Bob',
        deadline: new Date('2026-12-20T23:59:59.000Z'),
        priority: 'HIGH',
        evidence: 'Bob please finalize the deployment guide by 2026-12-20.',
        sourceTimestamp: '00:02',
        aiConfidence: 0.94,
      },
    ],
  })),
}));

const { env } = await import('../config/env.js');
const { createApp } = await import('../app.js');

async function waitForMeetingStatus(agent, meetingId, target = 'COMPLETED') {
  for (let i = 0; i < 40; i += 1) {
    const res = await agent.get(`/api/meetings/${meetingId}/status`);
    if (res.body?.data?.processingStatus === target) {
      return res.body.data;
    }
    if (res.body?.data?.processingStatus === 'FAILED') {
      throw new Error(`Meeting processing failed: ${res.body.data.processingError}`);
    }
    await new Promise((r) => setTimeout(r, 100));
  }
  throw new Error(`Timed out waiting for meeting ${meetingId} to reach ${target}`);
}

let app;

describe('Meetings, AI Processing, Review, Tasks & Dashboard APIs', () => {
  beforeAll(async () => {
    process.env.NODE_ENV = 'test';
    await mongoose.connect(env.mongodbUri, {
      dbName: 'meetflow_test_e2e_mocked',
      serverSelectionTimeoutMS: 10000,
    });
    await mongoose.connection.dropDatabase();
    app = createApp();
  });

  afterAll(async () => {
    if (mongoose.connection.readyState === 1) {
      await mongoose.connection.dropDatabase();
      await mongoose.disconnect();
    }
  });

  it('executes upload -> mocked AI pipeline -> human review -> task lifecycle -> dashboard', async () => {
    const ownerAgent = request.agent(app);
    const memberAgent = request.agent(app);

    const regOwner = await ownerAgent.post('/api/auth/register').send({
      name: 'Alice Owner',
      email: 'alice.flow@example.com',
      password: 'Password123!',
      workspaceName: 'Flow Team',
    });
    const wsId = regOwner.body.data.workspace.id;

    const regMember = await memberAgent.post('/api/auth/register').send({
      name: 'Bob Engineer',
      email: 'bob.flow@example.com',
      password: 'Password123!',
    });
    const bobId = regMember.body.data.user.id;

    await ownerAgent.post('/api/workspaces/members').send({ email: 'bob.flow@example.com' });
    await memberAgent.post('/api/workspaces/switch').send({ workspaceId: wsId });

    // Upload audio meeting
    const uploadRes = await ownerAgent
      .post('/api/meetings/upload')
      .field('title', 'Release Sync')
      .field('description', 'Release checklist')
      .attach('audio', Buffer.from('fake-mp3-bytes'), {
        filename: 'release.mp3',
        contentType: 'audio/mpeg',
      });

    expect(uploadRes.status).toBe(201);
    const meetingId = uploadRes.body.data.meeting._id;

    // Poll until background AI processing finishes
    await waitForMeetingStatus(ownerAgent, meetingId, 'COMPLETED');

    const detailsRes = await ownerAgent.get(`/api/meetings/${meetingId}`);
    expect(detailsRes.status).toBe(200);
    expect(detailsRes.body.data.meeting.processingStatus).toBe('COMPLETED');
    expect(detailsRes.body.data.meeting.summary.executiveSummary).toContain('deployment guide');

    // Action items should be PENDING_REVIEW, NOT yet confirmed tasks
    const itemsRes = await ownerAgent.get(`/api/meetings/${meetingId}/action-items`);
    expect(itemsRes.status).toBe(200);
    const actionItem = itemsRes.body.data.actionItems[0];
    expect(actionItem.reviewStatus).toBe('PENDING_REVIEW');
    expect(actionItem.assigneeMatch.status).toBe('SINGLE_MATCH');
    expect(actionItem.assigneeMatch.candidates[0].id).toBe(bobId);

    const beforeConfirmTasks = await ownerAgent.get('/api/tasks');
    expect(beforeConfirmTasks.body.data.tasks.length).toBe(0);

    // Confirm action item & assign to Bob
    const confirmRes = await ownerAgent
      .post(`/api/action-items/${actionItem._id}/confirm`)
      .send({ assignedTo: bobId, priority: 'HIGH' });
    expect(confirmRes.status).toBe(200);
    expect(confirmRes.body.data.task.reviewStatus).toBe('CONFIRMED');
    const taskId = confirmRes.body.data.task._id;

    // Member updates their own task status
    const memberStatusRes = await memberAgent
      .patch(`/api/tasks/${taskId}`)
      .send({ status: 'IN_PROGRESS' });
    expect(memberStatusRes.status).toBe(200);
    expect(memberStatusRes.body.data.task.status).toBe('IN_PROGRESS');

    // Member cannot edit title (403)
    const memberEditTitleRes = await memberAgent
      .patch(`/api/tasks/${taskId}`)
      .send({ title: 'Changed by member' });
    expect(memberEditTitleRes.status).toBe(403);

    // Regenerate AI insights preserves already CONFIRMED task
    const regenRes = await ownerAgent.post(`/api/meetings/${meetingId}/regenerate`);
    expect(regenRes.status).toBe(200);
    await waitForMeetingStatus(ownerAgent, meetingId, 'COMPLETED');

    const tasksAfterRegen = await ownerAgent.get('/api/tasks');
    expect(tasksAfterRegen.body.data.tasks.length).toBe(1);
    expect(tasksAfterRegen.body.data.tasks[0].status).toBe('IN_PROGRESS');

    // Dashboard reflects real counts
    const dashStats = await ownerAgent.get('/api/dashboard/stats');
    expect(dashStats.status).toBe(200);
    expect(dashStats.body.data.counts.totalMeetings).toBe(1);
    expect(dashStats.body.data.counts.totalTasks).toBe(1);
    expect(dashStats.body.data.counts.inProgressTasks).toBe(1);
  });
});
