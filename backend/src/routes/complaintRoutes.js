import express from 'express';
import { submitComplaint, getComplaints, updateComplaintStatus } from '../controllers/complaintController.js';
import { protect } from '../middlewares/authMiddleware.js';
import { authorize } from '../middlewares/roleMiddleware.js';
import upload from '../middlewares/uploadMiddleware.js';

const router = express.Router();

router.get('/', protect, getComplaints);
router.post('/', protect, upload.single('image'), submitComplaint);
router.put('/:id/status', protect, authorize('admin', 'secretary'), updateComplaintStatus);

export default router;
