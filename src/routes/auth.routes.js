import { Router } from 'express';
import * as authController from '../controllers/auth.controller.js';
import { authenticate } from '../middleware/auth.middleware.js';
import { validate } from '../middleware/validate.middleware.js';
import {
  loginSchema,
  registerAdminSchema,
  registerStudentAccountSchema,
} from '../validators/auth.validator.js';

const router = Router();

// Public self-service registration (body "role" is always ignored server-side)
router.post('/register/student', validate(registerStudentAccountSchema), authController.registerStudent);
router.post('/register/admin', validate(registerAdminSchema), authController.registerAdmin);

// Login for admin & student accounts
router.post('/login', validate(loginSchema), authController.login);

// Authenticated current user
router.get('/me', authenticate, authController.me);

export default router;
