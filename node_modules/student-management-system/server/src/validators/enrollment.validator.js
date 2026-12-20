import { z } from 'zod';
import { ENROLLMENT_STATUSES } from '../utils/constants.js';
import { objectIdSchema } from './common.validator.js';

export const createEnrollmentSchema = z.object({
  student: objectIdSchema,
  course: objectIdSchema,
  status: z.enum(ENROLLMENT_STATUSES).optional().default('enrolled'),
  enrolledAt: z.coerce.date().optional(),
});

export const updateEnrollmentSchema = z.object({
  status: z.enum(ENROLLMENT_STATUSES, {
    required_error: 'Enrollment status is required',
  }),
});

export const listEnrollmentsQuerySchema = z.object({
  studentId: z.union([objectIdSchema, z.literal('')]).optional().transform((v) => v || undefined),
  courseId: z.union([objectIdSchema, z.literal('')]).optional().transform((v) => v || undefined),
  status: z
    .union([z.enum(ENROLLMENT_STATUSES), z.literal('')])
    .optional()
    .transform((v) => v || undefined),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(200).default(50),
});
