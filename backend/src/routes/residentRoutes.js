import express from 'express';
import { getAllResidents, getResidentById, updateResident, deleteResident } from '../controllers/residentController.js';
import { protect } from '../middlewares/authMiddleware.js';
import { authorize } from '../middlewares/roleMiddleware.js';

const router = express.Router();

router.get('/', protect, getAllResidents);
router.get('/:id', protect, getResidentById);
router.put('/:id', protect, authorize('admin', 'secretary'), updateResident);
router.delete('/:id', protect, authorize('admin'), deleteResident);

export default router;
