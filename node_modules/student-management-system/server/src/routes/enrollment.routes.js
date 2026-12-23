import { Router } from 'express';
import * as enrollmentController from '../controllers/enrollment.controller.js';
import { authenticate, authorize } from '../middleware/auth.middleware.js';
import { validate } from '../middleware/validate.middleware.js';
import { ROLES } from '../utils/constants.js';
import { idParamSchema } from '../validators/common.validator.js';
import {
  createEnrollmentSchema,
  listEnrollmentsQuerySchema,
  updateEnrollmentSchema,
} from '../validators/enrollment.validator.js';

const router = Router();

router.use(authenticate);

// Admin sees all; student sees own (enforced in controller)
router.get('/', validate(listEnrollmentsQuerySchema, 'query'), enrollmentController.list);

// Admin mutations
router.post(
  '/',
  authorize(ROLES.ADMIN),
  validate(createEnrollmentSchema),
  enrollmentController.create
);
router.patch(
  '/:id',
  authorize(ROLES.ADMIN),
  validate(idParamSchema, 'params'),
  validate(updateEnrollmentSchema),
  enrollmentController.update
);
router.delete(
  '/:id',
  authorize(ROLES.ADMIN),
  validate(idParamSchema, 'params'),
  enrollmentController.remove
);

export default router;
