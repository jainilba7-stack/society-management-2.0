import express from 'express';
import {
  createElectricityBill,
  getElectricityBills,
  updateElectricityBillStatus,
} from '../controllers/electricityController.js';
import { protect } from '../middlewares/authMiddleware.js';
import { authorize } from '../middlewares/roleMiddleware.js';
import upload from '../middlewares/uploadMiddleware.js';

const router = express.Router();

router.post('/', protect, authorize('admin', 'secretary'), upload.single('billImage'), createElectricityBill);
router.get('/', protect, getElectricityBills);
router.put('/:id/status', protect, authorize('admin', 'secretary'), updateElectricityBillStatus);

export default router;
