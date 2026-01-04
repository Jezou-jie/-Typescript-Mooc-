// src/routes/uploadRoutes.ts
import express, { Request, Response, NextFunction } from 'express';
import multer from 'multer';
import path from 'path';
import fs from 'fs';
import { authenticate, AuthRequest, requireAdmin } from '../middlewares/auth';

const router = express.Router();

// ==================== 上传目录配置 ====================
const uploadsDir = path.join(__dirname, '../uploads');
const avatarDir = path.join(uploadsDir, 'avatars');
const courseCoversDir = path.join(uploadsDir, 'course_covers');
const courseScreenshotsDir = path.join(uploadsDir, 'course_screenshots');

// 创建必要的目录
[uploadsDir, avatarDir, courseCoversDir, courseScreenshotsDir].forEach(dir => {
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
    console.log(`✅ 创建目录: ${dir}`);
  }
});

console.log('\n📁 上传服务初始化:');
console.log(`   上传根目录: ${uploadsDir}`);
console.log(`   头像目录: ${avatarDir}`);
console.log(`   课程封面目录: ${courseCoversDir}`);
console.log(`   课程截图目录: ${courseScreenshotsDir}`);

// ==================== Multer 配置 ====================

// 通用存储配置
const storage = multer.diskStorage({
  destination: (req: Request, file, cb) => {
    let uploadPath = uploadsDir;
    
    // 根据字段名判断上传类型
    if (file.fieldname === 'avatar') {
      uploadPath = avatarDir;
    } else if (file.fieldname === 'cover' || file.fieldname === 'courseCover') {
      uploadPath = courseCoversDir;
    } else if (file.fieldname === 'screenshot' || file.fieldname.includes('screenshot')) {
      uploadPath = courseScreenshotsDir;
    }
    
    cb(null, uploadPath);
  },
  filename: (req: Request, file, cb) => {
    // 生成唯一文件名
    const uniquePrefix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    const ext = path.extname(file.originalname).toLowerCase();
    const originalName = path.basename(file.originalname, ext);
    const safeName = originalName.replace(/[^a-zA-Z0-9]/g, '_');
    const filename = `${safeName}-${uniquePrefix}${ext}`;
    cb(null, filename);
  }
});

// 文件过滤器
const fileFilter = (req: Request, file: Express.Multer.File, cb: multer.FileFilterCallback) => {
  const allowedTypes = /jpeg|jpg|png|gif|bmp|webp/;
  const extname = allowedTypes.test(path.extname(file.originalname).toLowerCase());
  const mimetype = allowedTypes.test(file.mimetype);
  
  if (mimetype && extname) {
    return cb(null, true);
  } else {
    const error = new Error('只允许上传图片文件 (jpeg, jpg, png, gif, bmp, webp)');
    return cb(error);
  }
};

// 创建上传实例
const upload = multer({
  storage: storage,
  limits: {
    fileSize: 10 * 1024 * 1024, // 10MB
    files: 10 // 最多10个文件
  },
  fileFilter: fileFilter
});

// ==================== 上传路由 ====================

/**
 * @route POST /api/upload/single
 * @desc 单文件上传（通用）
 * @access 需要登录
 */
