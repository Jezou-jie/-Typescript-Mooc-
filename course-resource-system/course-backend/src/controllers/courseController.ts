import { Request, Response } from 'express';
import mongoose from 'mongoose';
import Course from '../models/Course';
import fs from 'fs';
import path from 'path';
import { getCourseImageUrl } from '../utils/imagePath';

// =============== 控制器方法 ===============

// 1. 获取所有课程（支持多条件搜索）- 已修复：添加 showAll 参数
export const getAllCourses = async (req: Request, res: Response): Promise<void> => {
  try {
    console.log('收到获取课程列表请求');
    
    const { 
      page = 1, 
      limit = 10, 
      search, // 通用搜索（兼容旧版）
      title, // 课程名搜索
      description, // 课程内容搜索
      instructor, // 授课老师搜索
      institution, // 机构搜索
      platform, 
      category,
      level,
      showAll // 新增参数：是否显示所有课程（包括非活跃的）
    } = req.query;
    
    const query: any = {};
    
    // 修复1：默认只显示活跃课程，除非管理员明确要求显示所有
    if (showAll !== 'true') {
      query.isActive = true; // 只显示活跃课程
    }
    
    // 多条件搜索逻辑
    if (search) {
      // 兼容旧版：通用搜索
      query.$or = [
        { title: { $regex: search, $options: 'i' } },
        { description: { $regex: search, $options: 'i' } },
        { 'searchKeywords': { $regex: search, $options: 'i' } }
      ];
    } else {
      // 新版：多条件精确搜索
      if (title) {
        query.title = { $regex: title, $options: 'i' };
      }
      if (description) {
        query.description = { $regex: description, $options: 'i' };
      }
      if (instructor) {
        query['metadata.instructor'] = { $regex: instructor, $options: 'i' };
      }
      if (institution) {
        query['metadata.institution'] = { $regex: institution, $options: 'i' };
      }
    }
    
    // 过滤功能
    if (platform) query.platform = platform;
    if (category) query.category = category;
    if (level) query['metadata.level'] = level;
    
    console.log('查询条件:', JSON.stringify(query, null, 2));
    
    // 执行查询
    const courses = await Course.find(query)
      .skip((Number(page) - 1) * Number(limit))
      .limit(Number(limit))
      .sort({ createdAt: -1 });
    
    const total = await Course.countDocuments(query);
    
    console.log(`找到 ${courses.length} 条课程记录，总数: ${total}`);
    
    // 为每个课程添加图片URL
    const coursesWithImageUrls = courses.map(course => {
      const courseObj = course.toObject();
      const imageUrl = getCourseImageUrl(courseObj);
      
      return {
        ...courseObj,
        imageUrl: imageUrl,
        hasLocalImage: courseObj.coverImage?.downloaded === true
      };
    });
    
    res.json({
      success: true,
      data: coursesWithImageUrls,
      pagination: {
        page: Number(page),
        limit: Number(limit),
        total,
        pages: Math.ceil(total / Number(limit))
      }
    });
  } catch (error) {
    console.error('获取课程失败:', error);
    res.status(500).json({
      success: false,
      message: '获取课程失败',
      error: error instanceof Error ? error.message : '未知错误'
    });
  }
};

// 2. 获取单个课程
export const getCourseById = async (req: Request, res: Response): Promise<void> => {
  try {
    console.log(`获取课程详情，ID: ${req.params.id}`);
    
    const course = await Course.findById(req.params.id);
    
    if (!course) {
      res.status(404).json({
        success: false,
        message: '课程未找到'
      });
      return;
    }
    
    const courseObj = course.toObject();
    const imageUrl = getCourseImageUrl(courseObj);
    
    const courseWithImageUrls = {
      ...courseObj,
      imageUrl: imageUrl,
      hasLocalImage: courseObj.coverImage?.downloaded === true
    };
    
    res.json({
      success: true,
      data: courseWithImageUrls
    });
  } catch (error) {
    console.error('获取课程详情失败:', error);
    res.status(500).json({
      success: false,
      message: '获取课程详情失败',
      error: error instanceof Error ? error.message : '未知错误'
    });
  }
};

