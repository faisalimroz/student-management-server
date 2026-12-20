import { asyncHandler } from '../middleware/asyncHandler.js';
import * as userService from '../services/user.service.js';

export const list = asyncHandler(async (req, res) => {
  const result = await userService.listUsers(req.query);
  res.status(200).json({
    success: true,
    data: result.items,
    pagination: result.pagination,
  });
});

export const approve = asyncHandler(async (req, res) => {
  const user = await userService.approveUser(req.params.id, req.body, req.user._id);
  res.status(200).json({
    success: true,
    message: user.isApproved
      ? 'Admin account approved successfully.'
      : 'Account request rejected.',
    data: { user },
  });
});

export const updateRole = asyncHandler(async (req, res) => {
  const user = await userService.updateUserRole(req.params.id, req.body.role, req.user._id);
  res.status(200).json({
    success: true,
    message: 'User role updated successfully.',
    data: { user },
  });
});

export const updateStatus = asyncHandler(async (req, res) => {
  const user = await userService.updateUserStatus(
    req.params.id,
    req.body.isActive,
    req.user._id
  );
  res.status(200).json({
    success: true,
    message: `User account ${user.isActive ? 'activated' : 'deactivated'} successfully.`,
    data: { user },
  });
});

export const remove = asyncHandler(async (req, res) => {
  const result = await userService.deleteUser(req.params.id, req.user._id);
  res.status(200).json({
    success: true,
    message: 'User account deleted successfully.',
    data: result,
  });
});
