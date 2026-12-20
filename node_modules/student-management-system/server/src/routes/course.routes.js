import { Router } from 'express';
import * as courseController from '../controllers/course.controller.js';
import { authenticate, authorize } from '../middleware/auth.middleware.js';
import { validate } from '../middleware/validate.middleware.js';
import { STAFF_ROLES } from '../utils/constants.js';
import { idParamSchema } from '../validators/common.validator.js';
import {
  createCourseSchema,
  listCoursesQuerySchema,
  updateCourseSchema,
} from '../validators/course.validator.js';

const router = Router();

router.use(authenticate);

// Readable by all authenticated roles
router.get('/', validate(listCoursesQuerySchema, 'query'), courseController.list);
router.get('/:id', validate(idParamSchema, 'params'), courseController.getById);

// Staff (superadmin & admin) mutations
router.post('/', authorize(...STAFF_ROLES), validate(createCourseSchema), courseController.create);
router.patch(
  '/:id',
  authorize(...STAFF_ROLES),
  validate(idParamSchema, 'params'),
  validate(updateCourseSchema),
  courseController.update
);
router.delete(
  '/:id',
  authorize(...STAFF_ROLES),
  validate(idParamSchema, 'params'),
  courseController.remove
);

export default router;
