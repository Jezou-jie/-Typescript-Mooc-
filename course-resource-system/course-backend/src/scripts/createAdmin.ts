// course-backend/src/scripts/createAdmin.ts
import mongoose from 'mongoose';
import dotenv from 'dotenv';
import User from '../models/User';

dotenv.config();

async function createAdmin() {
  try {
    await mongoose.connect(process.env.MONGODB_URI || 'mongodb://localhost:27017/course_management');
    console.log('数据库连接成功');

    // 检查是否已存在admin用户
    const existingAdmin = await User.findOne({ username: 'admin' });
    if (existingAdmin) {
      console.log('管理员账号已存在');
      process.exit(0);
    }

    // 创建管理员用户
    const admin = new User({
      username: 'admin',
      password: 'admin123', // 密码会自动加密
      email: 'admin@example.com',
      role: 'admin'
    });

    await admin.save();
    console.log('管理员账号创建成功');
    console.log('用户名: admin');
    console.log('密码: admin123');

    process.exit(0);
  } catch (error) {
    console.error('创建管理员失败:', error);
    process.exit(1);
  }
}

createAdmin();