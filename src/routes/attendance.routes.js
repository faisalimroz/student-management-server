import { Router } from 'express';
import * as attendanceController from '../controllers/attendance.controller.js';
import { authenticate, authorize } from '../middleware/auth.middleware.js';
import { validate } from '../middleware/validate.middleware.js';
import { STAFF_ROLES } from '../utils/constants.js';
import {
  bulkAttendanceSchema,
  listAttendanceQuerySchema,
} from '../validators/attendance.validator.js';

const router = Router();

router.use(authenticate);

// Staff sees all; student sees own (enforced in controller)
router.get('/', validate(listAttendanceQuerySchema, 'query'), attendanceController.list);

// Staff (superadmin & admin) bulk upsert
router.post(
  '/bulk',
  authorize(...STAFF_ROLES),
  validate(bulkAttendanceSchema),
  attendanceController.bulkMark
);

export default router;
