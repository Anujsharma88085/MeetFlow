import crypto from 'crypto';
import { Meeting } from '../models/Meeting.js';
import { Task } from '../models/Task.js';
import { transcribeAudioFromUrl } from './groq.service.js';
import { extractMeetingInsights } from './gemini.service.js';

const LOCK_TIMEOUT_MS = 10 * 60 * 1000;

async function acquireMeetingLock(meetingId) {
  const workerId = crypto.randomUUID();
  const staleBefore = new Date(Date.now() - LOCK_TIMEOUT_MS);

  const lockedMeeting = await Meeting.findOneAndUpdate(
    {
      _id: meetingId,
      $or: [
        { 'processingLock.locked': false },
        { 'processingLock.locked': { $exists: false } },
        { 'processingLock.lockedAt': { $lt: staleBefore } },
      ],
    },
    {
      $set: {
        processingStatus: 'PROCESSING',
        processingError: null,
        'processingLock.locked': true,
        'processingLock.lockedAt': new Date(),
        'processingLock.workerId': workerId,
      },
      $inc: { processingAttempts: 1 },
    },
    { new: true }
  );

  return lockedMeeting;
}

async function releaseMeetingLock(meetingId, updates = {}) {
  await Meeting.findByIdAndUpdate(meetingId, {
    $set: {
      ...updates,
      'processingLock.locked': false,
      'processingLock.lockedAt': null,
      'processingLock.workerId': null,
    },
  });
}

export async function processMeetingById(meetingId, { forceAnalyzeOnly = false } = {}) {
  const meeting = await acquireMeetingLock(meetingId);
  if (!meeting) {
    return null; // Already being processed by another worker
  }

  try {
    let transcript = (meeting.transcript || '').trim();

    // Stage 1: Groq Whisper Transcription (skip if transcript already exists)
    if (!transcript && !forceAnalyzeOnly) {
      await Meeting.findByIdAndUpdate(meeting._id, {
        $set: { processingStage: 'TRANSCRIBING' },
      });

      const transcriptionResult = await transcribeAudioFromUrl(meeting.audioUrl, {
        filename: meeting.audioMetadata?.originalFilename || 'meeting.mp3',
        mimeType: meeting.audioMetadata?.mimeType,
      });

      transcript = transcriptionResult.transcript;

      const audioMetaUpdate = {
        transcript: transcriptionResult.transcript,
        transcriptModel: transcriptionResult.model,
        transcriptSegments: transcriptionResult.segments,
      };
      if (transcriptionResult.duration && !meeting.audioMetadata?.duration) {
        audioMetaUpdate['audioMetadata.duration'] = transcriptionResult.duration;
      }

      // Persist intermediate transcript before Stage 2
      await Meeting.findByIdAndUpdate(meeting._id, { $set: audioMetaUpdate });
    }

    if (!transcript) {
      throw new Error('No transcript is available to analyze.');
    }

    // Stage 2: Gemini Meeting Intelligence
    await Meeting.findByIdAndUpdate(meeting._id, {
      $set: { processingStage: 'ANALYZING' },
    });

    const insights = await extractMeetingInsights({
      transcript,
      title: meeting.title,
      description: meeting.description,
      meetingDate: meeting.meetingDate,
    });

    // Stage 3: Save insights & create PENDING_REVIEW action items
    await Meeting.findByIdAndUpdate(meeting._id, {
      $set: { processingStage: 'SAVING' },
    });

    // Preserve CONFIRMED tasks; replace only unconfirmed items on regenerate/retry
    await Task.deleteMany({
      meeting: meeting._id,
      reviewStatus: { $ne: 'CONFIRMED' },
    });

    const existingConfirmed = await Task.find({
      meeting: meeting._id,
      reviewStatus: 'CONFIRMED',
    }).select('title');

    const confirmedTitles = new Set(
      existingConfirmed.map((t) => t.title.trim().toLowerCase())
    );

    const newActionItems = insights.actionItems
      .filter((item) => !confirmedTitles.has(item.title.trim().toLowerCase()))
      .map((item) => ({
        title: item.title,
        description: item.description,
        workspace: meeting.workspace,
        meeting: meeting._id,
        assignedTo: null,
        suggestedAssigneeName: item.suggestedAssigneeName,
        createdBy: meeting.createdBy,
        deadline: item.deadline,
        priority: item.priority,
        status: 'TODO',
        reviewStatus: 'PENDING_REVIEW',
        evidence: item.evidence,
        sourceTimestamp: item.sourceTimestamp,
        aiConfidence: item.aiConfidence,
      }));

    if (newActionItems.length > 0) {
      await Task.insertMany(newActionItems);
    }

    await releaseMeetingLock(meeting._id, {
      summary: insights.summary,
      keyPoints: insights.keyPoints,
      decisions: insights.decisions,
      processingStatus: 'COMPLETED',
      processingStage: 'COMPLETED',
      processingError: null,
      processedAt: new Date(),
    });

    return await Meeting.findById(meeting._id);
  } catch (err) {
    console.error(`[MeetingProcessor] Failed processing meeting ${meetingId}:`, err.message);
    await releaseMeetingLock(meeting._id, {
      processingStatus: 'FAILED',
      processingStage: 'FAILED',
      processingError: err.message || 'Meeting processing failed.',
    });
    return null;
  }
}

export function enqueueMeetingProcessing(meetingId, options = {}) {
  setImmediate(() => {
    processMeetingById(meetingId, options).catch((err) => {
      console.error(`[MeetingProcessor] Background error for ${meetingId}:`, err.message);
    });
  });
}
