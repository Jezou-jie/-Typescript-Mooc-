// config/database.ts
import mongoose from 'mongoose';
import dotenv from 'dotenv';

dotenv.config();

const connectDB = async () => {
  try {
    // 修正连接字符串
    const mongoURI = process.env.MONGODB_URI || 'mongodb://localhost:27017/course_resource';
    
    console.log('连接 MongoDB，URI:', mongoURI);
    
    // 对于 Mongoose 6.x 及以上版本，useNewUrlParser 和 useUnifiedTopology 已不再需要
    // 它们默认就是 true，如果指定这些选项反而会报错
    await mongoose.connect(mongoURI);
    
    console.log('✅ MongoDB 连接成功');
    
    // 等待连接完全建立后再访问数据库
    const db = mongoose.connection.db;
    if (!db) {
      throw new Error('数据库连接未建立');
    }
    
    console.log('数据库名称:', db.databaseName);
    
    // 检查集合
    const collections = await db.listCollections().toArray();
    console.log('📂 可用集合:');
    collections.forEach(col => {
      console.log(`  - ${col.name}`);
    });
    
  } catch (error) {
    console.error('❌ MongoDB 连接错误:', error);
    process.exit(1);
  }
};

export default connectDB;