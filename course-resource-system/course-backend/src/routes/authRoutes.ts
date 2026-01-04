import express from 'express';
import {
  login,
  register,
  getProfile,
  updateProfile,
  changePassword
} from '../controllers/authController';
import { authenticate } from '../middlewares/auth';

const router = express.Router();

// 公开路由
router.post('/login', login);
router.post('/register', register);

// 需要认证的路由
router.use(authenticate);
router.get('/profile', getProfile);
router.put('/profile', updateProfile);
router.put('/change-password', changePassword);

export default router;