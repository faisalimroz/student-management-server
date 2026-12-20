import { asyncHandler } from '../middleware/asyncHandler.js';
import * as courseService from '../services/course.service.js';

export const list = asyncHandler(async (req, res) => {
  const result = await courseService.listCourses(req.query);
  res.status(200).json({
    success: true,
    data: result.items,
    pagination: result.pagination,
  });
});

export const create = asyncHandler(async (req, res) => {
  const course = await courseService.createCourse(req.body);
  res.status(201).json({
    success: true,
    message: 'Course created successfully.',
    data: course,
  });
});

export const getById = asyncHandler(async (req, res) => {
  const course = await courseService.getCourseById(req.params.id);
  res.status(200).json({
    success: true,
    data: course,
  });
});

export const update = asyncHandler(async (req, res) => {
  const course = await courseService.updateCourse(req.params.id, req.body);
  res.status(200).json({
    success: true,
    message: 'Course updated successfully.',
    data: course,
  });
});

export const remove = asyncHandler(async (req, res) => {
  const result = await courseService.deleteCourse(req.params.id);
  res.status(200).json({
    success: true,
    message: 'Course deleted successfully.',
    data: result,
  });
});
