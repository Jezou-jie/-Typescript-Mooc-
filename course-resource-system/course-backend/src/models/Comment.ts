import mongoose, { Schema, Document } from 'mongoose';

export interface IComment extends Document {
  content: string;
  user: mongoose.Types.ObjectId;
  courseId: mongoose.Types.ObjectId;
  rating?: number;
  deletedAt?: Date;
  reportCount?: number;
  reportReasons?: string[];
  createdAt: Date;
  updatedAt: Date;
}

const CommentSchema: Schema = new Schema({
  content: { 
    type: String, 
    required: true,
    trim: true,
    minlength: [5, '评论内容至少5个字符'],
    maxlength: [1000, '评论内容最多1000个字符']
  },
  user: { 
    type: Schema.Types.ObjectId, 
    ref: 'User', 
    required: true 
  },
  courseId: { 
    type: Schema.Types.ObjectId, 
    ref: 'Course', 
    required: true 
  },
  rating: { 
    type: Number, 
    min: [0, '评分不能小于0'], 
    max: [5, '评分不能大于5'],
    default: undefined
  },
  deletedAt: { 
    type: Date, 
    default: null 
  },
  reportCount: {
    type: Number,
    default: 0
  },
  reportReasons: {
    type: [String],
    default: []
  }
}, {
  timestamps: true,
  toJSON: { virtuals: true },
  toObject: { virtuals: true }
});

// 创建索引
CommentSchema.index({ user: 1, createdAt: -1 });
CommentSchema.index({ courseId: 1, createdAt: -1 });
CommentSchema.index({ deletedAt: 1 });
CommentSchema.index({ rating: -1 });
CommentSchema.index({ reportCount: -1 });

// 虚拟字段：是否已删除
CommentSchema.virtual('isDeleted').get(function(this: IComment) {
  return !!this.deletedAt;
});

// 虚拟字段：用户信息（用于前端）
CommentSchema.virtual('userInfo', {
  ref: 'User',
  localField: 'user',
  foreignField: '_id',
  justOne: true
});

// 虚拟字段：课程信息（用于前端）
CommentSchema.virtual('courseInfo', {
  ref: 'Course',
  localField: 'courseId',
  foreignField: '_id',
  justOne: true
});

// 保存前的中间件：确保 rating 为 undefined 时不保存
CommentSchema.pre('save', function(next) {
  if (this.rating === undefined || this.rating === null) {
    this.rating = undefined;
  }
  next();
});

export default mongoose.model<IComment>('Comment', CommentSchema);