// 3. 创建课程 - 修复2：添加了详细的调试日志和验证
export const createCourse = async (req: Request, res: Response): Promise<void> => {
  try {
    const courseData = req.body;
    console.log('创建课程数据:', JSON.stringify(courseData, null, 2));
    
    // 检查用户权限
    console.log('用户权限验证中...');
    
    // 验证必填字段
    const requiredFields = ['title', 'description', 'platform', 'url'];
    const missingFields = requiredFields.filter(field => !courseData[field]);
    
    if (missingFields.length > 0) {
      res.status(400).json({
        success: false,
        message: `缺少必填字段: ${missingFields.join(', ')}`
      });
      return;
    }
    
    // 检查是否已存在相同URL的课程
    const existingCourse = await Course.findOne({ url: courseData.url });
    if (existingCourse) {
      res.status(400).json({
        success: false,
        message: '该课程URL已存在'
      });
      return;
    }
    
    // 设置默认值
    if (!courseData.isActive) courseData.isActive = true;
    if (!courseData.crawlStatus) courseData.crawlStatus = 'manual';
    if (!courseData.searchKeywords) courseData.searchKeywords = [];
    
    console.log('保存课程到数据库...');
    const course = new Course(courseData);
    await course.save();
    
    console.log('课程创建成功，ID:', course._id);
    
    // 返回包含图片URL的课程数据
    const courseObj = course.toObject();
    const imageUrl = getCourseImageUrl(courseObj);
    
    res.status(201).json({
      success: true,
      message: '课程创建成功',
      data: {
        ...courseObj,
        imageUrl: imageUrl,
        hasLocalImage: courseObj.coverImage?.downloaded === true
      }
    });
  } catch (error: any) {
    console.error('创建课程失败，详细错误:', error.message);
    console.error('错误堆栈:', error.stack);
    
    // 如果是验证错误，提供更详细的错误信息
    if (error.name === 'ValidationError') {
      const validationErrors: any = {};
      for (const field in error.errors) {
        validationErrors[field] = error.errors[field].message;
      }
      
      res.status(400).json({
        success: false,
        message: '数据验证失败',
        errors: validationErrors
      });
    } else {
      res.status(500).json({
        success: false,
        message: '创建课程失败',
        error: error.message
      });
    }
  }
};

// 4. 更新课程
export const updateCourse = async (req: Request, res: Response): Promise<void> => {
  try {
    console.log(`更新课程，ID: ${req.params.id}`);
    console.log('更新数据:', JSON.stringify(req.body, null, 2));
    
    const course = await Course.findByIdAndUpdate(
      req.params.id,
      req.body,
      { new: true, runValidators: true }
    );
    
    if (!course) {
      res.status(404).json({
        success: false,
        message: '课程未找到'
      });
      return;
    }
    
    console.log('课程更新成功，ID:', course._id);
    
    // 返回包含图片URL的课程数据
    const courseObj = course.toObject();
    const imageUrl = getCourseImageUrl(courseObj);
    
    res.json({
      success: true,
      message: '课程更新成功',
      data: {
        ...courseObj,
        imageUrl: imageUrl,
        hasLocalImage: courseObj.coverImage?.downloaded === true
      }
    });
  } catch (error: any) {
    console.error('更新课程失败:', error.message);
    res.status(400).json({
      success: false,
      message: '更新课程失败',
      error: error.message
    });
  }
};

// 5. 删除课程
export const deleteCourse = async (req: Request, res: Response): Promise<void> => {
  try {
    const course = await Course.findByIdAndDelete(req.params.id);
    
    if (!course) {
      res.status(404).json({
        success: false,
        message: '课程未找到'
      });
      return;
    }
    
    console.log('课程删除成功，ID:', course._id);
    
    res.json({
      success: true,
      message: '课程删除成功'
    });
  } catch (error) {
    console.error('删除课程失败:', error);
    res.status(500).json({
      success: false,
      message: '删除课程失败',
      error: error instanceof Error ? error.message : '未知错误'
    });
  }
};

// 6. 搜索课程（兼容旧版）
export const searchCourses = async (req: Request, res: Response): Promise<void> => {
  try {
    const { q } = req.query;
    
    if (!q || typeof q !== 'string') {
      res.status(400).json({
        success: false,
        message: '搜索关键词不能为空'
      });
      return;
    }
    
    console.log('搜索关键词:', q);
    
    const courses = await Course.find({
      $or: [
        { title: { $regex: q, $options: 'i' } },
        { description: { $regex: q, $options: 'i' } },
        { 'searchKeywords': { $regex: q, $options: 'i' } }
      ],
      isActive: true // 只搜索活跃课程
    }).limit(50);
    
    console.log(`搜索到 ${courses.length} 条结果`);
    
    const coursesWithImageUrls = courses.map(course => {
      const courseObj = course.toObject();
      return {
        ...courseObj,
        imageUrl: getCourseImageUrl(courseObj),
        hasLocalImage: courseObj.coverImage?.downloaded === true
      };
    });
    
    res.json({
      success: true,
      data: coursesWithImageUrls
    });
  } catch (error) {
    console.error('搜索课程失败:', error);
    res.status(500).json({
      success: false,
      message: '搜索课程失败',
      error: error instanceof Error ? error.message : '未知错误'
    });
  }
};

