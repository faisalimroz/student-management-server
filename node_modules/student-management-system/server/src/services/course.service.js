import { Attendance } from '../models/Attendance.js';
import { Course } from '../models/Course.js';
import { Enrollment } from '../models/Enrollment.js';
import { AppError } from '../utils/AppError.js';

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export async function listCourses({ search, department, semester, page, limit }) {
  const filter = {};
  if (department) filter.department = department;
  if (semester) filter.semester = semester;

  if (search) {
    const rx = new RegExp(escapeRegex(search), 'i');
    filter.$or = [{ code: rx }, { title: rx }, { instructorName: rx }];
  }

  const skip = (page - 1) * limit;
  const [courses, total] = await Promise.all([
    Course.find(filter).sort({ department: 1, semester: 1, code: 1 }).skip(skip).limit(limit),
    Course.countDocuments(filter),
  ]);

  // Attach active enrolled count per course for capacity indicators
  const courseIds = courses.map((c) => c._id);
  const counts = await Enrollment.aggregate([
    { $match: { course: { $in: courseIds }, status: 'enrolled' } },
    { $group: { _id: '$course', enrolledCount: { $sum: 1 } } },
  ]);

  const countMap = new Map(counts.map((c) => [c._id.toString(), c.enrolledCount]));
  const items = courses.map((course) => ({
    ...course.toJSON(),
    enrolledCount: countMap.get(course._id.toString()) || 0,
  }));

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

export async function createCourse(payload) {
  const course = await Course.create(payload);
  return { ...course.toJSON(), enrolledCount: 0 };
}

export async function getCourseById(id) {
  const course = await Course.findById(id);
  if (!course) {
    throw new AppError('Course not found.', 404);
  }

  const enrolledCount = await Enrollment.countDocuments({
    course: course._id,
    status: 'enrolled',
  });

  return {
    ...course.toJSON(),
    enrolledCount,
  };
}

export async function updateCourse(id, payload) {
  const course = await Course.findById(id);
  if (!course) {
    throw new AppError('Course not found.', 404);
  }

  if (typeof payload.capacity === 'number') {
    const enrolledCount = await Enrollment.countDocuments({
      course: course._id,
      status: 'enrolled',
    });
    if (payload.capacity < enrolledCount) {
      throw new AppError(
        `Capacity cannot be lower than the current enrolled student count (${enrolledCount}).`,
        409
      );
    }
  }

  Object.assign(course, payload);
  await course.save();

  const enrolledCount = await Enrollment.countDocuments({
    course: course._id,
    status: 'enrolled',
  });

  return { ...course.toJSON(), enrolledCount };
}

export async function deleteCourse(id) {
  const course = await Course.findByIdAndDelete(id);
  if (!course) {
    throw new AppError('Course not found.', 404);
  }

  // Maintain referential integrity by cleaning up dependent records
  await Promise.all([
    Enrollment.deleteMany({ course: course._id }),
    Attendance.deleteMany({ course: course._id }),
  ]);

  return { id: course._id.toString() };
}
