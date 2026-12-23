import { asyncHandler } from '../middleware/asyncHandler.js';
import * as authService from '../services/auth.service.js';

export const login = asyncHandler(async (req, res) => {
  const result = await authService.loginUser(req.body);
  res.status(200).json({
    success: true,
    message: 'Signed in successfully.',
    data: result,
  });
});

export const me = asyncHandler(async (req, res) => {
  const user = await authService.getCurrentUser(req.user._id);
  res.status(200).json({
    success: true,
    data: { user },
  });
});

export const registerAdmin = asyncHandler(async (req, res) => {
  const result = await authService.registerAdmin(req.body);
  res.status(201).json({
    success: true,
    message: 'Admin account registered successfully.',
    data: result,
  });
});

export const registerStudent = asyncHandler(async (req, res) => {
  const result = await authService.registerStudentAccount(req.body, null);
  res.status(201).json({
    success: true,
    message: 'Student account registered successfully.',
    data: result,
  });
});
