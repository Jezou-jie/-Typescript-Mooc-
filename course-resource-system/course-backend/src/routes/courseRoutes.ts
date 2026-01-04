import express from 'express';
import {
  getAllCourses,
  getCourseById,
  createCourse,
  updateCourse,
  deleteCourse,
  searchCourses,
  getPlatforms,
  getCategories,
  getLevels,
  getInstitutions,
  batchUpdateCourses,
  batchDeleteCourses,
  getCourseStats,
  softDeleteCourse,
  restoreCourse,
  testCourseImage
} from '../controllers/courseController';
import { authenticate, requireAdmin } from '../middlewares/auth';

const router = express.Router();

// ==================== 公开路由（无需认证） ====================
router.get('/', getAllCourses);
router.get('/search', searchCourses);
router.get('/platforms', getPlatforms);
router.get('/categories', getCategories);
router.get('/levels', getLevels);
router.get('/institutions', getInstitutions);
router.get('/:id', getCourseById);

// ==================== 需要登录的路由 ====================
// 统计信息需要登录
router.get('/stats/all', authenticate, getCourseStats);

// ==================== 管理员专属路由 ====================
router.post('/', authenticate, requireAdmin, createCourse);
router.put('/:id', authenticate, requireAdmin, updateCourse);
router.patch('/:id', authenticate, requireAdmin, updateCourse);
router.delete('/:id', authenticate, requireAdmin, deleteCourse);
router.post('/batch/delete', authenticate, requireAdmin, batchDeleteCourses);
router.put('/batch/update', authenticate, requireAdmin, batchUpdateCourses);
router.delete('/:id/soft', authenticate, requireAdmin, softDeleteCourse);
router.patch('/:id/restore', authenticate, requireAdmin, restoreCourse);
router.get('/:id/test-image', authenticate, requireAdmin, testCourseImage);

export default router;