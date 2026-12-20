import { z } from 'zod';
import { SHIFTS, STUDENT_STATUSES } from '../utils/constants.js';

const baseStudentFields = {
  rollNumber: z.string().trim().min(2, 'Roll number is required').max(40),
  studentId: z.string().trim().min(2).max(40).optional(),
  registrationNumber: z
    .string()
    .trim()
    .min(2, 'Registration number is required')
    .max(50),
  fullName: z.string().trim().min(2, 'Full name is required').max(120),
  email: z.string().trim().email('Valid email is required').toLowerCase(),
  phone: z.string().trim().max(30).optional().default(''),
  department: z
    .string()
    .trim()
    .min(2, 'Department is required')
    .max(20)
    .transform((v) => v.toUpperCase()),
  semester: z.coerce
    .number()
    .int('Semester must be an integer')
    .min(1, 'Semester must be between 1 and 8')
    .max(8, 'Semester must be between 1 and 8'),
  shift: z.enum(SHIFTS).default('1st'),
  session: z.string().trim().min(4, 'Academic session is required (e.g., 2022-23)').max(20),
  status: z.enum(STUDENT_STATUSES).default('active'),
};

export const createStudentSchema = z
  .object({
    ...baseStudentFields,
    rollNumber: baseStudentFields.rollNumber.optional(),
  })
  .refine((data) => Boolean(data.rollNumber || data.studentId), {
    message: 'Roll number (or studentId) is required',
    path: ['rollNumber'],
  })
  .transform(({ studentId, rollNumber, ...rest }) => ({
    ...rest,
    rollNumber: rollNumber || studentId,
  }));

export const updateStudentSchema = z
  .object({
    rollNumber: baseStudentFields.rollNumber.optional(),
    studentId: baseStudentFields.studentId,
    registrationNumber: baseStudentFields.registrationNumber.optional(),
    fullName: baseStudentFields.fullName.optional(),
    email: baseStudentFields.email.optional(),
    phone: z.string().trim().max(30).optional(),
    department: baseStudentFields.department.optional(),
    semester: baseStudentFields.semester.optional(),
    shift: z.enum(SHIFTS).optional(),
    session: baseStudentFields.session.optional(),
    status: z.enum(STUDENT_STATUSES).optional(),
  })
  .transform(({ studentId, rollNumber, ...rest }) => ({
    ...rest,
    ...(rollNumber || studentId ? { rollNumber: rollNumber || studentId } : {}),
  }));

export const listStudentsQuerySchema = z.object({
  search: z.string().trim().optional(),
  department: z
    .string()
    .trim()
    .optional()
    .transform((v) => (v ? v.toUpperCase() : undefined)),
  semester: z
    .union([z.coerce.number().int().min(1).max(8), z.literal('')])
    .optional()
    .transform((v) => (v === '' ? undefined : v)),
  status: z
    .union([z.enum(STUDENT_STATUSES), z.literal('')])
    .optional()
    .transform((v) => (v === '' ? undefined : v)),
  shift: z
    .union([z.enum(SHIFTS), z.literal('')])
    .optional()
    .transform((v) => (v === '' ? undefined : v)),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(10),
});
