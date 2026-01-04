import express from 'express';
import {
  getCommentsByCourse,
  createComment,
  updateComment,
  deleteComment,
  getMyComments
} from '../controllers/commentController';
import { authenticate, requireUser } from '../middlewares/auth';

const router = express.Router();

// 公开路由：获取课程评论
router.get('/course/:courseId', getCommentsByCourse);

// 需要认证的路由
router.use(authenticate);

// 个人评论管理
router.get('/my-comments', requireUser, getMyComments);

// 创建评论（需要登录）
router.post('/', requireUser, createComment);

// 更新评论（需要登录，且是评论作者或管理员）
router.put('/:id', requireUser, updateComment);

// 删除评论（需要登录，且是评论作者或管理员）
router.delete('/:id', authenticate, requireUser, deleteComment);

export default router;