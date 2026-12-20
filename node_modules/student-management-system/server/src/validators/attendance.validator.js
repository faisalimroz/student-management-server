import { z } from 'zod';
import { ATTENDANCE_STATUSES } from '../utils/constants.js';
import { objectIdSchema } from './common.validator.js';

const dateStringSchema = z
  .string({ required_error: 'Date is required' })
  .trim()
  .refine((val) => /^\d{4}-\d{2}-\d{2}/.test(val) && !Number.isNaN(Date.parse(val)), {
    message: 'Date must be a valid YYYY-MM-DD string',
  });

export const bulkAttendanceSchema = z.object({
  courseId: objectIdSchema,
  date: dateStringSchema,
  records: z
    .array(
      z.object({
        studentId: objectIdSchema,
        status: z.enum(ATTENDANCE_STATUSES),
      })
    )
    .min(1, 'At least one attendance record is required'),
});

export const listAttendanceQuerySchema = z.object({
  courseId: z.union([objectIdSchema, z.literal('')]).optional().transform((v) => v || undefined),
  studentId: z.union([objectIdSchema, z.literal('')]).optional().transform((v) => v || undefined),
  date: z
    .union([dateStringSchema, z.literal('')])
    .optional()
    .transform((v) => v || undefined),
  startDate: z
    .union([dateStringSchema, z.literal('')])
    .optional()
    .transform((v) => v || undefined),
  endDate: z
    .union([dateStringSchema, z.literal('')])
    .optional()
    .transform((v) => v || undefined),
});
