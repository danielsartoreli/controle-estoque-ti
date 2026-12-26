import express from 'express';
import { authenticateToken, requireAdmin } from '../middlewares/authMiddleware.js';
import { assetSchema, validate } from '../utils/validators.js';
import { AssetController } from '../controllers/AssetController.js';

const router = express.Router();
const assetController = new AssetController();

router.get('/assets', authenticateToken, requireAdmin, assetController.getAll);
router.post('/assets', authenticateToken, requireAdmin, validate(assetSchema), assetController.create);
router.put('/assets/:id', authenticateToken, requireAdmin, validate(assetSchema), assetController.update);
router.post('/assets/bulk', authenticateToken, requireAdmin, assetController.createBulk);
router.delete('/assets/bulk', authenticateToken, requireAdmin, assetController.deleteBulk);
router.delete('/assets/:id', authenticateToken, requireAdmin, assetController.delete);

export default router;