import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { Student } from '../models/Student.js';
import { User } from '../models/User.js';
import { AppError } from '../utils/AppError.js';
import { ROLES } from '../utils/constants.js';

function signToken(user) {
  return jwt.sign(
    {
      sub: user._id.toString(),
      role: user.role,
      email: user.email,
    },
    env.JWT_SECRET,
    { expiresIn: env.JWT_EXPIRES_IN }
  );
}

function timingSafeMatch(a, b) {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

export async function loginUser({ email, password }) {
  const user = await User.findOne({ email }).select('+passwordHash').populate('studentProfile');
  if (!user) {
    throw new AppError('Invalid email or password.', 401);
  }

  const isMatch = await bcrypt.compare(password, user.passwordHash);
  if (!isMatch) {
    throw new AppError('Invalid email or password.', 401);
  }

  // Dedicated login separation: superadmin must use /api/auth/superadmin/login
  if (user.role === ROLES.SUPERADMIN) {
    throw new AppError(
      'Superadmin accounts must sign in through the dedicated superadmin login route.',
      403
    );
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

  const token = signToken(user);
  return { token, user: user.toSafeObject() };
}

export async function loginSuperadmin({ email, password }) {
  const user = await User.findOne({ email }).select('+passwordHash');
  if (!user) {
    throw new AppError('Invalid email or password.', 401);
  }

  const isMatch = await bcrypt.compare(password, user.passwordHash);
  if (!isMatch) {
    throw new AppError('Invalid email or password.', 401);
  }

  if (user.role !== ROLES.SUPERADMIN) {
    throw new AppError('Access denied. Superadmin privileges required.', 403);
  }

  if (user.isActive === false) {
    throw new AppError('Your superadmin account has been deactivated.', 403);
  }

  const token = signToken(user);
  return { token, user: user.toSafeObject() };
}

export async function getCurrentUser(userId) {
  const user = await User.findById(userId)
    .populate('studentProfile')
    .populate('createdBy', 'name email role');
  if (!user) {
    throw new AppError('User not found.', 404);
  }
  return user.toSafeObject();
}

export async function bootstrapSuperadmin({ name, email, password, setupKey }) {
  if (!env.BOOTSTRAP_SETUP_KEY) {
    throw new AppError('Bootstrap superadmin registration is disabled.', 403);
  }

  if (!timingSafeMatch(setupKey, env.BOOTSTRAP_SETUP_KEY)) {
    throw new AppError('Invalid bootstrap setup key.', 403);
  }

  const existingSuperadminCount = await User.countDocuments({ role: ROLES.SUPERADMIN });
  if (existingSuperadminCount > 0) {
    throw new AppError(
      'A superadmin account already exists. One-time bootstrap is no longer available.',
      409
    );
  }

  const existingEmail = await User.findOne({ email });
  if (existingEmail) {
    throw new AppError('An account with this email already exists.', 409);
  }

  const passwordHash = await bcrypt.hash(password, 10);
  const user = await User.create({
    name,
    email,
    passwordHash,
    role: ROLES.SUPERADMIN,
    status: 'approved',
    isApproved: true,
    isActive: true,
    createdBy: null,
  });

  const token = signToken(user);
  return { token, user: user.toSafeObject() };
}

// Public self-service admin/teacher registration: ALWAYS role="admin", status="pending", isApproved=false
export async function registerAdmin({ name, email, password }) {
  const existing = await User.findOne({ email });
  if (existing) {
    throw new AppError('An account with this email already exists.', 409);
  }

  const passwordHash = await bcrypt.hash(password, 10);
  const adminUser = await User.create({
    name,
    email,
    passwordHash,
    role: ROLES.ADMIN,
    status: 'pending',
    isApproved: false,
    createdBy: null,
    isActive: true,
  });

  // Intentionally do NOT issue a JWT token until approved by a superadmin
  return { user: adminUser.toSafeObject() };
}

// Public self-service (and staff-triggered) student signup: ALWAYS role="student", approved
export async function registerStudentAccount(payload, creatorUserId = null) {
  const {
    name,
    email,
    password,
    studentId,
    studentProfile,
    rollNumber,
    registrationNumber,
    phone,
    department,
    semester,
    shift,
    session,
  } = payload;

  const existingUser = await User.findOne({ email });
  if (existingUser) {
    throw new AppError('An account with this email already exists.', 409);
  }

  const inlineProfile =
    studentProfile ||
    (rollNumber && registrationNumber && department && semester && session
      ? {
          rollNumber,
          registrationNumber,
          fullName: name,
          email,
          phone: phone || '',
          department,
          semester,
          shift: shift || '1st',
          session,
          status: 'active',
        }
      : null);

  let linkedStudent = null;
  let createdNewStudent = false;

  if (studentId) {
    linkedStudent = await Student.findById(studentId);
    if (!linkedStudent) {
      throw new AppError('Selected student record not found.', 404);
    }
    if (linkedStudent.user) {
      throw new AppError('This student profile already has a linked login account.', 409);
    }
  } else if (inlineProfile) {
    linkedStudent = await Student.create(inlineProfile);
    createdNewStudent = true;
  } else {
    const matchedByEmail = await Student.findOne({ email });
    if (matchedByEmail && !matchedByEmail.user) {
      linkedStudent = matchedByEmail;
    }
  }

  const passwordHash = await bcrypt.hash(password, 10);
  let studentUser;
  try {
    studentUser = await User.create({
      name,
      email,
      passwordHash,
      role: ROLES.STUDENT,
      status: 'approved',
      isApproved: true,
      studentProfile: linkedStudent ? linkedStudent._id : null,
      createdBy: creatorUserId,
      isActive: true,
    });
  } catch (err) {
    if (createdNewStudent && linkedStudent) {
      await Student.findByIdAndDelete(linkedStudent._id).catch(() => {});
    }
    throw err;
  }

  if (linkedStudent) {
    linkedStudent.user = studentUser._id;
    await linkedStudent.save();
  }

  const populated = await User.findById(studentUser._id)
    .populate('studentProfile')
    .populate('createdBy', 'name email role');

  const safeUser = populated ? populated.toSafeObject() : studentUser.toSafeObject();
  const token = signToken(studentUser);

  return {
    token,
    user: safeUser,
    student: linkedStudent,
  };
}
