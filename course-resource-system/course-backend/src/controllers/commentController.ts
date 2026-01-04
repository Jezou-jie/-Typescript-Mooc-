import { Request, Response } from 'express';
import mongoose from 'mongoose';
import Comment from '../models/Comment';
import { AuthRequest } from '../middlewares/auth';

// 定义用户接口
interface PopulatedUser {
  _id: mongoose.Types.ObjectId;
  username?: string;
  avatar?: string | null;
  role?: string;
}

// 定义评论接口
interface CommentWithUser extends mongoose.Document {
  content: string;
  user: mongoose.Types.ObjectId | PopulatedUser;
  courseId: mongoose.Types.ObjectId;
  rating?: number;
  deletedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

// 获取课程评论 - 已添加缓存控制
export const getCommentsByCourse = async (req: Request, res: Response): Promise<void> => {
  try {
    console.log('🔍 获取课程评论，courseId:', req.params.courseId);
    
    const { courseId } = req.params;
    const authReq = req as AuthRequest;
    const isAdmin = authReq.userRole === 'admin';

    // 构建查询条件
    const query: any = { courseId };
    
    // 如果不是管理员，只显示未删除的评论
    if (!isAdmin) {
      query.deletedAt = { $exists: false };
    }

    console.log('查询条件:', query);

    const comments = await Comment.find(query)
      .populate<{ user: PopulatedUser }>('user', 'username avatar role')
      .sort({ createdAt: -1 });

    console.log(`找到 ${comments.length} 条评论`);

    // 处理评论数据
    const processedComments = comments.map(comment => {
      const commentObj = comment.toObject();
      
      // 如果用户信息不存在，提供默认值
      if (!commentObj.user || !(commentObj.user as any)._id) {
        return {
          ...commentObj,
          user: {
            _id: new mongoose.Types.ObjectId('000000000000000000000000'),
            username: '已删除用户',
            avatar: undefined,
            role: 'user'
          }
        };
      }

      // 如果是已删除的评论且是管理员，添加标记
      if (isAdmin && commentObj.deletedAt) {
        return {
          ...commentObj,
          content: '[已删除] ' + commentObj.content
        };
      }

      return commentObj;
    });

    // ============ 添加缓存控制头 ============
    // 设置响应头，禁用缓存
    res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
    res.setHeader('Pragma', 'no-cache');
    res.setHeader('Expires', '0');
    
    // 每次生成不同的ETag，防止浏览器缓存
    const randomEtag = `W/"${Math.random().toString(36).substr(2, 9)}"`;
    res.setHeader('ETag', randomEtag);
    
    // 添加额外的缓存控制头
    res.setHeader('X-Accel-Expires', '0'); // 针对Nginx代理
    res.setHeader('Surrogate-Control', 'no-store'); // 针对CDN
    // ============ 缓存控制结束 ============

    res.json({
      success: true,
      data: processedComments,
      count: processedComments.length,
      // 添加时间戳，前端可以用于检测数据新鲜度
      timestamp: new Date().getTime()
    });
  } catch (error) {
    console.error('❌ 获取评论失败:', error);
    res.status(500).json({
      success: false,
      message: '获取评论失败',
      error: error instanceof Error ? error.message : '未知错误'
    });
  }
};

// 创建评论
export const createComment = async (req: Request, res: Response): Promise<void> => {
  try {
    console.log('📝 创建评论请求开始');
    const authReq = req as AuthRequest;
    const { courseId, content, rating } = req.body;

    console.log('请求数据:', { courseId, content, rating });
    console.log('用户信息:', { userId: authReq.userId, userRole: authReq.userRole });

    // 验证用户
    if (!authReq.userId) {
      console.log('❌ 未授权访问');
      res.status(401).json({
        success: false,
        message: '请先登录'
      });
      return;
    }

    // 验证数据
    if (!courseId) {
      console.log('❌ 缺少courseId');
      res.status(400).json({
        success: false,
        message: '课程ID不能为空'
      });
      return;
    }

    if (!content || content.trim().length < 5) {
      console.log('❌ 评论内容无效');
      res.status(400).json({
        success: false,
        message: '评论内容至少5个字符'
      });
      return;
    }

    // 验证课程ID格式
    if (!mongoose.Types.ObjectId.isValid(courseId)) {
      console.log('❌ 无效的courseId格式');
      res.status(400).json({
        success: false,
        message: '课程ID格式无效'
      });
      return;
    }

    // 创建评论对象
    const commentData = {
      user: new mongoose.Types.ObjectId(authReq.userId),
      courseId: new mongoose.Types.ObjectId(courseId),
      content: content.trim(),
      rating: rating || undefined
    };

    console.log('创建评论数据:', commentData);

    const comment = new Comment(commentData);
    await comment.save();

    console.log('✅ 评论保存成功，ID:', comment._id);

    // 填充用户信息返回
    const populatedComment = await Comment.findById(comment._id)
      .populate<{ user: PopulatedUser }>('user', 'username avatar role');

    if (!populatedComment) {
      throw new Error('评论创建后查询失败');
    }

    // 确保评论对象有用户信息
    const commentObj = populatedComment.toObject() as any;
    if (!commentObj.user || !commentObj.user._id) {
      commentObj.user = {
        _id: new mongoose.Types.ObjectId(authReq.userId),
        username: '用户',
        avatar: undefined,
        role: authReq.userRole || 'user'
      };
    }

    console.log('返回的评论数据:', commentObj);

    // 创建成功后也禁用缓存
    res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
    res.setHeader('Pragma', 'no-cache');
    
    res.status(201).json({
      success: true,
      message: '评论发表成功',
      data: commentObj
    });
  } catch (error: any) {
    console.error('🔥 创建评论失败 - 详细错误:');
    console.error('错误类型:', error.name);
    console.error('错误信息:', error.message);
    console.error('错误堆栈:', error.stack);
    
    if (error.name === 'ValidationError') {
      const errors: Record<string, string> = {};
      Object.keys(error.errors).forEach(key => {
        errors[key] = error.errors[key].message;
      });
      
      res.status(400).json({
        success: false,
        message: '数据验证失败',
        errors
      });
      return;
    }
    
    res.status(500).json({
      success: false,
      message: '评论发表失败',
      error: error.message
    });
  }
};

// 更新评论
export const updateComment = async (req: Request, res: Response): Promise<void> => {
  try {
    const authReq = req as AuthRequest;
    const commentId = req.params.id;
    const updateData = req.body;

    console.log('更新评论请求，ID:', commentId);

    // 查找评论
    const comment = await Comment.findById(commentId);
    if (!comment) {
      res.status(404).json({
        success: false,
        message: '评论不存在'
      });
      return;
    }

    // 安全获取用户ID
    let commentUserId: string | null = null;
    if (comment.user) {
      try {
        if (comment.user instanceof mongoose.Types.ObjectId) {
          commentUserId = comment.user.toString();
        } else if ((comment.user as any)._id) {
          commentUserId = (comment.user as any)._id.toString();
        } else if (typeof comment.user === 'string') {
          commentUserId = comment.user;
        }
      } catch (error) {
        console.error('转换用户ID失败:', error);
      }
    }

    const currentUserId = authReq.userId?.toString();
    
    // 权限验证
    if (authReq.userRole !== 'admin' && commentUserId !== currentUserId) {
      res.status(403).json({
        success: false,
        message: '无权编辑此评论'
      });
      return;
    }

    // 更新评论
    const updatedComment = await Comment.findByIdAndUpdate(
      commentId,
      { 
        ...updateData,
        updatedAt: new Date()
      },
      { new: true, runValidators: true }
    ).populate<{ user: PopulatedUser }>('user', 'username avatar role');

    // 更新后禁用缓存
    res.setHeader('Cache-Control', 'no-cache');
    
    res.json({
      success: true,
      message: '评论更新成功',
      data: updatedComment
    });
  } catch (error: any) {
    console.error('更新评论失败:', error);
    res.status(500).json({
      success: false,
      message: '更新评论失败',
      error: error.message
    });
  }
};

// 删除评论
export const deleteComment = async (req: Request, res: Response): Promise<void> => {
  try {
    console.log('🗑️ 删除评论开始');
    const authReq = req as AuthRequest;
    const commentId = req.params.id;
    
    console.log('请求参数:', { commentId });
    console.log('用户信息:', { userId: authReq.userId, userRole: authReq.userRole });

    // 验证commentId
    if (!commentId || !mongoose.Types.ObjectId.isValid(commentId)) {
      console.error('无效的commentId:', commentId);
      res.status(400).json({
        success: false,
        message: '评论ID无效'
      });
      return;
    }

    // 查找评论
    const comment = await Comment.findById(commentId);
    console.log('找到的评论:', comment);
    
    if (!comment) {
      res.status(404).json({
        success: false,
        message: '评论不存在'
      });
      return;
    }

    // 安全获取用户ID
    let commentUserId: string | null = null;
    if (comment.user) {
      try {
        if (comment.user instanceof mongoose.Types.ObjectId) {
          commentUserId = comment.user.toString();
        } else if ((comment.user as any)._id) {
          commentUserId = (comment.user as any)._id.toString();
        } else if (typeof comment.user === 'string') {
          commentUserId = comment.user;
        }
      } catch (error) {
        console.error('转换用户ID失败:', error);
      }
    }

    const currentUserId = authReq.userId?.toString();
    
    console.log('用户权限检查:', {
      commentUserId,
      currentUserId,
      isAdmin: authReq.userRole === 'admin'
    });

    // 权限验证
    if (authReq.userRole !== 'admin' && commentUserId !== currentUserId) {
      res.status(403).json({
        success: false,
        message: '无权删除此评论'
      });
      return;
    }

    // 执行删除
    console.log('执行删除，模式:', authReq.userRole === 'admin' ? '硬删除' : '软删除');
    
    let result;
    if (authReq.userRole === 'admin') {
      result = await Comment.deleteOne({ _id: commentId });
    } else {
      result = await Comment.updateOne(
        { _id: commentId },
        { $set: { deletedAt: new Date() } }
      );
    }

    console.log('删除结果:', result);

    // 删除后禁用缓存
    res.setHeader('Cache-Control', 'no-cache');
    
    res.json({
      success: true,
      message: '评论删除成功'
    });
  } catch (error: any) {
    console.error('🔥 删除评论失败:');
    console.error('错误信息:', error.message);
    console.error('错误堆栈:', error.stack);
    
    res.status(500).json({
      success: false,
      message: '删除评论失败',
      error: error.message
    });
  }
};

// 获取我的评论
export const getMyComments = async (req: Request, res: Response): Promise<void> => {
  try {
    const authReq = req as AuthRequest;
    
    if (!authReq.userId) {
      res.status(401).json({
        success: false,
        message: '请先登录'
      });
      return;
    }

    const comments = await Comment.find({ 
      user: authReq.userId,
      deletedAt: { $exists: false }
    })
      .populate<{ courseId: any }>('courseId', 'title platform')
      .sort({ createdAt: -1 });

    // 添加缓存控制
    res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
    
    res.json({
      success: true,
      data: comments,
      count: comments.length
    });
  } catch (error) {
    console.error('获取我的评论失败:', error);
    res.status(500).json({
      success: false,
      message: '获取评论失败'
    });
  }
};

// 举报评论
export const reportComment = async (req: Request, res: Response): Promise<void> => {
  try {
    const authReq = req as AuthRequest;
    const { commentId, reason } = req.body;

    if (!authReq.userId) {
      res.status(401).json({
        success: false,
        message: '请先登录'
      });
      return;
    }

    const comment = await Comment.findById(commentId);
    if (!comment) {
      res.status(404).json({
        success: false,
        message: '评论不存在'
      });
      return;
    }

    // 增加举报次数
    await Comment.findByIdAndUpdate(commentId, {
      $inc: { reportCount: 1 },
      $addToSet: { reportReasons: reason }
    });

    res.json({
      success: true,
      message: '举报成功'
    });
  } catch (error) {
    console.error('举报评论失败:', error);
    res.status(500).json({
      success: false,
      message: '举报失败'
    });
  }
};

// 清空缓存 - 辅助函数，可用于强制刷新
export const clearCommentCache = async (req: Request, res: Response): Promise<void> => {
  try {
    console.log('🧹 清空评论缓存请求');
    
    // 设置强缓存控制头
    res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate, max-age=0');
    res.setHeader('Pragma', 'no-cache');
    res.setHeader('Expires', '0');
    res.setHeader('ETag', `"${Date.now()}"`);
    
    res.json({
      success: true,
      message: '评论缓存已清空',
      timestamp: new Date().getTime()
    });
  } catch (error) {
    console.error('清空缓存失败:', error);
    res.status(500).json({
      success: false,
      message: '清空缓存失败'
    });
  }
};