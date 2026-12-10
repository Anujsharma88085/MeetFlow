import mongoose from 'mongoose';
import { Meeting } from '../models/Meeting.js';
import { Task } from '../models/Task.js';
import { Workspace } from '../models/Workspace.js';
import { AppError } from '../utils/AppError.js';
import { deleteAudioFromCloudinary, uploadAudioBuffer } from './cloudinary.service.js';
import { enqueueMeetingProcessing } from './meetingProcessor.service.js';
import { matchSuggestedAssignee } from './assigneeMatcher.js';

export async function createMeetingFromUpload({ file, body, workspace, user }) {
  if (!file || !file.buffer || file.buffer.length === 0) {
    throw new AppError('Please attach a valid non-empty audio recording.', 400);
  }

  // Upload to Cloudinary first; if it fails, do not leave an unusable Meeting record
  const cloudResult = await uploadAudioBuffer(file.buffer, {
    originalFilename: file.originalname,
    workspaceId: workspace._id,
  });

  const meeting = await Meeting.create({
    title: body.title,
    description: body.description || '',
    workspace: workspace._id,
    createdBy: user._id,
    meetingDate: body.meetingDate ? new Date(body.meetingDate) : new Date(),
    audioUrl: cloudResult.audioUrl,
    cloudinaryPublicId: cloudResult.cloudinaryPublicId,
    audioMetadata: {
      format: cloudResult.format,
      duration: cloudResult.duration,
      bytes: cloudResult.bytes,
      originalFilename: file.originalname,
      mimeType: file.mimetype,
    },
    processingStatus: 'PROCESSING',
    processingStage: 'TRANSCRIBING',
    processingAttempts: 0,
  });

  enqueueMeetingProcessing(meeting._id);

  return meeting;
}

export async function createSampleMeeting({ workspace, user }) {
  const now = new Date();
  const inThreeDays = new Date(now.getTime() + 3 * 24 * 60 * 60 * 1000);
  const inSevenDays = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);

  const sampleTranscript = `Alex: Thanks everyone for joining our Q1 Launch Readiness sync. First item is the customer onboarding checklist.
Priya: I can finalize the interactive onboarding checklist and run QA with staging data by Friday.
Alex: Great, let's mark that as high priority. Also, we need to publish the updated REST API documentation before the beta invite wave goes out.
Jordan: I'll update the webhook examples and publish the API docs by next Tuesday.
Alex: Perfect. One key decision: let's lock the beta launch date for the 15th and freeze new feature merges 48 hours beforehand.
Priya: Agreed. Should we also schedule a quick security review of the OAuth callback URLs?
Alex: Yes, let's create a medium priority task to verify all production OAuth callback URLs, though we don't have an exact date yet—just before launch.`;

  const meeting = await Meeting.create({
    title: 'Sample Meeting: Q1 Beta Launch Readiness Sync',
    description:
      'Bundled sample meeting transcript demonstrating MeetFlow summary, decision, and human-in-the-loop task review without consuming AI credits.',
    workspace: workspace._id,
    createdBy: user._id,
    meetingDate: now,
    isSample: true,
    transcript: sampleTranscript,
    transcriptModel: 'bundled-sample-demo',
    transcriptSegments: [
      {
        start: 0,
        end: 14.5,
        text: 'Alex: Thanks everyone for joining our Q1 Launch Readiness sync. First item is the customer onboarding checklist.',
      },
      {
        start: 14.5,
        end: 29.0,
        text: 'Priya: I can finalize the interactive onboarding checklist and run QA with staging data by Friday.',
      },
      {
        start: 29.0,
        end: 47.0,
        text: "Jordan: I'll update the webhook examples and publish the API docs by next Tuesday.",
      },
      {
        start: 47.0,
        end: 65.0,
        text: "Alex: One key decision: let's lock the beta launch date for the 15th and freeze new feature merges 48 hours beforehand.",
      },
    ],
    summary: {
      executiveSummary:
        'The team aligned on Q1 beta launch readiness, confirmed a code freeze 48 hours prior to the 15th launch date, and assigned onboarding QA, API documentation, and OAuth security verification.',
      mainTopics: [
        'Customer onboarding checklist & staging QA',
        'REST API & webhook documentation',
        'Beta launch schedule & merge freeze',
        'OAuth callback security review',
      ],
      context: 'Demo sample meeting created locally without calling external AI APIs.',
    },
    keyPoints: [
      {
        title: 'Onboarding QA Readiness',
        description: 'Interactive onboarding checklist requires staging verification before Friday.',
      },
      {
        title: 'API Documentation',
        description: 'Webhook examples must be updated before beta invitations are sent.',
      },
      {
        title: 'Release Freeze Window',
        description: 'No new feature merges within 48 hours of the beta launch date.',
      },
    ],
    decisions: [
      {
        description: 'Lock beta launch for the 15th with a 48-hour feature merge freeze beforehand.',
        context: 'Ensures release stability before external beta users onboard.',
        evidence:
          "let's lock the beta launch date for the 15th and freeze new feature merges 48 hours beforehand.",
      },
    ],
    processingStatus: 'COMPLETED',
    processingStage: 'COMPLETED',
    processedAt: now,
  });

  await Task.insertMany([
    {
      title: 'Finalize interactive onboarding checklist & staging QA',
      description: 'Complete the customer onboarding checklist and validate it with staging data.',
      workspace: workspace._id,
      meeting: meeting._id,
      assignedTo: null,
      suggestedAssigneeName: user.name.split(' ')[0],
      createdBy: user._id,
      deadline: inThreeDays,
      priority: 'HIGH',
      status: 'TODO',
      reviewStatus: 'PENDING_REVIEW',
      evidence:
        'Priya: I can finalize the interactive onboarding checklist and run QA with staging data by Friday.',
      sourceTimestamp: '00:14',
      aiConfidence: 0.94,
      isSample: true,
    },
    {
      title: 'Update webhook examples and publish REST API documentation',
      description: 'Refresh webhook payload examples and publish docs ahead of beta invites.',
      workspace: workspace._id,
      meeting: meeting._id,
      assignedTo: null,
      suggestedAssigneeName: 'Jordan',
      createdBy: user._id,
      deadline: inSevenDays,
      priority: 'MEDIUM',
      status: 'TODO',
      reviewStatus: 'PENDING_REVIEW',
      evidence: "Jordan: I'll update the webhook examples and publish the API docs by next Tuesday.",
      sourceTimestamp: '00:29',
      aiConfidence: 0.91,
      isSample: true,
    },
    {
      title: 'Verify production OAuth callback URLs',
      description: 'Run a security verification pass over all configured OAuth callback URLs.',
      workspace: workspace._id,
      meeting: meeting._id,
      assignedTo: null,
      suggestedAssigneeName: null,
      createdBy: user._id,
      deadline: null,
      priority: 'MEDIUM',
      status: 'TODO',
      reviewStatus: 'PENDING_REVIEW',
      evidence:
        "Yes, let's create a medium priority task to verify all production OAuth callback URLs, though we don't have an exact date yet",
      sourceTimestamp: '00:55',
      aiConfidence: 0.86,
      isSample: true,
    },
  ]);

  return meeting;
}

