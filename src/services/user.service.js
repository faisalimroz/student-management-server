import { Student } from '../models/Student.js';
import { User } from '../models/User.js';
import { AppError } from '../utils/AppError.js';
import { ROLES } from '../utils/constants.js';

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export async function listUsers({ search, role, status, isApproved, isActive, page, limit }) {
  const filter = {};
  if (role) filter.role = role;
  if (status) filter.status = status;
  if (typeof isApproved === 'boolean') filter.isApproved = isApproved;
  if (typeof isActive === 'boolean') filter.isActive = isActive;

  if (search) {
    const rx = new RegExp(escapeRegex(search), 'i');
    filter.$or = [{ name: rx }, { email: rx }];
  }

  const skip = (page - 1) * limit;
  const [items, total] = await Promise.all([
    User.find(filter)
      .select('-passwordHash')
      .populate('studentProfile', 'fullName rollNumber department semester')
      .populate('createdBy', 'name email role')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit),
    User.countDocuments(filter),
  ]);

  return {
    items: items.map((u) => u.toSafeObject()),
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    },
  };
}

export async function approveUser(targetUserId, { isApproved, status } = {}, actingUserId) {
  const user = await User.findById(targetUserId);
  if (!user) {
    throw new AppError('User account not found.', 404);
  }

  if (user._id.toString() === actingUserId.toString() && (isApproved === false || status === 'rejected')) {
    throw new AppError('You cannot reject your own account.', 400);
  }

  const shouldApprove = status ? status === 'approved' : isApproved !== false;
  user.isApproved = shouldApprove;
  user.status = shouldApprove ? 'approved' : 'rejected';
  await user.save();

  const updated = await User.findById(user._id)
    .select('-passwordHash')
    .populate('studentProfile', 'fullName rollNumber department semester')
    .populate('createdBy', 'name email role');

  return updated ? updated.toSafeObject() : user.toSafeObject();
}

export async function updateUserRole(targetUserId, nextRole, actingUserId) {
  const user = await User.findById(targetUserId);
  if (!user) {
    throw new AppError('User account not found.', 404);
  }

  if (user._id.toString() === actingUserId.toString() && nextRole !== ROLES.SUPERADMIN) {
    throw new AppError('You cannot downgrade your own superadmin role.', 400);
  }

  if (user.role === ROLES.SUPERADMIN && nextRole !== ROLES.SUPERADMIN) {
    const activeSuperadmins = await User.countDocuments({
      role: ROLES.SUPERADMIN,
      isActive: true,
    });
    if (activeSuperadmins <= 1) {
      throw new AppError('Cannot downgrade the last active superadmin account.', 409);
    }
  }

  user.role = nextRole;
  await user.save();

  const updated = await User.findById(user._id)
    .select('-passwordHash')
    .populate('studentProfile', 'fullName rollNumber department semester')
    .populate('createdBy', 'name email role');

  return updated.toSafeObject();
}

export async function updateUserStatus(targetUserId, isActive, actingUserId) {
  const user = await User.findById(targetUserId);
  if (!user) {
    throw new AppError('User account not found.', 404);
  }

  if (user._id.toString() === actingUserId.toString() && !isActive) {
    throw new AppError('You cannot deactivate your own account.', 400);
  }

  if (user.role === ROLES.SUPERADMIN && !isActive) {
    const activeSuperadmins = await User.countDocuments({
      role: ROLES.SUPERADMIN,
      isActive: true,
    });
    if (activeSuperadmins <= 1) {
      throw new AppError('Cannot deactivate the last active superadmin account.', 409);
    }
  }

  user.isActive = isActive;
  await user.save();

  const updated = await User.findById(user._id)
    .select('-passwordHash')
    .populate('studentProfile', 'fullName rollNumber department semester')
    .populate('createdBy', 'name email role');

  return updated.toSafeObject();
}

export async function deleteUser(targetUserId, actingUserId) {
  const user = await User.findById(targetUserId);
  if (!user) {
    throw new AppError('User account not found.', 404);
  }

  if (user._id.toString() === actingUserId.toString()) {
    throw new AppError('You cannot delete your own account.', 400);
  }

  if (user.role === ROLES.SUPERADMIN) {
    const superadminCount = await User.countDocuments({ role: ROLES.SUPERADMIN });
    if (superadminCount <= 1) {
      throw new AppError('Cannot delete the last superadmin account.', 409);
    }
  }

  await User.findByIdAndDelete(user._id);
  await Student.updateMany({ user: user._id }, { $set: { user: null } });

  return { id: user._id.toString() };
}
