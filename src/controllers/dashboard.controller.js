import { asyncHandler } from '../middleware/asyncHandler.js';
import * as dashboardService from '../services/dashboard.service.js';

export const summary = asyncHandler(async (_req, res) => {
  const data = await dashboardService.getDashboardSummary();
  res.status(200).json({
    success: true,
    data,
  });
});