export async function listWorkspaceMeetings(workspaceId, { search, status, sort, page, limit }) {
  const filter = { workspace: workspaceId };
  if (search) {
    const escaped = search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    filter.title = { $regex: escaped, $options: 'i' };
  }
  if (status) {
    filter.processingStatus = status;
  }

  const sortMap = {
    newest: { meetingDate: -1, createdAt: -1 },
    oldest: { meetingDate: 1, createdAt: 1 },
    title: { title: 1 },
  };
  const sortObj = sortMap[sort] || sortMap.newest;
  const skip = (page - 1) * limit;

  const [meetings, total] = await Promise.all([
    Meeting.find(filter)
      .select('-transcriptSegments')
      .populate('createdBy', 'name email')
      .sort(sortObj)
      .skip(skip)
      .limit(limit)
      .lean(),
    Meeting.countDocuments(filter),
  ]);

  const meetingIds = meetings.map((m) => m._id);
  const taskCounts = await Task.aggregate([
    {
      $match: {
        meeting: { $in: meetingIds },
        reviewStatus: { $ne: 'REJECTED' },
      },
    },
    {
      $group: {
        _id: { meeting: '$meeting', reviewStatus: '$reviewStatus' },
        count: { $sum: 1 },
      },
    },
  ]);

  const countsMap = new Map();
  for (const row of taskCounts) {
    const key = row._id.meeting.toString();
    if (!countsMap.has(key)) {
      countsMap.set(key, { pendingReviewCount: 0, confirmedTaskCount: 0 });
    }
    const entry = countsMap.get(key);
    if (row._id.reviewStatus === 'PENDING_REVIEW') entry.pendingReviewCount = row.count;
    if (row._id.reviewStatus === 'CONFIRMED') entry.confirmedTaskCount = row.count;
  }

  const enriched = meetings.map((m) => {
    const c = countsMap.get(m._id.toString()) || {
      pendingReviewCount: 0,
      confirmedTaskCount: 0,
    };
    return {
      ...m,
      pendingReviewCount: c.pendingReviewCount,
      confirmedTaskCount: c.confirmedTaskCount,
      totalExtractedTasks: c.pendingReviewCount + c.confirmedTaskCount,
    };
  });

  return {
    meetings: enriched,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit) || 1,
    },
  };
}

export async function getWorkspaceMeetingById(workspaceId, meetingId) {
  if (!mongoose.Types.ObjectId.isValid(meetingId)) {
    throw new AppError('Invalid meeting ID.', 400);
  }

  const meeting = await Meeting.findOne({
    _id: meetingId,
    workspace: workspaceId,
  })
    .populate('createdBy', 'name email')
    .lean();

  if (!meeting) {
    throw new AppError('Meeting not found in this workspace.', 404);
  }

  const tasks = await Task.find({ meeting: meeting._id })
    .select('reviewStatus status')
    .lean();

  const stats = {
    pendingReviewCount: tasks.filter((t) => t.reviewStatus === 'PENDING_REVIEW').length,
    confirmedTaskCount: tasks.filter((t) => t.reviewStatus === 'CONFIRMED').length,
    rejectedCount: tasks.filter((t) => t.reviewStatus === 'REJECTED').length,
  };

  return { ...meeting, taskStats: stats };
}

