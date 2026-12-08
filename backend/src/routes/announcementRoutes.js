import express from 'express';
import { createAnnouncement, forwardAnnouncement, getAnnouncements } from '../controllers/announcementController.js';
import { protect } from '../middlewares/authMiddleware.js';
import { authorize } from '../middlewares/roleMiddleware.js';

const router = express.Router();

router.get('/', protect, getAnnouncements);
router.post('/', protect, authorize('admin', 'secretary'), createAnnouncement);
router.post('/:id/forward', protect, authorize('secretary'), forwardAnnouncement);

export default router;
