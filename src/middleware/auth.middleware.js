import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { User } from '../models/User.js';
import { AppError } from '../utils/AppError.js';
import { ROLES } from '../utils/constants.js';
import { asyncHandler } from './asyncHandler.js';

export const authenticate = asyncHandler(async (req, _res, next) => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    throw new AppError('Authentication required. Please provide a valid Bearer token.', 401);
  }

  const token = authHeader.slice(7).trim();
  if (!token) {
    throw new AppError('Authentication token is missing.', 401);
  }

  let payload;
  try {
    payload = jwt.verify(token, env.JWT_SECRET);
  } catch (err) {
    if (err.name === 'TokenExpiredError') {
      throw new AppError('Session expired. Please sign in again.', 401);
    }
    throw new AppError('Invalid authentication token.', 401);
  }

  const user = await User.findById(payload.sub).select('-passwordHash');
  if (!user) {
    throw new AppError('User associated with this token no longer exists.', 401);
  }
  if (user.isActive === false) {
    throw new AppError('Your account has been deactivated. Contact a superadmin.', 403);
  }
  if (
    user.role === ROLES.ADMIN &&
    (user.isApproved === false || (user.status && user.status !== 'approved'))
  ) {
    throw new AppError(
      user.status === 'rejected'
        ? 'Your admin account request was rejected. Contact a superadmin.'
        : 'Your admin account is pending superadmin approval.',
      403
    );
  }

  req.user = user;
  next();
});

export function authorize(...allowedRoles) {
  return (req, _res, next) => {
    if (!req.user) {
      return next(new AppError('Authentication required.', 401));
    }
    if (!allowedRoles.includes(req.user.role)) {
      return next(new AppError('You do not have permission to perform this action.', 403));
    }
    return next();
  };
}
