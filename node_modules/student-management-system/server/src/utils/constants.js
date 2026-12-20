export const ROLES = Object.freeze({
  SUPERADMIN: 'superadmin',
  ADMIN: 'admin',
  STUDENT: 'student',
});

export const STAFF_ROLES = Object.freeze([ROLES.SUPERADMIN, ROLES.ADMIN]);

export const STUDENT_STATUSES = Object.freeze(['active', 'inactive', 'graduated']);

export const ENROLLMENT_STATUSES = Object.freeze(['enrolled', 'completed', 'dropped']);

export const ATTENDANCE_STATUSES = Object.freeze(['present', 'absent', 'late']);

export const SHIFTS = Object.freeze(['1st', '2nd']);

export const BTEB_DEPARTMENTS = Object.freeze([
  'CST', // Computer Science & Technology
  'CT',  // Civil Technology
  'ET',  // Electrical Technology
  'ENT', // Electronics Technology
  'MT',  // Mechanical Technology
  'RAC', // Refrigeration & Air Conditioning
  'PT',  // Power Technology
  'AT',  // Architecture Technology
]);
