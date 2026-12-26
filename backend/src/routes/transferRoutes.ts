import express from 'express';
import { authenticateToken, requireAdmin } from '../middlewares/authMiddleware.js';
import { transferSchema, validate } from '../utils/validators.js';
import { TransferController } from '../controllers/TransferController.js';

const router = express.Router();
const transferController = new TransferController();

router.get('/transfers', authenticateToken, requireAdmin, transferController.getAll);
router.post('/transfers', authenticateToken, requireAdmin, validate(transferSchema), transferController.create);
router.put('/transfers/:id/return', authenticateToken, requireAdmin, transferController.returnTransfer);
router.put('/transfers/:id', authenticateToken, requireAdmin, transferController.update);
router.delete('/transfers/:id', authenticateToken, requireAdmin, transferController.delete);
router.get('/assets/:assetId/history', authenticateToken, requireAdmin, transferController.getAssetHistory);

export default router;
