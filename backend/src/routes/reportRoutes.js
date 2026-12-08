import express from 'express';
import { getDashboardStats, getReports } from '../controllers/reportController.js';
import { protect } from '../middlewares/authMiddleware.js';
import { authorize } from '../middlewares/roleMiddleware.js';

const router = express.Router();

router.get('/stats', protect, getDashboardStats);
router.get('/reports', protect, authorize('admin', 'secretary'), getReports);

export default router;
