import { Attendance } from '../models/Attendance.js';
import { Course } from '../models/Course.js';
import { Enrollment } from '../models/Enrollment.js';
import { Student } from '../models/Student.js';

export async function getDashboardSummary() {
  const [
    totalStudents,
    activeStudents,
    totalCourses,
    totalEnrollments,
    activeEnrollments,
    attendanceAgg,
    recentEnrollments,
    recentAttendance,
    departmentBreakdown,
  ] = await Promise.all([
    Student.countDocuments(),
    Student.countDocuments({ status: 'active' }),
    Course.countDocuments(),
    Enrollment.countDocuments(),
    Enrollment.countDocuments({ status: 'enrolled' }),
    Attendance.aggregate([
      {
        $group: {
          _id: '$status',
          count: { $sum: 1 },
        },
      },
    ]),
    Enrollment.find()
      .populate('student', 'fullName rollNumber department semester')
      .populate('course', 'code title')
      .sort({ enrolledAt: -1, createdAt: -1 })
      .limit(6),
    Attendance.find()
      .populate('student', 'fullName rollNumber')
      .populate('course', 'code title')
      .sort({ date: -1, updatedAt: -1 })
      .limit(6),
    Student.aggregate([
      { $group: { _id: '$department', count: { $sum: 1 } } },
      { $sort: { count: -1 } },
      { $limit: 6 },
    ]),
  ]);

  const attCounts = { present: 0, absent: 0, late: 0 };
  for (const row of attendanceAgg) {
    if (row._id in attCounts) attCounts[row._id] = row.count;
  }
  const totalAttendanceRecords = attCounts.present + attCounts.absent + attCounts.late;
  const attendanceRate =
    totalAttendanceRecords > 0
      ? Number((((attCounts.present + attCounts.late) / totalAttendanceRecords) * 100).toFixed(1))
      : 0;

  return {
    counts: {
      totalStudents,
      activeStudents,
      activeCourses: totalCourses,
      totalEnrollments,
      activeEnrollments,
      totalAttendanceRecords,
      attendanceRate,
    },
    attendanceBreakdown: attCounts,
    departmentBreakdown: departmentBreakdown.map((d) => ({
      department: d._id,
      count: d.count,
    })),
    recentEnrollments,
    recentAttendance,
  };
}
