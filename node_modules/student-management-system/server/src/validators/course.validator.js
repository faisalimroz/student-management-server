import { z } from 'zod';

const baseCourseFields = {
  code: z
    .string()
    .trim()
    .min(2, 'Course code is required')
    .max(30)
    .transform((v) => v.toUpperCase()),
  title: z.string().trim().min(2, 'Course title is required').max(150),
  credits: z.coerce
    .number()
    .min(0.5, 'Credits must be at least 0.5')
    .max(10, 'Credits cannot exceed 10'),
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
  instructorName: z.string().trim().min(2, 'Instructor name is required').max(120),
  capacity: z.coerce
    .number()
    .int('Capacity must be a whole number')
    .min(1, 'Capacity must be at least 1')
    .max(500, 'Capacity cannot exceed 500')
    .default(40),
  description: z.string().trim().max(1000).optional().default(''),
};

export const createCourseSchema = z.object(baseCourseFields);

export const updateCourseSchema = z.object({
  code: baseCourseFields.code.optional(),
  title: baseCourseFields.title.optional(),
  credits: baseCourseFields.credits.optional(),
  department: baseCourseFields.department.optional(),
  semester: baseCourseFields.semester.optional(),
  instructorName: baseCourseFields.instructorName.optional(),
  capacity: baseCourseFields.capacity.optional(),
  description: z.string().trim().max(1000).optional(),
});

export const listCoursesQuerySchema = z.object({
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
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(50),
});
