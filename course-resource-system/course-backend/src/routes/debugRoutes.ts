import express from 'express';
import {
  systemStatus,
  createTestData,
  fixUserPermissions
} from '../controllers/debugController';
import { authenticate } from '../middlewares/auth';

const router = express.Router();

// 公开访问
router.get('/status', systemStatus);

// 需要认证
router.use(authenticate);
router.post('/create-test-data', createTestData);
router.post('/fix-permissions', fixUserPermissions);

export default router;