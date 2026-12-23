import { Router } from 'express';
import * as studentController from '../controllers/student.controller.js';
import { authenticate, authorize } from '../middleware/auth.middleware.js';
import { validate } from '../middleware/validate.middleware.js';
import { ROLES } from '../utils/constants.js';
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

// Admin listing and mutations
router.get('/', authorize(ROLES.ADMIN), validate(listStudentsQuerySchema, 'query'), studentController.list);
router.post('/', authorize(ROLES.ADMIN), validate(createStudentSchema), studentController.create);

// Admin can view any student; student role can only view their own (checked in controller)
router.get('/:id', validate(idParamSchema, 'params'), studentController.getById);

router.patch(
  '/:id',
  authorize(ROLES.ADMIN),
  validate(idParamSchema, 'params'),
  validate(updateStudentSchema),
  studentController.update
);
router.delete(
  '/:id',
  authorize(ROLES.ADMIN),
  validate(idParamSchema, 'params'),
  studentController.remove
);

export default router;
