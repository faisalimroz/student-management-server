import { Router } from 'express';
import * as dashboardController from '../controllers/dashboard.controller.js';
import { authenticate, authorize } from '../middleware/auth.middleware.js';
import { ROLES } from '../utils/constants.js';

const router = Router();

router.get('/summary', authenticate, authorize(ROLES.ADMIN), dashboardController.summary);

export default router;
