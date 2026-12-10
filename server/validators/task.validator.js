import { z } from 'zod';

const nullableDate = z
  .union([z.string(), z.date(), z.null()])
  .optional()
  .refine(
    (val) => {
      if (val === undefined || val === null || val === '') return true;
      return !Number.isNaN(new Date(val).getTime());
    },
    { message: 'Invalid deadline date' }
  );

export const updateActionItemSchema = z.object({
  title: z.string().trim().min(2).max(240).optional(),
  description: z.string().trim().max(2000).optional(),
  assignedTo: z.string().nullable().optional(),
  deadline: nullableDate,
  priority: z.enum(['LOW', 'MEDIUM', 'HIGH']).optional(),
});

export const updateTaskSchema = z.object({
  title: z.string().trim().min(2).max(240).optional(),
  description: z.string().trim().max(2000).optional(),
  assignedTo: z.string().nullable().optional(),
  deadline: nullableDate,
  priority: z.enum(['LOW', 'MEDIUM', 'HIGH']).optional(),
  status: z.enum(['TODO', 'IN_PROGRESS', 'COMPLETED']).optional(),
});

export const listTasksQuerySchema = z.object({
  status: z.enum(['', 'TODO', 'IN_PROGRESS', 'COMPLETED']).optional().default(''),
  priority: z.enum(['', 'LOW', 'MEDIUM', 'HIGH']).optional().default(''),
  assignedTo: z.string().trim().optional().default(''),
  deadline: z.enum(['', 'overdue', 'today', 'week', 'upcoming']).optional().default(''),
  search: z.string().trim().optional().default(''),
  meetingId: z.string().trim().optional().default(''),
});
