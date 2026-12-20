import { Router } from 'express';
import * as studentController from '../controllers/student.controller.js';
import { authenticate, authorize } from '../middleware/auth.middleware.js';
import { validate } from '../middleware/validate.middleware.js';
import { STAFF_ROLES } from '../utils/constants.js';
import { idParamSchema } from '../validators/common.validator.js';
import {
  createStudentSchema,
  listStudentsQuerySchema,
  updateStudentSchema,
} from '../validators/student.validator.js';

const router = Router();

router.use(authenticate);

// Student self-service read-only profile endpoint
router.get('/me', studentController.getMe);

// Staff (superadmin & admin) listing and mutations
router.get('/', authorize(...STAFF_ROLES), validate(listStudentsQuerySchema, 'query'), studentController.list);
router.post('/', authorize(...STAFF_ROLES), validate(createStudentSchema), studentController.create);

// Staff can view any student; student role can only view their own (checked in controller)
router.get('/:id', validate(idParamSchema, 'params'), studentController.getById);

router.patch(
  '/:id',
  authorize(...STAFF_ROLES),
  validate(idParamSchema, 'params'),
  validate(updateStudentSchema),
  studentController.update
);
router.delete(
  '/:id',
  authorize(...STAFF_ROLES),
  validate(idParamSchema, 'params'),
  studentController.remove
);

export default router;
