import mongoose from 'mongoose';

const courseSchema = new mongoose.Schema(
  {
    code: {
      type: String,
      required: [true, 'Course code is required'],
      unique: true,
      uppercase: true,
      trim: true,
    },
    title: {
      type: String,
      required: [true, 'Course title is required'],
      trim: true,
      maxlength: 150,
    },
    credits: {
      type: Number,
      required: [true, 'Credits are required'],
      min: 0.5,
      max: 10,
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
    instructorName: {
      type: String,
      required: [true, 'Instructor name is required'],
      trim: true,
      maxlength: 120,
    },
    capacity: {
      type: Number,
      required: [true, 'Course capacity is required'],
      min: 1,
      max: 500,
      default: 40,
    },
    description: {
      type: String,
      trim: true,
      default: '',
      maxlength: 1000,
    },
  },
  {
    timestamps: true,
    toJSON: {
      transform(_doc, ret) {
        ret.id = ret._id.toString();
        delete ret.__v;
        return ret;
      },
    },
  }
);

courseSchema.index({ department: 1, semester: 1 });

export const Course = mongoose.model('Course', courseSchema);
