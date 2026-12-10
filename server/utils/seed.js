import mongoose from 'mongoose';
import { env, validateEnv } from '../config/env.js';
import { connectDB } from '../config/db.js';
import { User } from '../models/User.js';
import { Workspace } from '../models/Workspace.js';
import { Meeting } from '../models/Meeting.js';
import { Task } from '../models/Task.js';

const DEMO_EMAILS = [
  'alex@meetflow.demo',
  'priya@meetflow.demo',
  'jordan@meetflow.demo',
];

async function seedDemoData() {
  validateEnv({ exitOnError: false });
  await connectDB();

  console.log('[Seed] Cleaning previous demo records...');
  const existingDemoUsers = await User.find({ email: { $in: DEMO_EMAILS } }).select('_id');
  const demoUserIds = existingDemoUsers.map((u) => u._id);

  if (demoUserIds.length > 0) {
    const demoWorkspaces = await Workspace.find({ owner: { $in: demoUserIds } }).select('_id');
    const demoWsIds = demoWorkspaces.map((w) => w._id);
    await Task.deleteMany({ $or: [{ isSample: true }, { workspace: { $in: demoWsIds } }] });
    await Meeting.deleteMany({ $or: [{ isSample: true }, { workspace: { $in: demoWsIds } }] });
    await Workspace.deleteMany({ _id: { $in: demoWsIds } });
    await User.deleteMany({ _id: { $in: demoUserIds } });
  }

  console.log('[Seed] Creating demo users...');
  const alex = await User.create({
    name: 'Alex Morgan',
    email: 'alex@meetflow.demo',
    password: 'DemoUser123!',
    jobTitle: 'Engineering Manager',
  });
  const priya = await User.create({
    name: 'Priya Nair',
    email: 'priya@meetflow.demo',
    password: 'DemoUser123!',
    jobTitle: 'Product Lead',
  });
  const jordan = await User.create({
    name: 'Jordan Lee',
    email: 'jordan@meetflow.demo',
    password: 'DemoUser123!',
    jobTitle: 'Senior Backend Engineer',
  });

  const workspace = await Workspace.create({
    name: 'Acme Product Team (Demo)',
    owner: alex._id,
    members: [
      { user: alex._id, role: 'OWNER' },
      { user: priya._id, role: 'MEMBER' },
      { user: jordan._id, role: 'MEMBER' },
    ],
  });

  await User.updateMany(
    { _id: { $in: [alex._id, priya._id, jordan._id] } },
    { $set: { activeWorkspace: workspace._id } }
  );

  const now = new Date();
  const daysAgo = (n) => new Date(now.getTime() - n * 24 * 60 * 60 * 1000);
  const daysAhead = (n) => new Date(now.getTime() + n * 24 * 60 * 60 * 1000);

  console.log('[Seed] Creating sample meetings...');
  const meeting1 = await Meeting.create({
    title: '[Demo] Q1 Product Launch Alignment',
    description: 'Cross-functional sync on beta launch timeline, onboarding QA, and API docs.',
    workspace: workspace._id,
    createdBy: alex._id,
    meetingDate: daysAgo(4),
    isSample: true,
    audioMetadata: { duration: 1420, format: 'mp3', bytes: 8400000, originalFilename: 'q1-launch.mp3' },
    transcript:
      'Alex: Welcome everyone. Let us finalize the Q1 beta launch checklist.\nPriya: I will complete the customer onboarding QA checklist by next week.\nJordan: I am working on the webhook retry documentation and rate limiter updates.',
    transcriptModel: 'sample-seed-data',
    summary: {
      executiveSummary:
        'Aligned engineering and product teams on the Q1 beta release date, code freeze window, and customer onboarding milestones.',
      mainTopics: ['Beta launch date', 'Onboarding QA', 'Webhook documentation'],
      context: 'Seeded demo meeting data.',
    },
    keyPoints: [
      { title: 'Onboarding QA', description: 'Staging verification required before beta invites.' },
      { title: 'API Docs', description: 'Webhook retry examples need updating.' },
    ],
    decisions: [
      {
        description: 'Freeze feature merges 48 hours before beta release.',
        context: 'Protects production stability.',
        evidence: 'Let us freeze feature merges 48 hours before release.',
      },
    ],
    processingStatus: 'COMPLETED',
    processingStage: 'COMPLETED',
    processedAt: daysAgo(4),
  });

  const meeting2 = await Meeting.create({
    title: '[Demo] Architecture & Reliability Review',
    description: 'Reviewed MongoDB indexing, worker lock recovery, and error alerting.',
    workspace: workspace._id,
    createdBy: alex._id,
    meetingDate: daysAgo(1),
    isSample: true,
    audioMetadata: { duration: 960, format: 'wav', bytes: 6100000, originalFilename: 'arch-review.wav' },
    transcript:
      'Jordan: The atomic MongoDB lock prevents duplicate AI worker processing.\nAlex: Great. Priya, please review the error banner UX tomorrow.',
    transcriptModel: 'sample-seed-data',
    summary: {
      executiveSummary:
        'Confirmed atomic processing locks for background meeting workers and prioritized retry UX polish.',
      mainTopics: ['Worker locking', 'Retry UX', 'MongoDB indexes'],
      context: 'Seeded demo meeting data.',
    },
    keyPoints: [
      { title: 'Atomic Locks', description: 'Stale locks expire automatically after 10 minutes.' },
    ],
    decisions: [
      {
        description: 'Use MongoDB atomic locking instead of adding Redis for MVP.',
        context: 'Keeps deployment simple on a single backend instance.',
        evidence: 'Atomic MongoDB locking keeps our MVP infrastructure lean.',
      },
    ],
    processingStatus: 'COMPLETED',
    processingStage: 'COMPLETED',
    processedAt: daysAgo(1),
  });

  console.log('[Seed] Creating sample confirmed & pending-review tasks...');
  await Task.insertMany([
    {
      title: 'Complete customer onboarding QA pass',
      description: 'Verify signup, workspace setup, and sample meeting flow in staging.',
      workspace: workspace._id,
      meeting: meeting1._id,
      assignedTo: priya._id,
      suggestedAssigneeName: 'Priya',
      createdBy: alex._id,
      deadline: daysAhead(2),
      priority: 'HIGH',
      status: 'IN_PROGRESS',
      reviewStatus: 'CONFIRMED',
      evidence: 'Priya: I will complete the customer onboarding QA checklist by next week.',
      isSample: true,
    },
    {
      title: 'Publish webhook retry guide in API docs',
      description: 'Document exponential backoff and idempotency headers.',
      workspace: workspace._id,
      meeting: meeting1._id,
      assignedTo: jordan._id,
      suggestedAssigneeName: 'Jordan',
      createdBy: alex._id,
      deadline: daysAgo(2), // Intentionally overdue demo task
      priority: 'HIGH',
      status: 'TODO',
      reviewStatus: 'CONFIRMED',
      evidence: 'Jordan: I am working on the webhook retry documentation.',
      isSample: true,
    },
    {
      title: 'Verify MongoDB compound indexes in Atlas',
      description: 'Confirm workspace + deadline indexes are active on tasks collection.',
      workspace: workspace._id,
      meeting: meeting2._id,
      assignedTo: jordan._id,
      suggestedAssigneeName: 'Jordan',
      createdBy: alex._id,
      deadline: daysAgo(1),
      priority: 'MEDIUM',
      status: 'COMPLETED',
      reviewStatus: 'CONFIRMED',
      evidence: 'Jordan: The atomic MongoDB lock and indexes are ready.',
      isSample: true,
    },
    {
      title: 'Review failed-processing retry banner copy',
      description: 'Confirm error messages are clear for workspace owners.',
      workspace: workspace._id,
      meeting: meeting2._id,
      assignedTo: null,
      suggestedAssigneeName: 'Priya',
      createdBy: alex._id,
      deadline: daysAhead(4),
      priority: 'LOW',
      status: 'TODO',
      reviewStatus: 'PENDING_REVIEW',
      evidence: 'Alex: Priya, please review the error banner UX tomorrow.',
      aiConfidence: 0.92,
      isSample: true,
    },
  ]);

  console.log('[Seed] Demo data seeded successfully!');
  console.log('  Demo Owner Login:  alex@meetflow.demo / DemoUser123!');
  console.log('  Demo Member Login: priya@meetflow.demo / DemoUser123!');
  await mongoose.disconnect();
}

seedDemoData().catch((err) => {
  console.error('[Seed] Failed:', err.message);
  process.exit(1);
});
