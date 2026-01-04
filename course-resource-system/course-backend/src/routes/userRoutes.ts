import express from 'express';
import {
  getAllUsers,
  getUserById,
  updateUser,
  deleteUser,
  batchUpdateUsers,
  getUserStats,
  getCurrentUser
} from '../controllers/userController';
import { authenticate, requireAdmin } from '../middlewares/auth';

const router = express.Router();

// 所有用户路由都需要认证
router.use(authenticate);

// 获取当前登录用户信息（所有用户可访问）
router.get('/me', getCurrentUser);

// ==================== 管理员专属路由 ====================
router.get('/', requireAdmin, getAllUsers);
router.get('/stats', requireAdmin, getUserStats);
router.get('/:id', requireAdmin, getUserById);
router.put('/:id', requireAdmin, updateUser);
router.delete('/:id', requireAdmin, deleteUser);
router.post('/batch/update', requireAdmin, batchUpdateUsers);

export default router;