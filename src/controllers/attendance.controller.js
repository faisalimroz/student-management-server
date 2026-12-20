import { asyncHandler } from '../middleware/asyncHandler.js';
import * as attendanceService from '../services/attendance.service.js';
import { resolveStudentForUser } from '../services/student.service.js';
import { AppError } from '../utils/AppError.js';
import { STAFF_ROLES } from '../utils/constants.js';

export const bulkMark = asyncHandler(async (req, res) => {
  const result = await attendanceService.bulkMarkAttendance(req.body, req.user._id);
  res.status(200).json({
    success: true,
    message: 'Attendance saved successfully.',
    data: result,
  });
});

export const list = asyncHandler(async (req, res) => {
  const query = { ...req.query };

  // Students can only view their own attendance records
  if (!STAFF_ROLES.includes(req.user.role)) {
    const ownStudent = await resolveStudentForUser(req.user);
    if (!ownStudent) {
      return res.status(200).json({
        success: true,
        data: {
          records: [],
          summary: { total: 0, present: 0, absent: 0, late: 0, attendanceRate: 0 },
          byStudent: [],
        },
      });
    }
    if (query.studentId && query.studentId !== ownStudent._id.toString()) {
      throw new AppError('You do not have permission to view other students\' attendance.', 403);
    }
    query.studentId = ownStudent._id.toString();
  }

  const result = await attendanceService.listAttendance(query);
  res.status(200).json({
    success: true,
    data: result,
  });
});
