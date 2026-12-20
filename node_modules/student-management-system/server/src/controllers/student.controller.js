import { asyncHandler } from '../middleware/asyncHandler.js';
import * as studentService from '../services/student.service.js';
import { AppError } from '../utils/AppError.js';
import { STAFF_ROLES } from '../utils/constants.js';

export const list = asyncHandler(async (req, res) => {
  const result = await studentService.listStudents(req.query);
  res.status(200).json({
    success: true,
    data: result.items,
    pagination: result.pagination,
  });
});

export const create = asyncHandler(async (req, res) => {
  const student = await studentService.createStudent(req.body);
  res.status(201).json({
    success: true,
    message: 'Student created successfully.',
    data: student,
  });
});

export const getMe = asyncHandler(async (req, res) => {
  const student = await studentService.resolveStudentForUser(req.user);
  if (!student) {
    throw new AppError(
      'No student record is linked to your account yet. Please contact an administrator.',
      404
    );
  }
  const detail = await studentService.getStudentById(student._id);
  res.status(200).json({
    success: true,
    data: detail,
  });
});

export const getById = asyncHandler(async (req, res) => {
  if (!STAFF_ROLES.includes(req.user.role)) {
    const ownStudent = await studentService.resolveStudentForUser(req.user);
    if (!ownStudent || ownStudent._id.toString() !== req.params.id) {
      throw new AppError('You do not have permission to view this student profile.', 403);
    }
  }
  const detail = await studentService.getStudentById(req.params.id);
  res.status(200).json({
    success: true,
    data: detail,
  });
});

export const update = asyncHandler(async (req, res) => {
  const student = await studentService.updateStudent(req.params.id, req.body);
  res.status(200).json({
    success: true,
    message: 'Student updated successfully.',
    data: student,
  });
});

export const remove = asyncHandler(async (req, res) => {
  const result = await studentService.deleteStudent(req.params.id);
  res.status(200).json({
    success: true,
    message: 'Student deleted successfully.',
    data: result,
  });
});
