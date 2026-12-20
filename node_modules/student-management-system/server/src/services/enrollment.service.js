import { Course } from '../models/Course.js';
import { Enrollment } from '../models/Enrollment.js';
import { Student } from '../models/Student.js';
import { AppError } from '../utils/AppError.js';

export async function listEnrollments({ studentId, courseId, status, page, limit }) {
  const filter = {};
  if (studentId) filter.student = studentId;
  if (courseId) filter.course = courseId;
  if (status) filter.status = status;

  const skip = (page - 1) * limit;
  const [items, total] = await Promise.all([
    Enrollment.find(filter)
      .populate('student', 'fullName rollNumber registrationNumber email department semester shift status')
      .populate('course', 'code title credits department semester instructorName capacity')
      .sort({ enrolledAt: -1, createdAt: -1 })
      .skip(skip)
      .limit(limit),
    Enrollment.countDocuments(filter),
  ]);

  return {
    items,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    },
  };
}

export async function createEnrollment({ student: studentId, course: courseId, status, enrolledAt }) {
  const [student, course] = await Promise.all([
    Student.findById(studentId),
    Course.findById(courseId),
  ]);

  if (!student) {
    throw new AppError('Student not found.', 404);
  }
  if (!course) {
    throw new AppError('Course not found.', 404);
  }

  const existing = await Enrollment.findOne({ student: studentId, course: courseId });
  if (existing) {
    throw new AppError('This student is already enrolled in the selected course.', 409);
  }

  const targetStatus = status || 'enrolled';
  if (targetStatus === 'enrolled') {
    const activeCount = await Enrollment.countDocuments({
      course: courseId,
      status: 'enrolled',
    });
    if (activeCount >= course.capacity) {
      throw new AppError(
        `Course "${course.code}" has reached its maximum capacity of ${course.capacity} students.`,
        409
      );
    }
  }

  const enrollment = await Enrollment.create({
    student: studentId,
    course: courseId,
    status: targetStatus,
    ...(enrolledAt ? { enrolledAt } : {}),
  });

  return Enrollment.findById(enrollment._id)
    .populate('student', 'fullName rollNumber registrationNumber email department semester shift status')
    .populate('course', 'code title credits department semester instructorName capacity');
}

export async function updateEnrollment(id, { status }) {
  const enrollment = await Enrollment.findById(id);
  if (!enrollment) {
    throw new AppError('Enrollment record not found.', 404);
  }

  // Re-check course capacity when changing status back to 'enrolled'
  if (status === 'enrolled' && enrollment.status !== 'enrolled') {
    const course = await Course.findById(enrollment.course);
    if (!course) {
      throw new AppError('Associated course not found.', 404);
    }
    const activeCount = await Enrollment.countDocuments({
      course: enrollment.course,
      status: 'enrolled',
      _id: { $ne: enrollment._id },
    });
    if (activeCount >= course.capacity) {
      throw new AppError(
        `Cannot re-enroll: course "${course.code}" has reached its maximum capacity (${course.capacity}).`,
        409
      );
    }
  }

  enrollment.status = status;
  await enrollment.save();

  return Enrollment.findById(enrollment._id)
    .populate('student', 'fullName rollNumber registrationNumber email department semester shift status')
    .populate('course', 'code title credits department semester instructorName capacity');
}

export async function deleteEnrollment(id) {
  const enrollment = await Enrollment.findByIdAndDelete(id);
  if (!enrollment) {
    throw new AppError('Enrollment record not found.', 404);
  }
  return { id: enrollment._id.toString() };
}
