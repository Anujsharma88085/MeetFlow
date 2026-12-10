import mongoose from 'mongoose';

const transcriptSegmentSchema = new mongoose.Schema(
  {
    start: { type: Number, default: 0 },
    end: { type: Number, default: 0 },
    text: { type: String, required: true },
  },
  { _id: false }
);

const keyPointSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true },
    description: { type: String, default: '', trim: true },
  },
  { _id: false }
);

const decisionSchema = new mongoose.Schema(
  {
    description: { type: String, required: true, trim: true },
    context: { type: String, default: '', trim: true },
    evidence: { type: String, default: '', trim: true },
  },
  { _id: false }
);

const meetingSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: [true, 'Meeting title is required'],
      trim: true,
      minlength: [2, 'Meeting title must be at least 2 characters'],
      maxlength: [200, 'Meeting title cannot exceed 200 characters'],
    },
    description: {
      type: String,
      trim: true,
      maxlength: [2000, 'Description cannot exceed 2000 characters'],
      default: '',
    },
    workspace: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Workspace',
      required: true,
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    meetingDate: {
      type: Date,
      required: true,
      default: Date.now,
    },
    audioUrl: {
      type: String,
      default: null,
    },
    cloudinaryPublicId: {
      type: String,
      default: null,
    },
    audioMetadata: {
      format: { type: String, default: null },
      duration: { type: Number, default: null },
      bytes: { type: Number, default: null },
      originalFilename: { type: String, default: null },
      mimeType: { type: String, default: null },
    },
    transcript: {
      type: String,
      default: '',
    },
    transcriptModel: {
      type: String,
      default: null,
    },
    transcriptSegments: {
      type: [transcriptSegmentSchema],
      default: [],
    },
    summary: {
      executiveSummary: { type: String, default: '' },
      mainTopics: { type: [String], default: [] },
      context: { type: String, default: '' },
    },
    keyPoints: {
      type: [keyPointSchema],
      default: [],
    },
    decisions: {
      type: [decisionSchema],
      default: [],
    },
    processingStatus: {
      type: String,
      enum: ['UPLOADED', 'PROCESSING', 'COMPLETED', 'FAILED'],
      default: 'UPLOADED',
    },
    processingStage: {
      type: String,
      enum: ['UPLOADING', 'TRANSCRIBING', 'ANALYZING', 'SAVING', 'COMPLETED', 'FAILED'],
      default: 'UPLOADING',
    },
    processingError: {
      type: String,
      default: null,
    },
    processingAttempts: {
      type: Number,
      default: 0,
    },
    processingLock: {
      locked: { type: Boolean, default: false },
      lockedAt: { type: Date, default: null },
      workerId: { type: String, default: null },
    },
    processedAt: {
      type: Date,
      default: null,
    },
    isSample: {
      type: Boolean,
      default: false,
    },
  },
  {
    timestamps: true,
  }
);

meetingSchema.index({ workspace: 1, meetingDate: -1 });
meetingSchema.index({ workspace: 1, processingStatus: 1 });
meetingSchema.index({ processingStatus: 1, 'processingLock.locked': 1 });

export const Meeting = mongoose.model('Meeting', meetingSchema);
