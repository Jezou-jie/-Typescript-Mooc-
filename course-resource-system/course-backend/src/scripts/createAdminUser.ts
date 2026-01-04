// course-backend/src/scripts/createAdminUser.ts
import mongoose from 'mongoose';
import User from '../models/User';  // 改为默认导入
import dotenv from 'dotenv';

// 加载环境变量
dotenv.config();

const createAdminUser = async () => {
  try {
    console.log('开始创建管理员用户...');
    
    // 连接到数据库
    const mongoUri = process.env.MONGODB_URI || 'mongodb://localhost:27017/course_resource_system';
    console.log('连接到数据库:', mongoUri);
    
    await mongoose.connect(mongoUri);
    
    console.log('数据库连接成功');
    
    // 检查是否已存在管理员
    const existingAdmin = await User.findOne({ username: 'admin' });
    
    if (existingAdmin) {
      console.log('管理员账户已存在');
      console.log('用户名: admin');
      console.log('如需重置密码，请手动更新');
      await mongoose.disconnect();
      process.exit(0);
    }
    
    // 创建管理员用户
    const adminUser = new User({
      username: 'admin',
      email: 'admin@example.com',
      password: 'admin123', // 初始密码，建议首次登录后修改
      role: 'admin',
      avatar: ''
    });
    
    await adminUser.save();
    
    console.log('管理员账户创建成功！');
    console.log('==============================');
    console.log('用户名: admin');
    console.log('密码: admin123');
    console.log('邮箱: admin@example.com');
    console.log('角色: 管理员');
    console.log('==============================');
    console.log('请尽快登录并修改密码！');
    
    await mongoose.disconnect();
    process.exit(0);
  } catch (error) {
    console.error('创建管理员账户失败:', error);
    process.exit(1);
  }
};

// 执行函数
createAdminUser();