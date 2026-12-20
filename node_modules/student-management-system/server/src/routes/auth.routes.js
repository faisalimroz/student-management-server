import { Router } from 'express';
import * as authController from '../controllers/auth.controller.js';
import { authenticate } from '../middleware/auth.middleware.js';
import { validate } from '../middleware/validate.middleware.js';
import {
  bootstrapSuperadminSchema,
  loginSchema,
  registerAdminSchema,
  registerStudentAccountSchema,
} from '../validators/auth.validator.js';

const router = Router();

// Public self-service registration (body "role" is always ignored server-side)
router.post('/register/student', validate(registerStudentAccountSchema), authController.registerStudent);
router.post('/register/admin', validate(registerAdminSchema), authController.registerAdmin);

// Separate login routes
router.post('/login', validate(loginSchema), authController.login);
router.post('/superadmin/login', validate(loginSchema), authController.superadminLogin);

// Optional one-time initial superadmin setup (requires BOOTSTRAP_SETUP_KEY & zero superadmins)
router.post(
  '/bootstrap/superadmin',
  validate(bootstrapSuperadminSchema),
  authController.bootstrapSuperadmin
);

// Authenticated current user
router.get('/me', authenticate, authController.me);

export default router;
