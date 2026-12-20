import mongoose from 'mongoose';
import { ROLES } from '../utils/constants.js';

export const USER_APPROVAL_STATUSES = Object.freeze(['pending', 'approved', 'rejected']);

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Name is required'],
      trim: true,
      minlength: 2,
      maxlength: 100,
    },
    email: {
      type: String,
      required: [true, 'Email is required'],
      unique: true,
      lowercase: true,
      trim: true,
    },
    passwordHash: {
      type: String,
      required: [true, 'Password hash is required'],
      select: false,
    },
    role: {
      type: String,
      enum: Object.values(ROLES),
      default: ROLES.STUDENT,
      index: true,
    },
    status: {
      type: String,
      enum: USER_APPROVAL_STATUSES,
      default: 'approved',
      index: true,
    },
    isApproved: {
      type: Boolean,
      default: true,
      index: true,
    },
    studentProfile: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Student',
      default: null,
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    isActive: {
      type: Boolean,
      default: true,
      index: true,
    },
  },
  {
    timestamps: true,
    toJSON: {
      transform(_doc, ret) {
        ret.id = ret._id.toString();
        delete ret.passwordHash;
        delete ret.__v;
        return ret;
      },
    },
  }
);

userSchema.methods.toSafeObject = function toSafeObject() {
  const status = this.status || (this.isApproved === false ? 'pending' : 'approved');
  const isApproved = this.isApproved !== false && status === 'approved';
  return {
    id: this._id.toString(),
    name: this.name,
    email: this.email,
    role: this.role,
    status,
    isApproved,
    studentProfile: this.studentProfile || null,
    createdBy: this.createdBy || null,
    isActive: this.isActive !== false,
    createdAt: this.createdAt,
    updatedAt: this.updatedAt,
  };
};

export const User = mongoose.model('User', userSchema);
