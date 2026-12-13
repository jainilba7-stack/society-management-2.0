import express from 'express';
import {
  createElectricityBill,
  getMyElectricityBills,
  getElectricityBills,
  syncUtilityBills,
  createElectricityOrder,
  verifyElectricityPayment,
  submitExternalElectricityPayment,
  getElectricityReceipt,
  updateElectricityBillStatus,
} from '../controllers/electricityController.js';
import { protect } from '../middlewares/authMiddleware.js';
import { authorize } from '../middlewares/roleMiddleware.js';
import upload from '../middlewares/uploadMiddleware.js';

const router = express.Router();

router.get('/my-bills', protect, getMyElectricityBills);
router.post('/sync', protect, syncUtilityBills);
router.post('/create-order', protect, createElectricityOrder);
router.post('/verify-payment', protect, verifyElectricityPayment);
router.post('/:id/external-pay', protect, upload.single('receiptImage'), submitExternalElectricityPayment);
router.get('/receipt/:id', protect, getElectricityReceipt);

router.post('/', protect, authorize('admin', 'secretary'), upload.single('billImage'), createElectricityBill);
router.get('/', protect, getElectricityBills);
router.put('/:id/status', protect, authorize('admin', 'secretary'), updateElectricityBillStatus);

export default router;