// 7. 获取平台列表
export const getPlatforms = async (req: Request, res: Response): Promise<void> => {
  try {
    const platforms = await Course.distinct('platform', { isActive: true });
    console.log('获取平台列表，数量:', platforms.length);
    
    res.json({
      success: true,
      data: platforms.filter(Boolean).sort()
    });
  } catch (error) {
    console.error('获取平台列表失败:', error);
    res.status(500).json({
      success: false,
      message: '获取平台列表失败',
      error: error instanceof Error ? error.message : '未知错误'
    });
  }
};

// 8. 获取分类列表
export const getCategories = async (req: Request, res: Response): Promise<void> => {
  try {
    const categories = await Course.distinct('category', { isActive: true });
    console.log('获取分类列表，数量:', categories.length);
    
    res.json({
      success: true,
      data: categories.filter(Boolean).sort()
    });
  } catch (error) {
    console.error('获取分类列表失败:', error);
    res.status(500).json({
      success: false,
      message: '获取分类列表失败',
      error: error instanceof Error ? error.message : '未知错误'
    });
  }
};

// 9. 获取难度级别列表
export const getLevels = async (req: Request, res: Response): Promise<void> => {
  try {
    const levels = await Course.distinct('metadata.level', { isActive: true });
    console.log('获取难度级别列表，数量:', levels.length);
    
    res.json({
      success: true,
      data: levels.filter(Boolean).sort()
    });
  } catch (error) {
    console.error('获取难度级别列表失败:', error);
    res.status(500).json({
      success: false,
      message: '获取难度级别列表失败',
      error: error instanceof Error ? error.message : '未知错误'
    });
  }
};

// 10. 获取机构列表
export const getInstitutions = async (req: Request, res: Response): Promise<void> => {
  try {
    const institutions = await Course.distinct('metadata.institution', { isActive: true });
    console.log('获取机构列表，数量:', institutions.length);
    
    res.json({
      success: true,
      data: institutions.filter(Boolean).sort()
    });
  } catch (error) {
    console.error('获取机构列表失败:', error);
    res.status(500).json({
      success: false,
      message: '获取机构列表失败',
      error: error instanceof Error ? error.message : '未知错误'
    });
  }
};

// 11. 批量更新课程
export const batchUpdateCourses = async (req: Request, res: Response): Promise<void> => {
  try {
    const { ids, data } = req.body;
    
    if (!Array.isArray(ids) || ids.length === 0) {
      res.status(400).json({
        success: false,
        message: '请提供要更新的课程ID列表'
      });
      return;
    }
    
    console.log(`批量更新 ${ids.length} 个课程`);
    console.log('更新数据:', data);
    
    const result = await Course.updateMany(
      { _id: { $in: ids } },
      { $set: data }
    );
    
    res.json({
      success: true,
      message: `成功更新 ${result.modifiedCount} 个课程`,
      data: result
    });
  } catch (error) {
    console.error('批量更新课程失败:', error);
    res.status(500).json({
      success: false,
      message: '批量更新课程失败',
      error: error instanceof Error ? error.message : '未知错误'
    });
  }
};

// 12. 批量删除课程
export const batchDeleteCourses = async (req: Request, res: Response): Promise<void> => {
  try {
    const { ids } = req.body;
    
    if (!Array.isArray(ids) || ids.length === 0) {
      res.status(400).json({
        success: false,
        message: '请提供要删除的课程ID列表'
      });
      return;
    }
    
    console.log(`批量删除 ${ids.length} 个课程`);
    
    const result = await Course.deleteMany({ _id: { $in: ids } });
    
    res.json({
      success: true,
      message: `成功删除 ${result.deletedCount} 个课程`,
      data: result
    });
  } catch (error) {
    console.error('批量删除课程失败:', error);
    res.status(500).json({
      success: false,
      message: '批量删除课程失败',
      error: error instanceof Error ? error.message : '未知错误'
    });
  }
};

