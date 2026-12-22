import express from 'express';
import { protect, authorize } from '../middlewares/authMiddleware.js';
import { upload } from '../middlewares/uploadMiddleware.js';
import { register, login, getMe, vacateFlat } from '../controllers/authController.js';
import {
  createBill,
  getBills,
  createRazorpayOrder,
  verifyPayment,
  markPaidOffline,
} from '../controllers/billController.js';
import {
  addExpense,
  getExpenses,
  createComplaint,
  getComplaints,
  updateComplaintStatus,
  chatWithAI,
  analyzeComplaint,
  ingestRagDocument,
  ingestRagUrl,
  listRagDocuments,
  deleteRagDocument,
  auditExpenseWithAI,
  evalRagPipeline,
} from '../controllers/operationsController.js';

const router = express.Router();

// Auth routes
router.post('/auth/register', register);
router.post('/auth/login', login);
router.get('/auth/me', protect, getMe);
router.post('/auth/vacate-flat', protect, vacateFlat);

// Maintenance Bills & Payments
router.post('/bills', protect, authorize('admin'), createBill);
router.get('/bills', protect, getBills);
router.post('/bills/create-order', protect, createRazorpayOrder);
router.post('/bills/verify-payment', protect, verifyPayment);
router.put('/bills/:id/offline-paid', protect, authorize('admin'), markPaidOffline);

// Public Transparent Society Expenses
router.post('/expenses', protect, authorize('admin'), upload.single('receipt'), addExpense);
router.get('/expenses', protect, getExpenses);

// Complaints
router.post('/complaints', protect, upload.single('image'), createComplaint);
router.get('/complaints', protect, getComplaints);
router.put('/complaints/:id', protect, authorize('admin'), updateComplaintStatus);

// Hybrid RAG AI Copilot, PDF Knowledge Base, Anti-Scam Auditor & Eval
router.post('/ai/chat', protect, chatWithAI);
router.post('/ai/analyze-complaint', protect, analyzeComplaint);
router.post('/ai/ingest', protect, authorize('admin'), upload.single('file'), ingestRagDocument);
router.post('/ai/ingest-url', protect, authorize('admin'), ingestRagUrl);
router.get('/ai/documents', protect, listRagDocuments);
router.delete('/ai/documents/:sourceFile', protect, authorize('admin'), deleteRagDocument);
router.post('/ai/audit-expense', protect, authorize('admin'), auditExpenseWithAI);
router.get('/ai/eval', protect, authorize('admin'), evalRagPipeline);

export default router;
