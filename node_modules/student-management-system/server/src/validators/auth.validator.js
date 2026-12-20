import { z } from 'zod';
import { SHIFTS } from '../utils/constants.js';
import { objectIdSchema } from './common.validator.js';
import { createStudentSchema } from './student.validator.js';

export const loginSchema = z.object({
  email: z
    .string({ required_error: 'Email is required' })
    .trim()
    .email('Please provide a valid email address')
    .toLowerCase(),
  password: z.string({ required_error: 'Password is required' }).min(1, 'Password is required'),
});

// Body "role" is intentionally stripped/ignored on both public signup endpoints
export const registerAdminSchema = z.object({
  name: z
    .string({ required_error: 'Name is required' })
    .trim()
    .min(2, 'Name must be at least 2 characters')
    .max(100, 'Name must be at most 100 characters'),
  email: z
    .string({ required_error: 'Email is required' })
    .trim()
    .email('Please provide a valid email address')
    .toLowerCase(),
  password: z
    .string({ required_error: 'Password is required' })
    .min(8, 'Admin password must be at least 8 characters')
    .max(128, 'Password must be at most 128 characters'),
});

export const bootstrapSuperadminSchema = registerAdminSchema.extend({
  setupKey: z.string({ required_error: 'Setup key is required' }).trim().min(1),
});

export const registerStudentAccountSchema = z
  .object({
    name: z
      .string({ required_error: 'Name is required' })
      .trim()
      .min(2, 'Name must be at least 2 characters')
      .max(100, 'Name must be at most 100 characters'),
    email: z
      .string({ required_error: 'Email is required' })
      .trim()
      .email('Please provide a valid email address')
      .toLowerCase(),
    password: z
      .string({ required_error: 'Password is required' })
      .min(6, 'Password must be at least 6 characters')
      .max(128, 'Password must be at most 128 characters'),
    studentId: z.union([objectIdSchema, z.literal('')]).optional().transform((v) => v || undefined),
    studentProfile: createStudentSchema.optional(),
    // Optional flat profile fields for public self-registration form convenience
    rollNumber: z.string().trim().min(2).max(40).optional(),
    registrationNumber: z.string().trim().min(2).max(50).optional(),
    phone: z.string().trim().max(30).optional(),
    department: z
      .string()
      .trim()
      .min(2)
      .max(20)
      .transform((v) => v.toUpperCase())
      .optional(),
    semester: z.coerce.number().int().min(1).max(8).optional(),
    shift: z.enum(SHIFTS).optional(),
    session: z.string().trim().min(4).max(20).optional(),
  })
  .refine((data) => !(data.studentId && data.studentProfile), {
    message: 'Provide either an existing studentId or a new studentProfile, not both.',
    path: ['studentId'],
  });
