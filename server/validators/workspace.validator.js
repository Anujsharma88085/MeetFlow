import { z } from 'zod';

export const updateWorkspaceSchema = z.object({
  name: z
    .string({ required_error: 'Workspace name is required' })
    .trim()
    .min(2, 'Workspace name must be at least 2 characters')
    .max(100, 'Workspace name cannot exceed 100 characters'),
});

export const addMemberSchema = z.object({
  email: z
    .string({ required_error: 'Member email is required' })
    .trim()
    .toLowerCase()
    .email('Please provide a valid email address'),
  role: z.enum(['MEMBER']).optional().default('MEMBER'),
});

export const switchWorkspaceSchema = z.object({
  workspaceId: z.string({ required_error: 'Workspace ID is required' }).trim().min(1),
});
