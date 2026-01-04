const mongoose = require('mongoose');
require('dotenv').config();

const User = require('../src/models/User');

async function initAdmin() {
  try {
    // 连接数据库
    await mongoose.connect(process.env.MONGODB_URI || 'mongodb://localhost:27017/course_management');
    console.log('数据库连接成功');
    
    // 检查是否已存在admin用户
    const existingAdmin = await User.findOne({ username: 'admin' });
    
    if (existingAdmin) {
      console.log('Admin用户已存在');
      console.log('用户名:', existingAdmin.username);
      console.log('角色:', existingAdmin.role);
      process.exit(0);
    }
    
    // 创建admin用户
    const adminUser = new User({
      username: 'admin',
      email: 'admin@example.com',
      password: 'admin123', // 会自动加密
      role: 'admin'
    });
    
    await adminUser.save();
    console.log('Admin用户创建成功');
    console.log('用户名: admin');
    console.log('密码: admin123');
    console.log('邮箱: admin@example.com');
    console.log('角色: admin');
    
    process.exit(0);
  } catch (error) {
    console.error('初始化失败:', error);
    process.exit(1);
  }
}

initAdmin();