import mongoose, { Schema, Document } from 'mongoose';

export interface ICourse extends Document {
  _id: mongoose.Types.ObjectId;
  title: string;
  description: string;
  category: string;
  subCategory?: string;
  platform: string;
  url: string;
  
  content: {
    overview: string;
    syllabus: string;
    requirements: string;
    teachingMethod: string;
    assessment: string;
    textbook: string;
  };
  
  metadata: {
    duration: string;
    level: string;
    language: string;
    instructor: string;
    institution: string;
    startDate: Date;
    endDate: Date;
    credit: number;
    enrolledCount: number;
    rating: number;
    reviewCount: number;
    imageUrl: string;
    tags: string[];
  };
  
  coverImage: {
    url: string;
    localPath: string;
    fileName: string;
    size: number;
    width: number;
    height: number;
    format: string;
    downloaded: boolean;
  };
  
  screenshots: {
    overview: string;
    full: string;
    syllabus: string;
    cover: string;
  };
  
  crawledAt: Date;
  lastCrawledAt: Date;
  crawlStatus: string;
  retryCount: number;
  
  rawData: Record<string, any>;
  
  searchKeywords: string[];
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
  __v: number;  // 注意：这里定义为非可选，但我们会删除它
  
  // 添加虚拟字段
  isNewCourse?: boolean;
}

const CourseSchema: Schema = new Schema({
  title: { 
    type: String, 
    required: [true, '课程标题不能为空'],
    trim: true
  },
  description: { 
    type: String, 
    required: [true, '课程描述不能为空'],
    trim: true
  },
  category: { 
    type: String, 
    required: [true, '课程分类不能为空'],
    trim: true
  },
  subCategory: { type: String },
  platform: { 
    type: String, 
    required: [true, '课程平台不能为空'],
    trim: true
  },
  url: { 
    type: String, 
    required: [true, '课程链接不能为空'],
    unique: true,
    trim: true
  },
  
  content: {
    overview: { type: String, default: '' },
    syllabus: { type: String, default: '' },
    requirements: { type: String, default: '' },
    teachingMethod: { type: String, default: '' },
    assessment: { type: String, default: '' },
    textbook: { type: String, default: '' },
  },
  
  metadata: {
    duration: { type: String, default: '' },
    level: { type: String, default: '' },
    language: { type: String, default: '' },
    instructor: { type: String, default: '' },
    institution: { type: String, default: '' },
    startDate: { type: Date },
    endDate: { type: Date },
    credit: { type: Number, default: 0 },
    enrolledCount: { type: Number, default: 0 },
    rating: { type: Number, default: 0 },
    reviewCount: { type: Number, default: 0 },
    imageUrl: { type: String, default: '' },
    tags: [{ type: String }],
  },
  
  coverImage: {
    url: { type: String, default: '' },
    localPath: { type: String, default: '' },
    fileName: { type: String, default: '' },
    size: { type: Number, default: 0 },
    width: { type: Number, default: 0 },
    height: { type: Number, default: 0 },
    format: { type: String, default: '' },
    downloaded: { type: Boolean, default: false },
  },
  
  screenshots: {
    overview: { type: String, default: '' },
    full: { type: String, default: '' },
    syllabus: { type: String, default: '' },
    cover: { type: String, default: '' },
  },
  
  crawledAt: { type: Date },
  lastCrawledAt: { type: Date },
  crawlStatus: { type: String, default: 'completed' },
  retryCount: { type: Number, default: 0 },
  
  rawData: { type: Schema.Types.Mixed, default: {} },
  
  searchKeywords: [{ type: String }],
  isActive: { type: Boolean, default: true },
}, {
  timestamps: true,  // 这会自动创建 createdAt 和 updatedAt
});

// 创建索引以优化查询
CourseSchema.index({ title: 'text', description: 'text', 'searchKeywords': 'text' });
CourseSchema.index({ platform: 1, category: 1, 'metadata.level': 1 });
CourseSchema.index({ 'metadata.institution': 1 });
CourseSchema.index({ 'metadata.instructor': 1 });
CourseSchema.index({ crawledAt: -1 });

// 添加虚拟字段
CourseSchema.virtual('isNewCourse').get(function(this: ICourse) {
  return this.createdAt && (Date.now() - this.createdAt.getTime()) < 7 * 24 * 60 * 60 * 1000; // 一周内
});

// 方法1：使用类型断言解决 delete 操作符问题
// 在转换JSON时包含虚拟字段
CourseSchema.set('toJSON', { 
  virtuals: true,
  transform: (doc, ret) => {
    // 移除一些不需要的字段
    // 使用类型断言让 TypeScript 知道 __v 是可选的
    delete (ret as any).__v;
    return ret;
  }
});

CourseSchema.set('toObject', { 
  virtuals: true,
  transform: (doc, ret) => {
    // 移除一些不需要的字段
    // 使用类型断言让 TypeScript 知道 __v 是可选的
    delete (ret as any).__v;
    return ret;
  }
});

// 或者方法2：使用解构赋值，避免 delete 操作符
// CourseSchema.set('toJSON', { 
//   virtuals: true,
//   transform: (doc, ret) => {
//     // 使用解构赋值排除 __v 字段
//     const { __v, ...rest } = ret;
//     return rest;
//   }
// });

// CourseSchema.set('toObject', { 
//   virtuals: true,
//   transform: (doc, ret) => {
//     // 使用解构赋值排除 __v 字段
//     const { __v, ...rest } = ret;
//     return rest;
//   }
// });

export default mongoose.model<ICourse>('Course', CourseSchema);