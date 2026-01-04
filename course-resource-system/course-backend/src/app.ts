// app.ts - 课程资源管理系统后端入口文件
import express from 'express';
import cors from 'cors';
import path from 'path';
import dotenv from 'dotenv';
import fs from 'fs';

// 路由导入
import authRoutes from './routes/authRoutes';
import userRoutes from './routes/userRoutes';
import courseRoutes from './routes/courseRoutes';
import commentRoutes from './routes/commentRoutes';
import debugRoutes from './routes/debugRoutes';
import uploadRoutes from './routes/uploadRoutes'; // 添加上传路由导入
import connectDB from './config/database';

// 加载环境变量
dotenv.config();

// 连接数据库
connectDB();

const app = express();

// ==================== 中间件配置 ====================

// 1. CORS配置 - 允许跨域请求
app.use(cors({
  origin: process.env.CORS_ORIGIN || 'http://localhost:3000', // 前端地址
  credentials: true, // 允许携带cookie
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization']
}));

// 2. 请求体解析中间件
app.use(express.json()); // 解析JSON格式请求体
app.use(express.urlencoded({ extended: true })); // 解析URL编码请求体

// ==================== 路由配置 ====================

// API路由
app.use('/api/auth', authRoutes);
app.use('/api/users', userRoutes);
app.use('/api/courses', courseRoutes);
app.use('/api/comments', commentRoutes);
app.use('/api/upload', uploadRoutes); // 添加上传路由
app.use('/api/debug', debugRoutes);

// ==================== 静态文件服务配置 ====================
// 关键：配置静态文件目录，使前端可以通过URL访问图片

console.log('\n📁 静态文件服务初始化...');

// 获取项目根目录（假设app.ts在src目录下）
const projectRoot = path.resolve(__dirname, '..');
console.log(`项目根目录: ${projectRoot}`);

// 定义静态文件目录路径
const staticDirs = {
  courseCovers: path.join(projectRoot, 'course_covers'),
  courseScreenshots: path.join(projectRoot, 'course_screenshots'),
  uploads: path.join(__dirname, 'uploads') // uploads在src目录下
};

// 检查并创建目录
Object.entries(staticDirs).forEach(([name, dirPath]) => {
  if (!fs.existsSync(dirPath)) {
    console.log(`⚠️  创建目录: ${name} -> ${dirPath}`);
    fs.mkdirSync(dirPath, { recursive: true });
  } else {
    const files = fs.readdirSync(dirPath).length;
    console.log(`✅ ${name}目录: ${dirPath} (${files}个文件)`);
  }
});

// 配置静态文件服务（按优先级顺序）
// 1. 使用绝对路径的第一优先级配置
app.use('/course_covers', express.static(staticDirs.courseCovers, {
  maxAge: '1d', // 缓存1天
  etag: true,
  lastModified: true,
  setHeaders: (res, path) => {
    // 设置图片相关的响应头
    if (path.endsWith('.jpg') || path.endsWith('.png') || path.endsWith('.jpeg')) {
      res.setHeader('Cache-Control', 'public, max-age=86400'); // 1天缓存
    }
  }
}));

app.use('/course_screenshots', express.static(staticDirs.courseScreenshots, {
  maxAge: '7d', // 截图缓存7天
  etag: true
}));

app.use('/uploads', express.static(staticDirs.uploads, {
  maxAge: '30d', // 上传文件缓存30天
  etag: true
}));

// 2. 作为备用的相对路径配置（如果绝对路径失效）
app.use('/static/course_covers', express.static('course_covers'));
app.use('/static/course_screenshots', express.static('course_screenshots'));
app.use('/static/uploads', express.static('uploads'));

// 静态文件访问日志中间件（仅开发环境）
if (process.env.NODE_ENV === 'development') {
  app.use('/course_covers', (req, res, next) => {
    console.log(`[静态文件] ${req.method} ${req.url}`);
    const filePath = path.join(staticDirs.courseCovers, decodeURIComponent(req.url));
    if (fs.existsSync(filePath)) {
      const stats = fs.statSync(filePath);
      console.log(`  文件存在: ${filePath} (${stats.size} bytes)`);
    } else {
      console.log(`  文件不存在: ${filePath}`);
      // 列出目录内容帮助调试
      const files = fs.readdirSync(staticDirs.courseCovers);
      console.log(`  目录内容(${files.length}个文件): ${files.slice(0, 5).join(', ')}${files.length > 5 ? '...' : ''}`);
    }
    next();
  });
}

// ==================== 系统端点 ====================

// 健康检查端点
app.get('/api/health', (req, res) => {
  res.json({
    status: 'ok',
    timestamp: new Date().toISOString(),
    service: 'course-resource-system-backend',
    version: '1.0.0',
    environment: process.env.NODE_ENV || 'development',
    uptime: process.uptime(),
    memory: process.memoryUsage()
  });
});

// 系统信息端点
app.get('/api/system/info', (req, res) => {
  res.json({
    success: true,
    data: {
      platform: process.platform,
      nodeVersion: process.version,
      serverTime: new Date().toISOString(),
      staticPaths: {
        courseCovers: staticDirs.courseCovers,
        courseScreenshots: staticDirs.courseScreenshots,
        uploads: staticDirs.uploads
      }
    }
  });
});

