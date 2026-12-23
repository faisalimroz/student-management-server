import { Router } from 'express';
import * as attendanceController from '../controllers/attendance.controller.js';
import { authenticate, authorize } from '../middleware/auth.middleware.js';
import { validate } from '../middleware/validate.middleware.js';
import { ROLES } from '../utils/constants.js';
import {
  bulkAttendanceSchema,
  listAttendanceQuerySchema,
} from '../validators/attendance.validator.js';

const router = Router();

router.use(authenticate);

// Admin sees all; student sees own (enforced in controller)
router.get('/', validate(listAttendanceQuerySchema, 'query'), attendanceController.list);

// Admin bulk upsert
router.post(
  '/bulk',
  authorize(ROLES.ADMIN),
  validate(bulkAttendanceSchema),
  attendanceController.bulkMark
);

export default router;
