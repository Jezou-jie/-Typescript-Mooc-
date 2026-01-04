// database/init.ts
import mongoose from 'mongoose';

async function initDatabase() {
  try {
    // 1. 连接到MongoDB（新版本mongoose不需要useNewUrlParser）
    await mongoose.connect('mongodb://127.0.0.1:27017/course_resource');
    
    console.log('✅ Connected to MongoDB');
    
    // 2. 定义Course模型
    const CourseSchema = new mongoose.Schema({
      title: { type: String, required: true, index: true },
      description: { type: String },
      category: { type: String },
      content: {
        overview: String,
        syllabus: String,
        extractedText: String
      },
      images: [{
        originalUrl: String,
        localPath: String,
        altText: String,
        ocrText: String
      }]
    });
    
    // 3. 创建文本索引
    CourseSchema.index({
      title: 'text',
      description: 'text',
      'content.overview': 'text',
      'content.syllabus': 'text',
      'content.extractedText': 'text',
      'images.ocrText': 'text'
    }, {
      weights: {
        title: 10,
        description: 5,
        'content.overview': 3,
        'content.syllabus': 2,
        'content.extractedText': 1,
        'images.ocrText': 1
      },
      name: 'TextIndex'
    });
    
    const Course = mongoose.model('Course', CourseSchema);
    
    // 4. 创建索引（如果不存在）
    await Course.ensureIndexes();
    console.log('✅ Text index created');
    
    // 5. 关闭连接
    await mongoose.connection.close();
    console.log('✅ Database initialization completed');
    
  } catch (error) {
    console.error('❌ Database initialization failed:', error);
    // 使用非零退出码退出进程
    if (typeof process !== 'undefined' && process.exit) {
      process.exit(1);
    }
  }
}

// 运行初始化
initDatabase();