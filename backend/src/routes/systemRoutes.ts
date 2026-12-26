import express from 'express';
import rateLimit from 'express-rate-limit';
import { authenticateToken, requireAdmin } from '../middlewares/authMiddleware.js';
import { SystemController } from '../controllers/SystemController.js';

const router = express.Router();
const systemController = new SystemController();

// Rate limiter for AI routes: 30 requests per minute per IP
const aiLimiter = rateLimit({
    windowMs: 60 * 1000,
    max: 30,
    message: { error: 'Muitas requisicoes para a IA. Por favor, aguarde um minuto.' },
    standardHeaders: true,
    legacyHeaders: false,
});

router.get('/health', systemController.getHealth);

// AI Routes
router.get('/ai/config', authenticateToken, systemController.getAiConfig);
router.post('/ai/config', authenticateToken, requireAdmin, systemController.saveAiConfig);
router.post('/ai/test', authenticateToken, requireAdmin, aiLimiter, systemController.testAiConnection);
router.post('/ai/description', authenticateToken, aiLimiter, systemController.generateAssetDescription);
router.post('/ai/status', authenticateToken, aiLimiter, systemController.generateInventoryStatus);

// System Activities & Monitoring
router.get('/activities', authenticateToken, requireAdmin, systemController.getActivities);
router.post('/monitoring/poll', authenticateToken, requireAdmin, systemController.pollMonitoring);

export default router;