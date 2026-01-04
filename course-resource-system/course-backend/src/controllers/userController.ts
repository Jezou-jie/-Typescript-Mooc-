// course-backend/src/controllers/userController.ts
import { Request, Response } from 'express';
import User from '../models/User';
import { AuthRequest } from '../middlewares/auth';

// 获取所有用户（管理员专用）
export const getAllUsers = async (req: Request, res: Response): Promise<void> => {
  try {
    console.log('获取所有用户列表');
    
    const { 
      page = 1, 
      limit = 20, 
      search, 
      role 
    } = req.query;
    
    const query: any = {};
    
    // 搜索功能
    if (search) {
      query.$or = [
        { username: { $regex: search, $options: 'i' } },
        { email: { $regex: search, $options: 'i' } }
      ];
    }
    
    // 角色过滤
    if (role) {
      query.role = role;
    }
    
    // 排除当前登录用户（如果需要）
    const authReq = req as AuthRequest;
    if (req.query.excludeCurrent === 'true') {
      query._id = { $ne: authReq.userId };
    }
    
    // 执行查询，排除密码字段
    const users = await User.find(query, { password: 0 })
      .skip((Number(page) - 1) * Number(limit))
      .limit(Number(limit))
      .sort({ createdAt: -1 });
    
    const total = await User.countDocuments(query);
    
    console.log(`找到 ${users.length} 个用户，总数: ${total}`);
    
    res.json({
      success: true,
      data: users,
      pagination: {
        page: Number(page),
        limit: Number(limit),
        total,
        pages: Math.ceil(total / Number(limit))
      }
    });
  } catch (error) {
    console.error('获取用户列表失败:', error);
    res.status(500).json({
      success: false,
      message: '获取用户列表失败'
    });
  }
};

// 获取单个用户信息
export const getUserById = async (req: Request, res: Response): Promise<void> => {
  try {
    const { id } = req.params;
    
    console.log(`获取用户详情，ID: ${id}`);
    
    // 排除密码字段
    const user = await User.findById(id, { password: 0 });
    
    if (!user) {
      res.status(404).json({
        success: false,
        message: '用户不存在'
      });
      return;
    }
    
    res.json({
      success: true,
      data: user
    });
  } catch (error) {
    console.error('获取用户详情失败:', error);
    res.status(500).json({
      success: false,
      message: '获取用户详情失败'
    });
  }
};

// 更新用户信息
export const updateUser = async (req: Request, res: Response): Promise<void> => {
  try {
    const { id } = req.params;
    const authReq = req as AuthRequest;
    const updateData = req.body;
    
    console.log(`更新用户，ID: ${id}，数据:`, updateData);
    
    // 检查用户是否存在
    const user = await User.findById(id);
    if (!user) {
      res.status(404).json({
        success: false,
        message: '用户不存在'
      });
      return;
    }
    
    // 如果是普通用户，只能更新自己的信息，且不能修改角色
    if (authReq.userRole === 'user' && id !== authReq.userId) {
      res.status(403).json({
        success: false,
        message: '无权更新其他用户信息'
      });
      return;
    }
    
    // 如果是普通用户，禁止修改角色
    if (authReq.userRole === 'user' && updateData.role) {
      delete updateData.role;
    }
    
    // 如果需要更新密码，进行加密处理
    if (updateData.password) {
      // 这里会触发 UserSchema 的 pre('save') 中间件
    }
    
    // 更新用户
    const updatedUser = await User.findByIdAndUpdate(
      id,
      updateData,
      { new: true, runValidators: true, select: { password: 0 } }
    );
    
    res.json({
      success: true,
      message: '用户信息更新成功',
      data: updatedUser
    });
  } catch (error) {
    console.error('更新用户失败:', error);
    res.status(500).json({
      success: false,
      message: '更新用户失败'
    });
  }
};

