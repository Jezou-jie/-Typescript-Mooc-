import { Request, Response } from 'express';
import mongoose from 'mongoose';
import User from '../models/User';
import Course from '../models/Course';
import Comment from '../models/Comment';
import { AuthRequest } from '../middlewares/auth';

// 系统状态检查
export const systemStatus = async (req: Request, res: Response): Promise<void> => {
  try {
    console.log('检查系统状态...');
    
    // 1. 检查数据库连接
    const dbState = mongoose.connection.readyState;
    const dbStates = ['断开连接', '已连接', '连接中', '断开连接中'];
    console.log('数据库状态:', dbStates[dbState]);
    
    // 2. 检查用户数据
    const userCount = await User.countDocuments();
    console.log('用户总数:', userCount);
    
    // 3. 检查课程数据
    const courseCount = await Course.countDocuments();
    console.log('课程总数:', courseCount);
    
    // 4. 检查集合（添加空值检查）
    let collectionNames: string[] = [];
    if (mongoose.connection.db) {
      const collections = await mongoose.connection.db.listCollections().toArray();
      collectionNames = collections.map(c => c.name);
    } else {
      console.warn('数据库连接未建立，无法获取集合列表');
    }
    
    // 5. 检查环境变量
    const env = {
      NODE_ENV: process.env.NODE_ENV,
      PORT: process.env.PORT,
      MONGODB_URI: process.env.MONGODB_URI ? '已设置' : '未设置',
      JWT_SECRET: process.env.JWT_SECRET ? '已设置' : '未设置'
    };
    
    res.json({
      success: true,
      data: {
        timestamp: new Date().toISOString(),
        database: {
          state: dbStates[dbState],
          name: mongoose.connection.name || '未连接',
          host: mongoose.connection.host || '未连接',
          port: mongoose.connection.port || '未连接',
          collections: collectionNames
        },
        data: {
          users: userCount,
          courses: courseCount,
          comments: await Comment.countDocuments()
        },
        environment: env,
        paths: {
          currentDir: __dirname,
          rootDir: process.cwd()
        }
      }
    });
  } catch (error) {
    console.error('系统状态检查失败:', error);
    res.status(500).json({
      success: false,
      message: '系统状态检查失败',
      error: error instanceof Error ? error.message : '未知错误'
    });
  }
};

