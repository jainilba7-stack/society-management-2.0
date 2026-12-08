import express from 'express';
import {
  chatWithAI,
  draftAnnouncement,
  analyzeComplaint,
  getAIInsights,
} from '../controllers/aiController.js';
import { protect } from '../middlewares/authMiddleware.js';
import { authorize } from '../middlewares/roleMiddleware.js';

const router = express.Router();

router.post('/chat', protect, chatWithAI);
router.post('/draft-announcement', protect, authorize('admin', 'secretary'), draftAnnouncement);
router.post('/analyze-complaint', protect, analyzeComplaint);
router.post('/insights', protect, getAIInsights);

export default router;
