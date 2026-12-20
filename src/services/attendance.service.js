import { Attendance } from '../models/Attendance.js';
import { Course } from '../models/Course.js';
import { Enrollment } from '../models/Enrollment.js';
import { AppError } from '../utils/AppError.js';
import { formatDateKey, normalizeToUtcDay } from '../utils/date.js';

export async function bulkMarkAttendance({ courseId, date, records }, markedByUserId) {
  const course = await Course.findById(courseId);
  if (!course) {
    throw new AppError('Course not found.', 404);
  }

  const normalizedDate = normalizeToUtcDay(date);
  if (!normalizedDate) {
    throw new AppError('Invalid attendance date.', 400);
  }

  const studentIds = [...new Set(records.map((r) => r.studentId))];
  const enrollments = await Enrollment.find({
    course: courseId,
    student: { $in: studentIds },
    status: { $in: ['enrolled', 'completed'] },
  }).select('student');

  const enrolledSet = new Set(enrollments.map((e) => e.student.toString()));
  const unenrolled = studentIds.filter((id) => !enrolledSet.has(id));
  if (unenrolled.length > 0) {
    throw new AppError(
      'One or more students are not actively enrolled in this course.',
      400,
      unenrolled.map((id) => ({ field: 'records', message: `Student ${id} is not enrolled in ${course.code}` }))
    );
  }

  const ops = records.map((rec) => ({
    updateOne: {
      filter: {
        course: courseId,
        student: rec.studentId,
        date: normalizedDate,
      },
      update: {
        $set: {
          status: rec.status,
          markedBy: markedByUserId,
        },
      },
      upsert: true,
    },
  }));

  const bulkResult = await Attendance.bulkWrite(ops, { ordered: false });

  const savedRecords = await Attendance.find({
    course: courseId,
    date: normalizedDate,
    student: { $in: studentIds },
  })
    .populate('student', 'fullName rollNumber registrationNumber department semester')
    .populate('course', 'code title')
    .populate('markedBy', 'name email');

  return {
    course: { id: course._id.toString(), code: course.code, title: course.title },
    date: formatDateKey(normalizedDate),
    matchedCount: bulkResult.matchedCount,
    modifiedCount: bulkResult.modifiedCount,
    upsertedCount: bulkResult.upsertedCount,
    records: savedRecords,
  };
}

export async function listAttendance({ courseId, studentId, date, startDate, endDate }) {
  const filter = {};
  if (courseId) filter.course = courseId;
  if (studentId) filter.student = studentId;

  if (date) {
    const normalized = normalizeToUtcDay(date);
    if (!normalized) throw new AppError('Invalid date filter.', 400);
    filter.date = normalized;
  } else if (startDate || endDate) {
    filter.date = {};
    if (startDate) {
      const start = normalizeToUtcDay(startDate);
      if (!start) throw new AppError('Invalid startDate filter.', 400);
      filter.date.$gte = start;
    }
    if (endDate) {
      const end = normalizeToUtcDay(endDate);
      if (!end) throw new AppError('Invalid endDate filter.', 400);
      filter.date.$lte = end;
    }
  }

  const records = await Attendance.find(filter)
    .populate('student', 'fullName rollNumber registrationNumber department semester status')
    .populate('course', 'code title department semester instructorName')
    .populate('markedBy', 'name email')
    .sort({ date: -1, createdAt: -1 });

  let present = 0;
  let absent = 0;
  let late = 0;
  const studentStatsMap = new Map();

  for (const rec of records) {
    if (rec.status === 'present') present += 1;
    if (rec.status === 'absent') absent += 1;
    if (rec.status === 'late') late += 1;

    if (rec.student) {
      const sid = rec.student._id.toString();
      const entry = studentStatsMap.get(sid) || {
        student: {
          id: sid,
          fullName: rec.student.fullName,
          rollNumber: rec.student.rollNumber,
          registrationNumber: rec.student.registrationNumber,
          department: rec.student.department,
          semester: rec.student.semester,
        },
        total: 0,
        present: 0,
        absent: 0,
        late: 0,
      };
      entry.total += 1;
      entry[rec.status] += 1;
      studentStatsMap.set(sid, entry);
    }
  }

  const total = records.length;
  const attended = present + late;
  const overallRate = total > 0 ? Number(((attended / total) * 100).toFixed(1)) : 0;

  const byStudent = Array.from(studentStatsMap.values())
    .map((entry) => ({
      ...entry,
      attendanceRate:
        entry.total > 0 ? Number((((entry.present + entry.late) / entry.total) * 100).toFixed(1)) : 0,
    }))
    .sort((a, b) => a.student.rollNumber.localeCompare(b.student.rollNumber));

  return {
    records,
    summary: {
      total,
      present,
      absent,
      late,
      attendanceRate: overallRate,
    },
    byStudent,
  };
}
