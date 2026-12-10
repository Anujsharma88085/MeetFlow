import { z } from 'zod';

export const uploadMeetingMetaSchema = z.object({
  title: z
    .string({ required_error: 'Meeting title is required' })
    .trim()
    .min(2, 'Meeting title must be at least 2 characters')
    .max(200, 'Meeting title cannot exceed 200 characters'),
  description: z
    .string()
    .trim()
    .max(2000, 'Description cannot exceed 2000 characters')
    .optional()
    .default(''),
  meetingDate: z
    .string()
    .optional()
    .refine((val) => !val || !Number.isNaN(Date.parse(val)), {
      message: 'Invalid meeting date format',
    }),
});

export const updateTranscriptSchema = z.object({
  transcript: z
    .string({ required_error: 'Transcript text is required' })
    .trim()
    .min(10, 'Transcript must be at least 10 characters')
    .max(200000, 'Transcript exceeds maximum allowed length'),
});

export const listMeetingsQuerySchema = z.object({
  search: z.string().trim().optional().default(''),
  status: z.enum(['', 'UPLOADED', 'PROCESSING', 'COMPLETED', 'FAILED']).optional().default(''),
  sort: z.enum(['newest', 'oldest', 'title']).optional().default('newest'),
  page: z.coerce.number().int().min(1).optional().default(1),
  limit: z.coerce.number().int().min(1).max(50).optional().default(10),
});