export async function getMeetingProcessingStatus(workspaceId, meetingId) {
  if (!mongoose.Types.ObjectId.isValid(meetingId)) {
    throw new AppError('Invalid meeting ID.', 400);
  }

  const meeting = await Meeting.findOne({
    _id: meetingId,
    workspace: workspaceId,
  })
    .select(
      'processingStatus processingStage processingError processingAttempts processedAt'
    )
    .lean();

  if (!meeting) {
    throw new AppError('Meeting not found.', 404);
  }

  return meeting;
}

export async function updateMeetingTranscript(workspaceId, meetingId, transcript) {
  if (!mongoose.Types.ObjectId.isValid(meetingId)) {
    throw new AppError('Invalid meeting ID.', 400);
  }

  const meeting = await Meeting.findOneAndUpdate(
    { _id: meetingId, workspace: workspaceId },
    { $set: { transcript: transcript.trim() } },
    { new: true }
  );

  if (!meeting) {
    throw new AppError('Meeting not found.', 404);
  }

  return meeting;
}

export async function regenerateMeetingInsights(workspaceId, meetingId) {
  if (!mongoose.Types.ObjectId.isValid(meetingId)) {
    throw new AppError('Invalid meeting ID.', 400);
  }

  const meeting = await Meeting.findOne({ _id: meetingId, workspace: workspaceId });
  if (!meeting) {
    throw new AppError('Meeting not found.', 404);
  }
  if (!meeting.transcript || !meeting.transcript.trim()) {
    throw new AppError('Meeting has no transcript to analyze.', 400);
  }
  if (meeting.processingStatus === 'PROCESSING' && meeting.processingLock?.locked) {
    throw new AppError('Meeting is already being processed.', 409);
  }

  meeting.processingStatus = 'PROCESSING';
  meeting.processingStage = 'ANALYZING';
  meeting.processingError = null;
  await meeting.save();

  enqueueMeetingProcessing(meeting._id, { forceAnalyzeOnly: true });

  return meeting;
}

export async function retryMeetingProcessing(workspaceId, meetingId) {
  if (!mongoose.Types.ObjectId.isValid(meetingId)) {
    throw new AppError('Invalid meeting ID.', 400);
  }

  const meeting = await Meeting.findOne({ _id: meetingId, workspace: workspaceId });
  if (!meeting) {
    throw new AppError('Meeting not found.', 404);
  }
  if (meeting.processingStatus === 'PROCESSING' && meeting.processingLock?.locked) {
    throw new AppError('Meeting is currently being processed.', 409);
  }

  const hasTranscript = Boolean(meeting.transcript && meeting.transcript.trim());
  meeting.processingStatus = 'PROCESSING';
  meeting.processingStage = hasTranscript ? 'ANALYZING' : 'TRANSCRIBING';
  meeting.processingError = null;
  await meeting.save();

  enqueueMeetingProcessing(meeting._id, { forceAnalyzeOnly: hasTranscript });

  return meeting;
}

export async function deleteWorkspaceMeeting(workspaceId, meetingId) {
  if (!mongoose.Types.ObjectId.isValid(meetingId)) {
    throw new AppError('Invalid meeting ID.', 400);
  }

  const meeting = await Meeting.findOne({ _id: meetingId, workspace: workspaceId });
  if (!meeting) {
    throw new AppError('Meeting not found.', 404);
  }

  await Task.deleteMany({ meeting: meeting._id, workspace: workspaceId });

  if (meeting.cloudinaryPublicId) {
    await deleteAudioFromCloudinary(meeting.cloudinaryPublicId);
  }

  await Meeting.deleteOne({ _id: meeting._id });
}

export async function getMeetingActionItems(workspaceId, meetingId) {
  if (!mongoose.Types.ObjectId.isValid(meetingId)) {
    throw new AppError('Invalid meeting ID.', 400);
  }

  const meeting = await Meeting.findOne({ _id: meetingId, workspace: workspaceId }).select('_id');
  if (!meeting) {
    throw new AppError('Meeting not found.', 404);
  }

  const [workspace, actionItems] = await Promise.all([
    Workspace.findById(workspaceId).populate('members.user', 'name email profileImage'),
    Task.find({ meeting: meetingId, workspace: workspaceId })
      .populate('assignedTo', 'name email profileImage')
      .sort({ createdAt: 1 })
      .lean(),
  ]);

  const members = workspace?.members || [];

  return actionItems.map((item) => ({
    ...item,
    assigneeMatch: matchSuggestedAssignee(item.suggestedAssigneeName, members),
  }));
}