// 创建测试数据
export const createTestData = async (req: Request, res: Response): Promise<void> => {
  try {
    const authReq = req as AuthRequest;
    
    // 只有管理员可以创建测试数据
    if (authReq.userRole !== 'admin') {
      res.status(403).json({
        success: false,
        message: '需要管理员权限'
      });
      return;
    }
    
    console.log('创建测试数据...');
    
    // 检查是否有课程数据
    const existingCourses = await Course.countDocuments();
    
    if (existingCourses > 0) {
      res.json({
        success: true,
        message: `数据库中已有 ${existingCourses} 门课程`,
        data: { courseCount: existingCourses }
      });
      return;
    }
    
    // 创建测试课程数据
    const testCourses = [
      {
        title: 'Python编程从入门到实践',
        description: '学习Python基础语法、数据结构、面向对象编程和常用库',
        category: '编程开发',
        platform: '慕课网',
        url: 'https://www.imooc.com/course/python',
        content: {
          overview: '本课程适合零基础学员，通过大量实例教学，快速掌握Python编程',
          syllabus: 'Python基础、数据类型、函数、面向对象、文件操作、网络编程',
          requirements: '无需编程基础，有计算机基础操作知识即可',
          teachingMethod: '视频教学+在线编程练习+项目实战',
          assessment: '每周作业+期中项目+期末考试',
          textbook: '《Python编程从入门到实践》'
        },
        metadata: {
          duration: '12周',
          level: '初级',
          language: '中文',
          instructor: '张老师',
          institution: '清华大学计算机系',
          rating: 4.8,
          reviewCount: 1250,
          enrolledCount: 8500,
          imageUrl: 'https://img1.mukewang.com/szimg/5ec33e9709b1892e05400304.jpg',
          tags: ['Python', '编程', '入门']
        },
        coverImage: {
          url: 'https://img1.mukewang.com/szimg/5ec33e9709b1892e05400304.jpg',
          downloaded: false
        },
        isActive: true
      },
      {
        title: '机器学习实战',
        description: '掌握机器学习核心算法，包括监督学习和非监督学习',
        category: '人工智能',
        platform: 'Coursera',
        url: 'https://www.coursera.org/learn/machine-learning',
        content: {
          overview: '斯坦福大学机器学习课程，涵盖机器学习的基本概念和方法',
          syllabus: '线性回归、逻辑回归、神经网络、支持向量机、聚类、降维',
          requirements: 'Python基础、线性代数、概率统计',
          teachingMethod: '视频讲座+编程作业+在线测验',
          assessment: '每周编程作业+期末考试',
          textbook: '《Pattern Recognition and Machine Learning》'
        },
        metadata: {
          duration: '16周',
          level: '中级',
          language: '英文',
          instructor: 'Andrew Ng',
          institution: 'Stanford University',
          rating: 4.9,
          reviewCount: 23000,
          enrolledCount: 2500000,
          imageUrl: 'https://d3njjcbhbojbot.cloudfront.net/api/utilities/v1/imageproxy/https://d15cw65ipctsrr.cloudfront.net/02/8cc2c3beb947c0ad161e2532e673f6/Machine-Learning-Stanford.png',
          tags: ['机器学习', '人工智能', '数据科学']
        },
        coverImage: {
          url: 'https://d3njjcbhbojbot.cloudfront.net/api/utilities/v1/imageproxy/https://d15cw65ipctsrr.cloudfront.net/02/8cc2c3beb947c0ad161e2532e673f6/Machine-Learning-Stanford.png',
          downloaded: false
        },
        isActive: true
      },
      {
        title: 'Web前端开发全栈课程',
        description: '学习HTML、CSS、JavaScript、React和Node.js等全栈技术',
        category: '前端开发',
        platform: '学堂在线',
        url: 'https://www.xuetangx.com/course/web',
        content: {
          overview: '从零开始学习现代Web开发技术，包括前端和后端',
          syllabus: 'HTML5、CSS3、JavaScript、React、Node.js、MongoDB',
          requirements: '计算机基础操作',
          teachingMethod: '在线视频+代码练习+项目开发',
          assessment: '章节作业+项目开发+期末考试',
          textbook: '《JavaScript高级程序设计》'
        },
        metadata: {
          duration: '15周',
          level: '初级',
          language: '中文',
          instructor: '李老师',
          institution: '北京大学',
          rating: 4.7,
          reviewCount: 890,
          enrolledCount: 5200,
          imageUrl: 'https://img.xuetangx.com/course/20230101/638a9f8c7c5c4122803351.png',
          tags: ['前端', '全栈', 'Web开发']
        },
        coverImage: {
          url: 'https://img.xuetangx.com/course/20230101/638a9f8c7c5c4122803351.png',
          downloaded: false
        },
        isActive: true
      },
      {
        title: '数据结构与算法',
        description: '学习常用的数据结构和算法，提高编程能力',
        category: '计算机科学',
        platform: 'edX',
        url: 'https://www.edx.org/course/data-structures',
        content: {
          overview: '掌握基本的数据结构和算法，学习如何分析算法复杂度',
          syllabus: '数组、链表、栈、队列、树、图、排序、搜索',
          requirements: '编程基础、数学基础',
          teachingMethod: '视频教学+在线练习+编程作业',
          assessment: '编程作业+期中考试+期末考试',
          textbook: '《算法导论》'
        },
        metadata: {
          duration: '10周',
          level: '中级',
          language: '英文',
          instructor: 'Robert Sedgewick',
          institution: 'Princeton University',
          rating: 4.8,
          reviewCount: 3400,
          enrolledCount: 120000,
          imageUrl: 'https://prod-discovery.edx-cdn.org/media/course/image/0e575a39-da5e-4e33-8b0d-8b8e8b8e8b8e.png',
          tags: ['数据结构', '算法', '计算机科学']
        },
        coverImage: {
          url: 'https://prod-discovery.edx-cdn.org/media/course/image/0e575a39-da5e-4e33-8b0d-8b8e8b8e8b8e.png',
          downloaded: false
        },
        isActive: true
      }
    ];
    
    const createdCourses = [];
    
    for (const courseData of testCourses) {
      try {
        // 检查是否已存在
        const existing = await Course.findOne({ title: courseData.title });
        if (!existing) {
          const course = new Course(courseData);
          await course.save();
          createdCourses.push(course.title);
          console.log(`创建课程: ${course.title}`);
        }
      } catch (error) {
        console.error(`创建课程失败 ${courseData.title}:`, error);
      }
    }
    
    const totalCourses = await Course.countDocuments();
    
    res.json({
      success: true,
      message: createdCourses.length > 0 
        ? `成功创建 ${createdCourses.length} 门测试课程` 
        : '没有创建新课程（可能已存在）',
      data: {
        created: createdCourses,
        totalCourses: totalCourses
      }
    });
    
  } catch (error) {
    console.error('创建测试数据失败:', error);
    res.status(500).json({
      success: false,
      message: '创建测试数据失败',
      error: error instanceof Error ? error.message : '未知错误'
    });
  }
};

// 修复用户权限
export const fixUserPermissions = async (req: Request, res: Response): Promise<void> => {
  try {
    const authReq = req as AuthRequest;
    
    if (authReq.userRole !== 'admin') {
      res.status(403).json({
        success: false,
        message: '需要管理员权限'
      });
      return;
    }
    
    // 查找admin用户
    const adminUser = await User.findOne({ username: 'admin' });
    if (adminUser && adminUser.role !== 'admin') {
      adminUser.role = 'admin';
      await adminUser.save();
      console.log('修复admin用户权限');
    }
    
    // 确保至少有一个admin用户
    const adminCount = await User.countDocuments({ role: 'admin' });
    if (adminCount === 0) {
      // 创建admin用户
      const newAdmin = new User({
        username: 'admin',
        email: 'admin@example.com',
        password: 'admin123', // 会自动加密
        role: 'admin'
      });
      await newAdmin.save();
      console.log('创建admin用户');
    }
    
    res.json({
      success: true,
      message: '用户权限修复完成',
      data: {
        adminCount: await User.countDocuments({ role: 'admin' }),
        userCount: await User.countDocuments({ role: 'user' })
      }
    });
  } catch (error) {
    console.error('修复用户权限失败:', error);
    res.status(500).json({
      success: false,
      message: '修复用户权限失败'
    });
  }
};

export default {
  systemStatus,
  createTestData,
  fixUserPermissions
};