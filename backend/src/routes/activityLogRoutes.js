import express from 'express';
import { getActivityLogs } from '../controllers/activityLogController.js';
import { protect } from '../middlewares/authMiddleware.js';
import { authorize } from '../middlewares/roleMiddleware.js';

const router = express.Router();

router.get('/', protect, authorize('admin'), getActivityLogs);

export default router;
