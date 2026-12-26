import express from 'express';
import rateLimit from 'express-rate-limit';
import { authenticateToken, requireMaster } from '../middlewares/authMiddleware.js';
import { UserController } from '../controllers/UserController.js';

const router = express.Router();
const userController = new UserController();

const authLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 10,
    message: { error: 'Muitas tentativas de acesso. Por favor, aguarde 15 minutos e tente novamente.' },
    standardHeaders: true,
    skip: (req) => {
        if (process.env.NODE_ENV === 'development' || process.env.DISABLE_RATE_LIMIT === 'true') {
            return true;
        }
        return false;
    }
});

router.get('/users', authenticateToken, requireMaster, userController.getAll);
router.post('/users', authenticateToken, requireMaster, userController.create);
router.put('/users/:id', authenticateToken, requireMaster, userController.update);
router.delete('/users/:id', authenticateToken, requireMaster, userController.delete);

router.post('/register', authLimiter, userController.register);
router.post('/login', authLimiter, userController.login);
router.post('/recover', authLimiter, userController.recover);
router.post('/logout', authenticateToken, userController.logout);

router.get('/audit-logs', authenticateToken, requireMaster, userController.getAuditLogs);

export default router;