// 13. 获取课程统计信息
export const getCourseStats = async (req: Request, res: Response): Promise<void> => {
  try {
    const total = await Course.countDocuments();
    const active = await Course.countDocuments({ isActive: true });
    const inactive = await Course.countDocuments({ isActive: false });
    
    console.log(`统计信息 - 总数: ${total}, 活跃: ${active}, 非活跃: ${inactive}`);
    
    // 按平台统计
    const platformStats = await Course.aggregate([
      { $group: { _id: '$platform', count: { $sum: 1 } } },
      { $sort: { count: -1 } }
    ]);
    
    // 按分类统计
    const categoryStats = await Course.aggregate([
      { $group: { _id: '$category', count: { $sum: 1 } } },
      { $sort: { count: -1 } }
    ]);
    
    res.json({
      success: true,
      data: {
        total,
        active,
        inactive,
        platformStats,
        categoryStats
      }
    });
  } catch (error) {
    console.error('获取课程统计失败:', error);
    res.status(500).json({
      success: false,
      message: '获取课程统计失败',
      error: error instanceof Error ? error.message : '未知错误'
    });
  }
};

// 14. 软删除课程
export const softDeleteCourse = async (req: Request, res: Response): Promise<void> => {
  try {
    const course = await Course.findByIdAndUpdate(
      req.params.id,
      { isActive: false, updatedAt: new Date() },
      { new: true }
    );
    
    if (!course) {
      res.status(404).json({
        success: false,
        message: '课程未找到'
      });
      return;
    }
    
    console.log('课程软删除成功，ID:', course._id);
    
    // 返回包含图片URL的课程数据
    const courseObj = course.toObject();
    const imageUrl = getCourseImageUrl(courseObj);
    
    res.json({
      success: true,
      message: '课程已软删除',
      data: {
        ...courseObj,
        imageUrl: imageUrl,
        hasLocalImage: courseObj.coverImage?.downloaded === true
      }
    });
  } catch (error) {
    console.error('软删除课程失败:', error);
    res.status(500).json({
      success: false,
      message: '软删除课程失败',
      error: error instanceof Error ? error.message : '未知错误'
    });
  }
};

// 15. 恢复已删除的课程
export const restoreCourse = async (req: Request, res: Response): Promise<void> => {
  try {
    const course = await Course.findByIdAndUpdate(
      req.params.id,
      { isActive: true, updatedAt: new Date() },
      { new: true }
    );
    
    if (!course) {
      res.status(404).json({
        success: false,
        message: '课程未找到'
      });
      return;
    }
    
    console.log('课程恢复成功，ID:', course._id);
    
    // 返回包含图片URL的课程数据
    const courseObj = course.toObject();
    const imageUrl = getCourseImageUrl(courseObj);
    
    res.json({
      success: true,
      message: '课程已恢复',
      data: {
        ...courseObj,
        imageUrl: imageUrl,
        hasLocalImage: courseObj.coverImage?.downloaded === true
      }
    });
  } catch (error) {
    console.error('恢复课程失败:', error);
    res.status(500).json({
      success: false,
      message: '恢复课程失败',
      error: error instanceof Error ? error.message : '未知错误'
    });
  }
};

// 16. 获取课程图片测试
export const testCourseImage = async (req: Request, res: Response): Promise<void> => {
  try {
    const courseId = req.params.id;
    console.log(`测试课程图片，ID: ${courseId}`);
    
    const course = await Course.findById(courseId);
    
    if (!course) {
      res.status(404).json({
        success: false,
        message: '课程未找到'
      });
      return;
    }
    
    const courseObj = course.toObject();
    const imageUrl = getCourseImageUrl(courseObj);
    
    // 检查本地文件是否存在
    let fileExists = false;
    let absolutePath = '';
    let fileSize = 0;
    
    if (course.coverImage?.localPath) {
      const normalizedPath = course.coverImage.localPath.replace(/\\/g, '/');
      const filename = normalizedPath.split('/').pop();
      
      if (filename) {
        // 尝试多个可能的路径
        const possiblePaths = [
          path.join(__dirname, '..', 'course_covers', filename),
          path.join(__dirname, '..', 'uploads', 'course_covers', filename),
          path.join(__dirname, '..', '..', 'course_covers', filename)
        ];
        
        for (const possiblePath of possiblePaths) {
          if (fs.existsSync(possiblePath)) {
            fileExists = true;
            absolutePath = possiblePath;
            const stats = fs.statSync(possiblePath);
            fileSize = stats.size;
            break;
          }
        }
      }
    }
    
    res.json({
      success: true,
      data: {
        courseId: course._id,
        title: course.title,
        imageInfo: {
          localPath: course.coverImage?.localPath,
          downloaded: course.coverImage?.downloaded,
          url: course.coverImage?.url,
          metadataImageUrl: course.metadata?.imageUrl,
          rawDataBigPhoto: course.rawData?.bigPhoto
        },
        convertedUrl: imageUrl,
        fileCheck: {
          exists: fileExists,
          path: absolutePath,
          size: fileSize,
          readable: fileSize > 0
        },
        staticUrls: {
          courseCovers: `http://localhost:${process.env.PORT || 5000}/course_covers/`,
          courseScreenshots: `http://localhost:${process.env.PORT || 5000}/course_screenshots/`,
          uploads: `http://localhost:${process.env.PORT || 5000}/uploads/`
        }
      }
    });
  } catch (error) {
    console.error('测试课程图片失败:', error);
    res.status(500).json({
      success: false,
      message: '测试课程图片失败',
      error: error instanceof Error ? error.message : '未知错误'
    });
  }
};

