import mongoose from 'mongoose';
import { SHIFTS, STUDENT_STATUSES } from '../utils/constants.js';

const studentSchema = new mongoose.Schema(
  {
    rollNumber: {
      type: String,
      required: [true, 'Roll number is required'],
      unique: true,
      trim: true,
      alias: 'studentId',
    },
    registrationNumber: {
      type: String,
      required: [true, 'Registration number is required'],
      unique: true,
      trim: true,
    },
    fullName: {
      type: String,
      required: [true, 'Full name is required'],
      trim: true,
      maxlength: 120,
    },
    email: {
      type: String,
      required: [true, 'Email is required'],
      lowercase: true,
      trim: true,
      index: true,
    },
    phone: {
      type: String,
      trim: true,
      default: '',
    },
    department: {
      type: String,
      required: [true, 'Department is required'],
      uppercase: true,
      trim: true,
    },
    semester: {
      type: Number,
      required: [true, 'Semester is required'],
      min: 1,
      max: 8,
    },
    shift: {
      type: String,
      enum: SHIFTS,
      default: '1st',
    },
    session: {
      type: String,
      required: [true, 'Academic session is required'],
      trim: true,
    },
    status: {
      type: String,
      enum: STUDENT_STATUSES,
      default: 'active',
    },
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
  },
  {
    timestamps: true,
    toJSON: {
      virtuals: true,
      transform(_doc, ret) {
        ret.id = ret._id.toString();
        ret.studentId = ret.rollNumber;
        delete ret.__v;
        return ret;
      },
    },
  }
);

studentSchema.index({ department: 1, semester: 1, status: 1 });
studentSchema.index({ fullName: 1 });

export const Student = mongoose.model('Student', studentSchema);
