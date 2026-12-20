import { Router } from 'express';
import * as enrollmentController from '../controllers/enrollment.controller.js';
import { authenticate, authorize } from '../middleware/auth.middleware.js';
import { validate } from '../middleware/validate.middleware.js';
import { STAFF_ROLES } from '../utils/constants.js';
import { idParamSchema } from '../validators/common.validator.js';
import {
  createEnrollmentSchema,
  listEnrollmentsQuerySchema,
  updateEnrollmentSchema,
} from '../validators/enrollment.validator.js';

const router = Router();

router.use(authenticate);

// Staff sees all; student sees own (enforced in controller)
router.get('/', validate(listEnrollmentsQuerySchema, 'query'), enrollmentController.list);

// Staff (superadmin & admin) mutations
router.post(
  '/',
  authorize(...STAFF_ROLES),
  validate(createEnrollmentSchema),
  enrollmentController.create
);
router.patch(
  '/:id',
  authorize(...STAFF_ROLES),
  validate(idParamSchema, 'params'),
  validate(updateEnrollmentSchema),
  enrollmentController.update
);
router.delete(
  '/:id',
  authorize(...STAFF_ROLES),
  validate(idParamSchema, 'params'),
  enrollmentController.remove
);

export default router;
