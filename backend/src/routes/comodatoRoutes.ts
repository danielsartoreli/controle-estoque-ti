import express from 'express';
import { authenticateToken, requireAdmin } from '../middlewares/authMiddleware.js';
import { comodatoSchema, validate } from '../utils/validators.js';
import { ComodatoController } from '../controllers/ComodatoController.js';

const router = express.Router();
const comodatoController = new ComodatoController();

router.get('/comodatos', authenticateToken, requireAdmin, comodatoController.getAll);
router.post('/comodatos', authenticateToken, requireAdmin, validate(comodatoSchema), comodatoController.create);
router.put('/comodatos/:id', authenticateToken, requireAdmin, comodatoController.updateFileUrl);

export default router;