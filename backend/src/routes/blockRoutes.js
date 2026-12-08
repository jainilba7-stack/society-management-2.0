import express from 'express';
import {
  getPublicBlocks,
  getAllBlocks,
  getBlockById,
  createBlock,
  updateBlock,
  assignSecretary,
  deleteBlock,
} from '../controllers/blockController.js';
import { protect } from '../middlewares/authMiddleware.js';
import { authorize } from '../middlewares/roleMiddleware.js';

const router = express.Router();

router.get('/public', getPublicBlocks);
router.get('/', protect, getAllBlocks);
router.get('/:id', protect, getBlockById);
router.post('/', protect, authorize('admin'), createBlock);
router.put('/:id', protect, authorize('admin'), updateBlock);
router.put('/:id/assign-secretary', protect, authorize('admin'), assignSecretary);
router.delete('/:id', protect, authorize('admin'), deleteBlock);

export default router;