// API文档端点（列出所有可用API）
app.get('/api', (req, res) => {
  res.json({
    message: '课程资源管理系统 API',
    endpoints: {
      auth: {
        login: 'POST /api/auth/login',
        register: 'POST /api/auth/register',
        me: 'GET /api/auth/me'
      },
      courses: {
        list: 'GET /api/courses',
        get: 'GET /api/courses/:id',
        create: 'POST /api/courses',
        update: 'PUT /api/courses/:id',
        delete: 'DELETE /api/courses/:id',
        search: 'GET /api/courses/search?q=关键词',
        stats: 'GET /api/courses/stats/all'
      },
      upload: {
        single: 'POST /api/upload/single',
        multiple: 'POST /api/upload/multiple',
        avatar: 'POST /api/upload/avatar',
        cover: 'POST /api/upload/cover'
      },
      staticFiles: {
        courseCovers: 'GET /course_covers/文件名.jpg',
        courseScreenshots: 'GET /course_screenshots/日期/文件名.png',
        uploads: 'GET /uploads/文件名'
      },
      system: {
        health: 'GET /api/health',
        info: 'GET /api/system/info',
        debug: 'GET /api/debug/status'
      }
    },
    examples: {
      courseImage: `http://localhost:${process.env.PORT || 5000}/course_covers/课程封面.jpg`,
      apiRoot: `http://localhost:${process.env.PORT || 5000}/api/courses`
    }
  });
});

// 根路径重定向到API文档
app.get('/', (req, res) => {
  res.redirect('/api');
});

// ==================== 错误处理中间件 ====================

// 404处理 - 当没有匹配的路由时
app.use((req, res, next) => {
  res.status(404).json({
    success: false,
    message: `找不到资源: ${req.method} ${req.url}`,
    timestamp: new Date().toISOString()
  });
});

// 全局错误处理中间件
app.use((err: any, req: express.Request, res: express.Response, next: express.NextFunction) => {
  console.error('🚨 服务器错误:', {
    message: err.message,
    stack: err.stack,
    url: req.url,
    method: req.method,
    body: req.body,
    timestamp: new Date().toISOString()
  });

  const statusCode = err.statusCode || 500;
  const message = err.message || '服务器内部错误';
  
  res.status(statusCode).json({
    success: false,
    message: message,
    error: process.env.NODE_ENV === 'development' ? {
      stack: err.stack,
      details: err.details
    } : undefined,
    timestamp: new Date().toISOString()
  });
});

// ==================== 服务器启动 ====================

const PORT = process.env.PORT || 5000;
const HOST = process.env.HOST || 'localhost';

app.listen(PORT, () => {
  console.log('\n🚀 课程资源管理系统后端启动成功！');
  console.log('========================================');
  console.log(`📊 服务器信息:`);
  console.log(`   地址: http://${HOST}:${PORT}`);
  console.log(`   环境: ${process.env.NODE_ENV || 'development'}`);
  console.log(`   PID: ${process.pid}`);
  console.log('\n🔗 访问地址:');
  console.log(`   API文档: http://${HOST}:${PORT}/api`);
  console.log(`   健康检查: http://${HOST}:${PORT}/api/health`);
  console.log(`   系统信息: http://${HOST}:${PORT}/api/system/info`);
  console.log(`   调试状态: http://${HOST}:${PORT}/api/debug/status`);
  console.log('\n📁 静态文件服务:');
  console.log(`   课程封面: http://${HOST}:${PORT}/course_covers/`);
  console.log(`   课程截图: http://${HOST}:${PORT}/course_screenshots/`);
  console.log(`   上传文件: http://${HOST}:${PORT}/uploads/`);
  console.log(`   (备用路径: http://${HOST}:${PORT}/static/course_covers/)`);
  console.log('\n👤 用户认证:');
  console.log(`   登录接口: POST http://${HOST}:${PORT}/api/auth/login`);
  console.log(`   注册接口: POST http://${HOST}:${PORT}/api/auth/register`);
  console.log('\n📤 文件上传:');
  console.log(`   单文件上传: POST http://${HOST}:${PORT}/api/upload/single`);
  console.log(`   头像上传: POST http://${HOST}:${PORT}/api/upload/avatar`);
  console.log(`   课程封面上传: POST http://${HOST}:${PORT}/api/upload/cover`);
  console.log('\n📚 课程管理:');
  console.log(`   课程列表: GET http://${HOST}:${PORT}/api/courses`);
  console.log(`   课程搜索: GET http://${HOST}:${PORT}/api/courses/search?q=关键词`);
  console.log('========================================\n');
  
  // 打印内存使用情况
  const used = process.memoryUsage();
  console.log('💾 内存使用情况:');
  console.log(`   RSS: ${Math.round(used.rss / 1024 / 1024)}MB`);
  console.log(`   Heap Total: ${Math.round(used.heapTotal / 1024 / 1024)}MB`);
  console.log(`   Heap Used: ${Math.round(used.heapUsed / 1024 / 1024)}MB`);
  console.log(`   External: ${Math.round(used.external / 1024 / 1024)}MB`);
});

// 优雅关闭处理
process.on('SIGTERM', () => {
  console.log('🛑 收到SIGTERM信号，开始优雅关闭...');
  process.exit(0);
});

process.on('SIGINT', () => {
  console.log('🛑 收到SIGINT信号，开始优雅关闭...');
  process.exit(0);
});

// 未捕获异常处理
process.on('uncaughtException', (error) => {
  console.error('💥 未捕获的异常:', error);
  process.exit(1);
});

process.on('unhandledRejection', (reason, promise) => {
  console.error('💥 未处理的Promise拒绝:', reason);
});

// 导出app实例，便于测试
export default app;