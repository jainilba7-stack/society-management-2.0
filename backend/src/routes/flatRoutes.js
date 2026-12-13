import express from 'express';
import { getAllFlats, createFlat, updateFlat, updateMyUtility, deleteFlat, vacateFlat } from '../controllers/flatController.js';
import { protect } from '../middlewares/authMiddleware.js';
import { authorize } from '../middlewares/roleMiddleware.js';

const router = express.Router();

router.get('/', protect, getAllFlats);
router.post('/vacate', protect, vacateFlat);
router.put('/my-utility', protect, updateMyUtility);
router.post('/', protect, authorize('admin', 'secretary'), createFlat);
router.put('/:id', protect, authorize('admin', 'secretary'), updateFlat);
router.delete('/:id', protect, authorize('admin'), deleteFlat);

export default router;
