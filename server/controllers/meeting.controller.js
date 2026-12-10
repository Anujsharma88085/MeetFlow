import { asyncHandler } from '../utils/asyncHandler.js';
import { uploadMeetingMetaSchema } from '../validators/meeting.validator.js';
import {
  createMeetingFromUpload,
  createSampleMeeting,
  deleteWorkspaceMeeting,
  getMeetingActionItems,
  getMeetingProcessingStatus,
  getWorkspaceMeetingById,
  listWorkspaceMeetings,
  regenerateMeetingInsights,
  retryMeetingProcessing,
  updateMeetingTranscript,
} from '../services/meeting.service.js';

export const uploadMeeting = asyncHandler(async (req, res) => {
  const parsedMeta = uploadMeetingMetaSchema.parse(req.body);
  const meeting = await createMeetingFromUpload({
    file: req.file,
    body: parsedMeta,
    workspace: req.workspace,
    user: req.user,
  });

  res.status(201).json({
    success: true,
    message: 'Meeting uploaded. AI processing has started.',
    data: { meeting },
  });
});

export const createSample = asyncHandler(async (req, res) => {
  const meeting = await createSampleMeeting({
    workspace: req.workspace,
    user: req.user,
  });

  res.status(201).json({
    success: true,
    message: 'Sample meeting created with bundled demo transcript.',
    data: { meeting },
  });
});

export const getMeetings = asyncHandler(async (req, res) => {
  const result = await listWorkspaceMeetings(req.workspace._id, req.validatedQuery);
  res.status(200).json({
    success: true,
    data: result,
  });
});

export const getMeetingById = asyncHandler(async (req, res) => {
  const meeting = await getWorkspaceMeetingById(req.workspace._id, req.params.meetingId);
  res.status(200).json({
    success: true,
    data: { meeting },
  });
});

export const getMeetingStatus = asyncHandler(async (req, res) => {
  const status = await getMeetingProcessingStatus(req.workspace._id, req.params.meetingId);
  res.status(200).json({
    success: true,
    data: status,
  });
});

export const patchTranscript = asyncHandler(async (req, res) => {
  const meeting = await updateMeetingTranscript(
    req.workspace._id,
    req.params.meetingId,
    req.body.transcript
  );
  res.status(200).json({
    success: true,
    message: 'Transcript updated successfully.',
    data: { meeting },
  });
});

export const regenerateInsights = asyncHandler(async (req, res) => {
  const meeting = await regenerateMeetingInsights(req.workspace._id, req.params.meetingId);
  res.status(200).json({
    success: true,
    message: 'AI insight regeneration started.',
    data: { meeting },
  });
});

export const retryProcessing = asyncHandler(async (req, res) => {
  const meeting = await retryMeetingProcessing(req.workspace._id, req.params.meetingId);
  res.status(200).json({
    success: true,
    message: 'Meeting processing retry started.',
    data: { meeting },
  });
});

export const deleteMeeting = asyncHandler(async (req, res) => {
  await deleteWorkspaceMeeting(req.workspace._id, req.params.meetingId);
  res.status(200).json({
    success: true,
    message: 'Meeting and associated tasks deleted.',
  });
});

export const listActionItems = asyncHandler(async (req, res) => {
  const actionItems = await getMeetingActionItems(req.workspace._id, req.params.meetingId);
  res.status(200).json({
    success: true,
    data: { actionItems },
  });
});
