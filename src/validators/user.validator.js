import { z } from 'zod';
import { USER_APPROVAL_STATUSES } from '../models/User.js';
import { ROLES } from '../utils/constants.js';

export const listUsersQuerySchema = z.object({
  search: z.string().trim().optional(),
  role: z
    .union([z.enum(Object.values(ROLES)), z.literal('')])
    .optional()
    .transform((v) => v || undefined),
  status: z
    .union([z.enum(USER_APPROVAL_STATUSES), z.literal('')])
    .optional()
    .transform((v) => v || undefined),
  isApproved: z
    .enum(['true', 'false', ''])
    .optional()
    .transform((v) => (v === '' || v === undefined ? undefined : v === 'true')),
  isActive: z
    .enum(['true', 'false', ''])
    .optional()
    .transform((v) => (v === '' || v === undefined ? undefined : v === 'true')),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

export const approveUserSchema = z
  .object({
    isApproved: z.boolean().optional(),
    status: z.enum(['approved', 'rejected']).optional(),
  })
  .default({ isApproved: true, status: 'approved' });

export const updateUserRoleSchema = z.object({
  role: z.enum(Object.values(ROLES), {
    required_error: 'Role is required',
  }),
});

export const updateUserStatusSchema = z.object({
  isActive: z.boolean({
    required_error: 'isActive boolean value is required',
  }),
});
