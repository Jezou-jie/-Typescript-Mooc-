// scripts/fixCourseImages.ts
import mongoose from 'mongoose';
import Course from '../models/Course';
import dotenv from 'dotenv';
import fs from 'fs';
import path from 'path';

dotenv.config();

async function fixCourseImages() {
  try {
    await mongoose.connect(process.env.MONGODB_URI || 'mongodb://localhost:27017/course_management');
    console.log('数据库连接成功\n');

    // 项目根目录和图片目录
    const projectRoot = path.join(__dirname, '..', '..');
    const coversPath = path.join(projectRoot, 'course_covers');
    
    if (!fs.existsSync(coversPath)) {
      console.error(`错误：图片目录不存在: ${coversPath}`);
      process.exit(1);
    }

    // 读取所有本地图片文件
    const imageFiles = fs.readdirSync(coversPath);
    console.log(`找到 ${imageFiles.length} 个本地图片文件\n`);

    // 显示前20个文件
    console.log('前20个本地图片文件:');
    imageFiles.slice(0, 20).forEach((file, index) => {
      console.log(`${index + 1}. ${file}`);
    });

    // 获取数据库中的所有课程（限制数量用于测试）
    const courses = await Course.find({}).limit(50);
    console.log(`\n从数据库获取 ${courses.length} 个课程\n`);

    let updatedCount = 0;

    // 为每个课程尝试匹配本地图片
    for (const course of courses) {
      const courseId = course._id.toString();
      const courseTitle = course.title;
      
      console.log(`\n处理课程: ${courseTitle}`);
      console.log(`  ID: ${courseId}`);

      // 可能的匹配策略（按优先级）：
      // 1. 通过标题关键词匹配
      // 2. 通过文件中的时间戳匹配
      // 3. 通过相似度匹配

      // 清理课程标题用于匹配（移除特殊字符）
      const cleanTitle = courseTitle
        .replace(/[：:]/g, '')  // 移除冒号
        .replace(/[（）()]/g, '') // 移除括号
        .replace(/\s+/g, '')     // 移除空格
        .replace(/──/g, '')      // 移除长破折号
        .substring(0, 15);       // 取前15个字符

      console.log(`  清理后标题: ${cleanTitle}`);

      // 查找匹配的图片文件
      const matchingFiles = imageFiles.filter(file => {
        const fileName = path.basename(file, path.extname(file));
        
        // 策略1：文件名包含课程标题关键词
        if (cleanTitle && fileName.includes(cleanTitle)) {
          return true;
        }
        
        // 策略2：课程标题包含文件名关键词（取文件名前10个字符）
        const fileKey = fileName.substring(0, 10);
        if (fileKey && courseTitle.includes(fileKey)) {
          return true;
        }
        
        // 策略3：提取文件名中的可能标题部分（移除时间戳）
        const nameWithoutTimestamp = fileName.replace(/_\d+$/, '');
        if (nameWithoutTimestamp && courseTitle.includes(nameWithoutTimestamp)) {
          return true;
        }
        
        return false;
      });

      if (matchingFiles.length > 0) {
        console.log(`  找到匹配文件: ${matchingFiles.join(', ')}`);
        
        // 选择第一个匹配的文件
        const matchedFile = matchingFiles[0];
        const filePath = path.join(coversPath, matchedFile);
        const stats = fs.statSync(filePath);
        
        // 更新数据库记录
        await Course.findByIdAndUpdate(courseId, {
          'coverImage.localPath': `course_covers\\${matchedFile}`,
          'coverImage.fileName': matchedFile,
          'coverImage.downloaded': true,
          'coverImage.size': stats.size,
          'coverImage.format': path.extname(matchedFile).substring(1),
          'coverImage.width': 0, // 如果需要，可以解析图片尺寸
          'coverImage.height': 0
        });
        
        console.log(`  ✓ 已更新数据库记录`);
        updatedCount++;
      } else {
        console.log(`  ✗ 未找到匹配的本地图片`);
        
        // 检查是否有远程图片URL
        const hasRemoteImage = course.metadata?.imageUrl || course.rawData?.bigPhoto;
        console.log(`  有远程图片URL: ${hasRemoteImage ? '是' : '否'}`);
      }
    }

    console.log(`\n修复完成！`);
    console.log(`总共更新了 ${updatedCount} 个课程的图片记录`);

    // 验证修复结果
    console.log('\n=== 验证修复结果 ===');
    const sampleCourses = await Course.find({ 'coverImage.downloaded': true }).limit(5);
    sampleCourses.forEach(course => {
      console.log(`课程: ${course.title}`);
      console.log(`  本地路径: ${course.coverImage?.localPath}`);
      console.log(`  已下载: ${course.coverImage?.downloaded}`);
      console.log('');
    });

    await mongoose.disconnect();

  } catch (error) {
    console.error('修复失败:', error);
    process.exit(1);
  }
}

fixCourseImages();