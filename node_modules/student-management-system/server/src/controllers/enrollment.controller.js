import { asyncHandler } from '../middleware/asyncHandler.js';
import * as enrollmentService from '../services/enrollment.service.js';
import { resolveStudentForUser } from '../services/student.service.js';
import { AppError } from '../utils/AppError.js';
import { STAFF_ROLES } from '../utils/constants.js';

export const list = asyncHandler(async (req, res) => {
  const query = { ...req.query };

  // Students can only view their own enrollments
  if (!STAFF_ROLES.includes(req.user.role)) {
    const ownStudent = await resolveStudentForUser(req.user);
    if (!ownStudent) {
      return res.status(200).json({
        success: true,
        data: [],
        pagination: { page: 1, limit: query.limit, total: 0, totalPages: 1 },
      });
    }
    if (query.studentId && query.studentId !== ownStudent._id.toString()) {
      throw new AppError('You do not have permission to view other students\' enrollments.', 403);
    }
    query.studentId = ownStudent._id.toString();
  }

  const result = await enrollmentService.listEnrollments(query);
  res.status(200).json({
    success: true,
    data: result.items,
    pagination: result.pagination,
  });
});

export const create = asyncHandler(async (req, res) => {
  const enrollment = await enrollmentService.createEnrollment(req.body);
  res.status(201).json({
    success: true,
    message: 'Student enrolled successfully.',
    data: enrollment,
  });
});

export const update = asyncHandler(async (req, res) => {
  const enrollment = await enrollmentService.updateEnrollment(req.params.id, req.body);
  res.status(200).json({
    success: true,
    message: 'Enrollment updated successfully.',
    data: enrollment,
  });
});

export const remove = asyncHandler(async (req, res) => {
  const result = await enrollmentService.deleteEnrollment(req.params.id);
  res.status(200).json({
    success: true,
    message: 'Enrollment removed successfully.',
    data: result,
  });
});
