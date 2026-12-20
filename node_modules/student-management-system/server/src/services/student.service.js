import { Attendance } from '../models/Attendance.js';
import { Enrollment } from '../models/Enrollment.js';
import { Student } from '../models/Student.js';
import { User } from '../models/User.js';
import { AppError } from '../utils/AppError.js';

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export async function resolveStudentForUser(user) {
  if (user.studentProfile) {
    const byRef = await Student.findById(user.studentProfile);
    if (byRef) return byRef;
  }
  const byUser = await Student.findOne({ user: user._id });
  if (byUser) {
    await User.findByIdAndUpdate(user._id, { studentProfile: byUser._id });
    return byUser;
  }
  const byEmail = await Student.findOne({ email: user.email });
  if (byEmail) {
    await Promise.all([
      User.findByIdAndUpdate(user._id, { studentProfile: byEmail._id }),
      !byEmail.user ? Student.findByIdAndUpdate(byEmail._id, { user: user._id }) : Promise.resolve(),
    ]);
    return byEmail;
  }
  return null;
}

export async function listStudents({ search, department, semester, status, shift, page, limit }) {
  const filter = {};

  if (department) filter.department = department;
  if (semester) filter.semester = semester;
  if (status) filter.status = status;
  if (shift) filter.shift = shift;

  if (search) {
    const rx = new RegExp(escapeRegex(search), 'i');
    filter.$or = [
      { fullName: rx },
      { rollNumber: rx },
      { registrationNumber: rx },
      { email: rx },
    ];
  }

  const skip = (page - 1) * limit;
  const [items, total] = await Promise.all([
    Student.find(filter)
      .populate('user', 'name email role isActive')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit),
    Student.countDocuments(filter),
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

export async function createStudent(payload) {
  const student = await Student.create(payload);
  return student;
}

export async function getStudentById(id) {
  const student = await Student.findById(id).populate('user', 'name email role isActive');
  if (!student) {
    throw new AppError('Student not found.', 404);
  }

  const [enrollments, attendanceRecords] = await Promise.all([
    Enrollment.find({ student: student._id })
      .populate('course', 'code title credits department semester instructorName capacity')
      .sort({ enrolledAt: -1 }),
    Attendance.find({ student: student._id }).select('course status date'),
  ]);

  const attendanceMap = new Map();
  let totalClasses = 0;
  let totalPresent = 0;
  let totalLate = 0;
  let totalAbsent = 0;

  for (const rec of attendanceRecords) {
    totalClasses += 1;
    if (rec.status === 'present') totalPresent += 1;
    if (rec.status === 'late') totalLate += 1;
    if (rec.status === 'absent') totalAbsent += 1;

    const courseKey = rec.course.toString();
    const bucket = attendanceMap.get(courseKey) || { total: 0, present: 0, late: 0, absent: 0 };
    bucket.total += 1;
    bucket[rec.status] += 1;
    attendanceMap.set(courseKey, bucket);
  }

  const enrolledCourses = enrollments.map((enr) => {
    const courseId = enr.course?._id?.toString();
    const stats = attendanceMap.get(courseId) || { total: 0, present: 0, late: 0, absent: 0 };
    const attended = stats.present + stats.late;
    const attendanceRate = stats.total > 0 ? Number(((attended / stats.total) * 100).toFixed(1)) : null;

    return {
      ...enr.toJSON(),
      attendance: {
        ...stats,
        attendanceRate,
      },
    };
  });

  const overallAttended = totalPresent + totalLate;
  const overallAttendanceRate =
    totalClasses > 0 ? Number(((overallAttended / totalClasses) * 100).toFixed(1)) : null;

  return {
    student,
    enrollments: enrolledCourses,
    attendanceSummary: {
      total: totalClasses,
      present: totalPresent,
      late: totalLate,
      absent: totalAbsent,
      attendanceRate: overallAttendanceRate,
    },
  };
}

export async function updateStudent(id, payload) {
  const student = await Student.findByIdAndUpdate(id, payload, {
    new: true,
    runValidators: true,
  }).populate('user', 'name email role isActive');
  if (!student) {
    throw new AppError('Student not found.', 404);
  }
  return student;
}

export async function deleteStudent(id) {
  const student = await Student.findByIdAndDelete(id);
  if (!student) {
    throw new AppError('Student not found.', 404);
  }

  // Maintain referential integrity by cleaning up dependent records
  await Promise.all([
    Enrollment.deleteMany({ student: student._id }),
    Attendance.deleteMany({ student: student._id }),
    User.updateMany({ studentProfile: student._id }, { $set: { studentProfile: null } }),
  ]);

  return { id: student._id.toString() };
}
