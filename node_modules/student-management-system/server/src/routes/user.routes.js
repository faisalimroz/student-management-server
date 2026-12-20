import { Router } from 'express';
import * as userController from '../controllers/user.controller.js';
import { authenticate, authorize } from '../middleware/auth.middleware.js';
import { validate } from '../middleware/validate.middleware.js';
import { ROLES } from '../utils/constants.js';
import { idParamSchema } from '../validators/common.validator.js';
import {
  approveUserSchema,
  listUsersQuerySchema,
  updateUserRoleSchema,
  updateUserStatusSchema,
} from '../validators/user.validator.js';

const router = Router();

// Entire superadmin governance module is restricted to superadmin
router.use(authenticate, authorize(ROLES.SUPERADMIN));

router.get('/', validate(listUsersQuerySchema, 'query'), userController.list);
router.patch(
  '/:id/approve',
  validate(idParamSchema, 'params'),
  validate(approveUserSchema),
  userController.approve
);
router.patch(
  '/:id/role',
  validate(idParamSchema, 'params'),
  validate(updateUserRoleSchema),
  userController.updateRole
);
router.patch(
  '/:id/status',
  validate(idParamSchema, 'params'),
  validate(updateUserStatusSchema),
  userController.updateStatus
);
router.delete('/:id', validate(idParamSchema, 'params'), userController.remove);

export default router;
