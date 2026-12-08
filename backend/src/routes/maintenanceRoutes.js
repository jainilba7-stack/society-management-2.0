import express from 'express';
import {
  createMaintenanceBill,
  getBills,
  getPayments,
  createRazorpayOrder,
  processPaymentVerification,
  getReceipt,
} from '../controllers/maintenanceController.js';
import { protect } from '../middlewares/authMiddleware.js';
import { authorize } from '../middlewares/roleMiddleware.js';
import upload from '../middlewares/uploadMiddleware.js';

const router = express.Router();

router.post('/bills', protect, authorize('admin'), upload.single('billImage'), createMaintenanceBill);
router.get('/bills', protect, getBills);
router.get('/payments', protect, getPayments);
router.post('/create-order', protect, createRazorpayOrder);
router.post('/verify-payment', protect, processPaymentVerification);
router.get('/receipt/:paymentId', protect, getReceipt);

export default router;