router.post('/single', authenticate, upload.single('file'), (req: Request, res: Response) => {
  try {
    if (!req.file) {
      return res.status(400).json({
        success: false,
        message: '请选择要上传的文件'
      });
    }
    
    console.log('📤 单文件上传成功:', {
      filename: req.file.filename,
      originalname: req.file.originalname,
      size: req.file.size,
      mimetype: req.file.mimetype,
      destination: req.file.destination
    });
    
    // 根据上传目录生成访问URL
    let fileUrl = '';
    if (req.file.destination.includes('avatars')) {
      fileUrl = `/uploads/avatars/${req.file.filename}`;
    } else if (req.file.destination.includes('course_covers')) {
      fileUrl = `/uploads/course_covers/${req.file.filename}`;
    } else if (req.file.destination.includes('course_screenshots')) {
      fileUrl = `/uploads/course_screenshots/${req.file.filename}`;
    } else {
      fileUrl = `/uploads/${req.file.filename}`;
    }
    
    return res.json({
      success: true,
      message: '文件上传成功',
      data: {
        url: fileUrl,
        filename: req.file.filename,
        originalname: req.file.originalname,
        size: req.file.size,
        mimetype: req.file.mimetype,
        path: req.file.path
      }
    });
  } catch (error: any) {
    console.error('❌ 单文件上传失败:', error);
    return res.status(500).json({
      success: false,
      message: '文件上传失败',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  }
});

/**
 * @route POST /api/upload/multiple
 * @desc 多文件上传
 * @access 需要登录
 */
router.post('/multiple', authenticate, upload.array('files', 10), (req: Request, res: Response) => {
  try {
    if (!req.files || (req.files as Express.Multer.File[]).length === 0) {
      return res.status(400).json({
        success: false,
        message: '请选择要上传的文件'
      });
    }
    
    const files = req.files as Express.Multer.File[];
    console.log(`📤 多文件上传成功: ${files.length} 个文件`);
    
    const fileData = files.map(file => {
      let fileUrl = '';
      if (file.destination.includes('course_screenshots')) {
        fileUrl = `/uploads/course_screenshots/${file.filename}`;
      } else {
        fileUrl = `/uploads/${file.filename}`;
      }
      
      return {
        url: fileUrl,
        filename: file.filename,
        originalname: file.originalname,
        size: file.size,
        mimetype: file.mimetype,
        path: file.path
      };
    });
    
    return res.json({
      success: true,
      message: `成功上传 ${files.length} 个文件`,
      data: fileData
    });
  } catch (error: any) {
    console.error('❌ 多文件上传失败:', error);
    return res.status(500).json({
      success: false,
      message: '多文件上传失败',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  }
});

/**
 * @route POST /api/upload/avatar
 * @desc 上传用户头像
 * @access 需要登录
 */
router.post('/avatar', authenticate, upload.single('avatar'), (req: Request, res: Response) => {
  try {
    if (!req.file) {
      return res.status(400).json({
        success: false,
        message: '请选择要上传的头像'
      });
    }
    
    // 验证是图片文件
    if (!req.file.mimetype.startsWith('image/')) {
      return res.status(400).json({
        success: false,
        message: '只能上传图片文件'
      });
    }
    
    const authReq = req as AuthRequest;
    console.log('🖼️ 头像上传成功:', {
      user: authReq.username,
      filename: req.file.filename,
      size: req.file.size
    });
    
    const avatarUrl = `/uploads/avatars/${req.file.filename}`;
    
    return res.json({
      success: true,
      message: '头像上传成功',
      data: {
        url: avatarUrl,
        filename: req.file.filename,
        size: req.file.size,
        mimetype: req.file.mimetype
      }
    });
  } catch (error: any) {
    console.error('❌ 头像上传失败:', error);
    return res.status(500).json({
      success: false,
      message: '头像上传失败',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  }
});

/**
 * @route POST /api/upload/cover
 * @desc 上传课程封面
 * @access 需要登录
 */
router.post('/cover', authenticate, upload.single('cover'), (req: Request, res: Response) => {
  try {
    if (!req.file) {
      return res.status(400).json({
        success: false,
        message: '请选择要上传的封面'
      });
    }
    
    // 验证是图片文件
    if (!req.file.mimetype.startsWith('image/')) {
      return res.status(400).json({
        success: false,
        message: '只能上传图片文件'
      });
    }
    
    // 建议尺寸检查（可选）
    const maxSize = 5 * 1024 * 1024; // 5MB
    if (req.file.size > maxSize) {
      return res.status(400).json({
        success: false,
        message: '封面图片大小不能超过5MB'
      });
    }
    
    console.log('📸 课程封面上传成功:', {
      filename: req.file.filename,
      size: req.file.size
    });
    
    const coverUrl = `/uploads/course_covers/${req.file.filename}`;
    
    return res.json({
      success: true,
      message: '课程封面上传成功',
      data: {
        url: coverUrl,
        filename: req.file.filename,
        size: req.file.size,
        mimetype: req.file.mimetype
      }
    });
  } catch (error: any) {
    console.error('❌ 课程封面上传失败:', error);
    return res.status(500).json({
      success: false,
      message: '课程封面上传失败',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  }
});

/**
 * @route POST /api/upload/image
 * @desc 通用图片上传接口（用于课程表单）
 * @access 需要登录
 */
router.post('/image', authenticate, upload.single('image'), (req: Request, res: Response) => {
  try {
    if (!req.file) {
      return res.status(400).json({
        success: false,
        message: '请选择要上传的图片'
      });
    }
    
    // 验证是图片文件
    if (!req.file.mimetype.startsWith('image/')) {
      return res.status(400).json({
        success: false,
        message: '只能上传图片文件'
      });
    }
    
    console.log('🖼️ 通用图片上传成功:', {
      filename: req.file.filename,
      size: req.file.size,
      mimetype: req.file.mimetype
    });
    
    // 根据上传目录生成访问URL
    let fileUrl = '';
    if (req.file.destination.includes('course_covers')) {
      fileUrl = `/uploads/course_covers/${req.file.filename}`;
    } else {
      fileUrl = `/uploads/${req.file.filename}`;
    }
    
    // 生成完整URL
    const fullUrl = `http://localhost:${process.env.PORT || 5000}${fileUrl}`;
    
    return res.json({
      success: true,
      message: '图片上传成功',
      data: {
        url: fullUrl,
        fileUrl: fileUrl,
        filename: req.file.filename,
        size: req.file.size,
        mimetype: req.file.mimetype
      }
    });
  } catch (error: any) {
    console.error('❌ 图片上传失败:', error);
    return res.status(500).json({
      success: false,
      message: '图片上传失败',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  }
});

/**
 * @route GET /api/upload/test
 * @desc 上传服务测试端点
 * @access 公开
 */
router.get('/test', (req: Request, res: Response) => {
  return res.json({
    success: true,
    message: '上传服务运行正常',
    endpoints: {
      single: 'POST /api/upload/single',
      multiple: 'POST /api/upload/multiple',
      avatar: 'POST /api/upload/avatar',
      cover: 'POST /api/upload/cover',
      image: 'POST /api/upload/image'
    },
    directories: {
      uploads: uploadsDir,
      avatars: avatarDir,
      courseCovers: courseCoversDir,
      courseScreenshots: courseScreenshotsDir
    },
    limits: {
      fileSize: '10MB',
      maxFiles: 10
    },
    allowedTypes: ['jpeg', 'jpg', 'png', 'gif', 'bmp', 'webp']
  });
});

/**
 * @route GET /api/upload/list
 * @desc 列出上传目录的文件（仅开发环境）
 * @access 管理员
 */
router.get('/list', authenticate, (req: Request, res: Response) => {
  try {
    const authReq = req as AuthRequest;
    if (process.env.NODE_ENV !== 'development' && authReq.userRole !== 'admin') {
      return res.status(403).json({
        success: false,
        message: '此功能仅限开发环境和管理员使用'
      });
    }
    
    const dirs = {
      avatars: avatarDir,
      courseCovers: courseCoversDir,
      courseScreenshots: courseScreenshotsDir
    };
    
    const result: Record<string, any> = {};
    
    Object.entries(dirs).forEach(([name, dirPath]) => {
      if (fs.existsSync(dirPath)) {
        const files = fs.readdirSync(dirPath);
        result[name] = {
          path: dirPath,
          count: files.length,
          files: files.slice(0, 10)
        };
      } else {
        result[name] = { path: dirPath, error: '目录不存在' };
      }
    });
    
    return res.json({
      success: true,
      data: result
    });
  } catch (error: any) {
    return res.status(500).json({
      success: false,
      message: '获取文件列表失败',
      error: error.message
    });
  }
});

// ==================== 错误处理中间件 ====================

// Multer错误处理
router.use((error: any, req: Request, res: Response, next: NextFunction) => {
  if (error instanceof multer.MulterError) {
    let message = '文件上传错误';
    
    switch (error.code) {
      case 'LIMIT_FILE_SIZE':
        message = '文件大小超过限制（最大10MB）';
        break;
      case 'LIMIT_FILE_COUNT':
        message = '文件数量超过限制（最多10个）';
        break;
      case 'LIMIT_UNEXPECTED_FILE':
        message = '上传字段名不正确';
        break;
      default:
        message = error.message;
    }
    
    return res.status(400).json({
      success: false,
      message: message,
      code: error.code
    });
  }
  
  if (error) {
    return res.status(400).json({
      success: false,
      message: error.message || '上传失败'
    });
  }
  
  return next(); // 修复：确保所有路径都有返回值
});

export default router;