// 删除用户
export const deleteUser = async (req: Request, res: Response): Promise<void> => {
  try {
    const { id } = req.params;
    const authReq = req as AuthRequest;
    
    console.log(`删除用户，ID: ${id}`);
    
    // 检查用户是否存在
    const user = await User.findById(id);
    if (!user) {
      res.status(404).json({
        success: false,
        message: '用户不存在'
      });
      return;
    }
    
    // 禁止删除自己
    if (id === authReq.userId) {
      res.status(400).json({
        success: false,
        message: '不能删除自己的账户'
      });
      return;
    }
    
    // 删除用户
    await User.findByIdAndDelete(id);
    
    res.json({
      success: true,
      message: '用户删除成功'
    });
  } catch (error) {
    console.error('删除用户失败:', error);
    res.status(500).json({
      success: false,
      message: '删除用户失败'
    });
  }
};

// 批量更新用户角色
export const batchUpdateUsers = async (req: Request, res: Response): Promise<void> => {
  try {
    const { ids, role } = req.body;
    
    console.log(`批量更新用户角色，数量: ${ids.length}, 角色: ${role}`);
    
    if (!Array.isArray(ids) || ids.length === 0) {
      res.status(400).json({
        success: false,
        message: '请提供要更新的用户ID列表'
      });
      return;
    }
    
    if (!role || !['admin', 'user'].includes(role)) {
      res.status(400).json({
        success: false,
        message: '无效的角色'
      });
      return;
    }
    
    const result = await User.updateMany(
      { _id: { $in: ids } },
      { $set: { role } }
    );
    
    res.json({
      success: true,
      message: `成功更新 ${result.modifiedCount} 个用户的角色`,
      data: result
    });
  } catch (error) {
    console.error('批量更新用户失败:', error);
    res.status(500).json({
      success: false,
      message: '批量更新用户失败'
    });
  }
};

// 获取用户统计信息
export const getUserStats = async (req: Request, res: Response): Promise<void> => {
  try {
    console.log('获取用户统计信息');
    
    // 用户总数
    const totalUsers = await User.countDocuments();
    
    // 按角色统计
    const adminCount = await User.countDocuments({ role: 'admin' });
    const userCount = await User.countDocuments({ role: 'user' });
    
    // 按注册时间统计（最近30天）
    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
    const recentUsers = await User.countDocuments({ 
      createdAt: { $gte: thirtyDaysAgo } 
    });
    
    // 用户增长趋势（最近7天）
    const dailyGrowth = [];
    for (let i = 6; i >= 0; i--) {
      const date = new Date();
      date.setDate(date.getDate() - i);
      date.setHours(0, 0, 0, 0);
      
      const nextDate = new Date(date);
      nextDate.setDate(nextDate.getDate() + 1);
      
      const count = await User.countDocuments({
        createdAt: { $gte: date, $lt: nextDate }
      });
      
      dailyGrowth.push({
        date: date.toISOString().split('T')[0],
        count
      });
    }
    
    res.json({
      success: true,
      data: {
        total: totalUsers,
        byRole: {
          admin: adminCount,
          user: userCount
        },
        recent: {
          days: 30,
          count: recentUsers
        },
        growth: dailyGrowth
      }
    });
  } catch (error) {
    console.error('获取用户统计失败:', error);
    res.status(500).json({
      success: false,
      message: '获取用户统计失败'
    });
  }
};

// 获取当前登录用户信息
export const getCurrentUser = async (req: Request, res: Response): Promise<void> => {
  try {
    const authReq = req as AuthRequest;
    
    console.log(`获取当前用户信息，ID: ${authReq.userId}`);
    
    const user = await User.findById(authReq.userId, { password: 0 });
    
    if (!user) {
      res.status(404).json({
        success: false,
        message: '用户不存在'
      });
      return;
    }
    
    res.json({
      success: true,
      data: user
    });
  } catch (error) {
    console.error('获取当前用户失败:', error);
    res.status(500).json({
      success: false,
      message: '获取当前用户失败'
    });
  }
};