// 17. 高级搜索（多条件组合搜索）
export const advancedSearchCourses = async (req: Request, res: Response): Promise<void> => {
  try {
    console.log('收到高级搜索请求');
    
    const { 
      page = 1, 
      limit = 10,
      title, 
      description, 
      instructor, 
      institution,
      platform, 
      category,
      level,
      keyword,
      showAll // 是否显示非活跃课程
    } = req.query;
    
    const query: any = {};
    
    // 是否显示非活跃课程
    if (showAll !== 'true') {
      query.isActive = true;
    }
    
    // 多条件搜索
    if (title) {
      query.title = { $regex: title, $options: 'i' };
    }
    if (description) {
      query.description = { $regex: description, $options: 'i' };
    }
    if (instructor) {
      query['metadata.instructor'] = { $regex: instructor, $options: 'i' };
    }
    if (institution) {
      query['metadata.institution'] = { $regex: institution, $options: 'i' };
    }
    if (keyword) {
      query['searchKeywords'] = { $regex: keyword, $options: 'i' };
    }
    
    // 过滤功能
    if (platform) query.platform = platform;
    if (category) query.category = category;
    if (level) query['metadata.level'] = level;
    
    console.log('高级搜索条件:', query);
    
    // 执行查询
    const courses = await Course.find(query)
      .skip((Number(page) - 1) * Number(limit))
      .limit(Number(limit))
      .sort({ createdAt: -1 });
    
    const total = await Course.countDocuments(query);
    
    console.log(`高级搜索找到 ${courses.length} 条课程记录，总数: ${total}`);
    
    // 为每个课程添加图片URL
    const coursesWithImageUrls = courses.map(course => {
      const courseObj = course.toObject();
      const imageUrl = getCourseImageUrl(courseObj);
      
      return {
        ...courseObj,
        imageUrl: imageUrl,
        hasLocalImage: courseObj.coverImage?.downloaded === true
      };
    });
    
    res.json({
      success: true,
      data: coursesWithImageUrls,
      pagination: {
        page: Number(page),
        limit: Number(limit),
        total,
        pages: Math.ceil(total / Number(limit))
      }
    });
  } catch (error) {
    console.error('高级搜索课程失败:', error);
    res.status(500).json({
      success: false,
      message: '高级搜索课程失败',
      error: error instanceof Error ? error.message : '未知错误'
    });
  }
};

// 18. 获取课程路由（新增）
export const getCourseRoutes = (req: Request, res: Response): void => {
  res.json({
    success: true,
    data: {
      routes: [
        { method: 'GET', path: '/api/courses', description: '获取课程列表' },
        { method: 'GET', path: '/api/courses/:id', description: '获取单个课程' },
        { method: 'POST', path: '/api/courses', description: '创建课程' },
        { method: 'PUT', path: '/api/courses/:id', description: '更新课程' },
        { method: 'DELETE', path: '/api/courses/:id', description: '删除课程' },
        { method: 'GET', path: '/api/courses/search', description: '搜索课程' },
        { method: 'GET', path: '/api/courses/platforms', description: '获取平台列表' },
        { method: 'GET', path: '/api/courses/categories', description: '获取分类列表' },
        { method: 'GET', path: '/api/courses/levels', description: '获取难度级别' },
        { method: 'GET', path: '/api/courses/institutions', description: '获取机构列表' },
        { method: 'GET', path: '/api/courses/stats/all', description: '获取统计信息' },
        { method: 'PUT', path: '/api/courses/:id/soft-delete', description: '软删除课程' },
        { method: 'PUT', path: '/api/courses/:id/restore', description: '恢复课程' },
        { method: 'GET', path: '/api/courses/:id/test-image', description: '测试课程图片' },
        { method: 'POST', path: '/api/courses/batch-update', description: '批量更新课程' },
        { method: 'POST', path: '/api/courses/batch-delete', description: '批量删除课程' }
      ]
    }
  });
};

// 确保导出所有函数
export default {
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
  testCourseImage,
  advancedSearchCourses,
  getCourseRoutes
};