import { Request, Response } from 'express';
import User from '../models/User';
import jwt from 'jsonwebtoken';

// 用户登录
export const login = async (req: Request, res: Response): Promise<void> => {
  try {
    const { username, password } = req.body;

    console.log('登录请求:', { username });

    if (!username || !password) {
      res.status(400).json({
        success: false,
        message: '用户名和密码不能为空'
      });
      return;
    }

    // 查找用户
    const user = await User.findOne({ 
      $or: [
        { username: username },
        { email: username }
      ]
    });

    if (!user) {
      console.log('用户不存在:', username);
      res.status(401).json({
        success: false,
        message: '用户名或密码错误'
      });
      return;
    }

    // 验证密码
    const isMatch = await user.comparePassword(password);
    if (!isMatch) {
      console.log('密码错误:', username);
      res.status(401).json({
        success: false,
        message: '用户名或密码错误'
      });
      return;
    }

    // 生成 JWT token
    const token = jwt.sign(
      {
        userId: user._id,
        username: user.username,
        role: user.role,
        email: user.email
      },
      process.env.JWT_SECRET || 'course-resource-system-secret-key-2024',
      { expiresIn: '7d' }
    );

    console.log('登录成功:', user.username, '角色:', user.role);

    // 返回用户信息（排除密码）- 修复：使用解构赋值替代 delete
    const userData = {
      _id: user._id,
      username: user.username,
      email: user.email,
      role: user.role,
      avatar: user.avatar,
      createdAt: user.createdAt,
      updatedAt: user.updatedAt
    };

    res.json({
      success: true,
      message: '登录成功',
      data: {
        token,
        user: userData
      }
    });
  } catch (error) {
    console.error('登录失败:', error);
    res.status(500).json({
      success: false,
      message: '登录失败，请稍后重试',
      error: error instanceof Error ? error.message : '未知错误'
    });
  }
};

// 用户注册
export const register = async (req: Request, res: Response): Promise<void> => {
  try {
    const { username, email, password } = req.body;

    console.log('注册请求:', { username, email });

    // 验证必填字段
    if (!username || !email || !password) {
      res.status(400).json({
        success: false,
        message: '用户名、邮箱和密码不能为空'
      });
      return;
    }

    // 检查用户名是否已存在
    const existingUsername = await User.findOne({ username });
    if (existingUsername) {
      res.status(400).json({
        success: false,
        message: '用户名已存在'
      });
      return;
    }

    // 检查邮箱是否已存在
    const existingEmail = await User.findOne({ email });
    if (existingEmail) {
      res.status(400).json({
        success: false,
        message: '邮箱已注册'
      });
      return;
    }

    // 创建新用户
    const user = new User({
      username,
      email,
      password,
      role: 'user' // 默认角色为普通用户
    });

    await user.save();

    // 生成 JWT token
    const token = jwt.sign(
      {
        userId: user._id,
        username: user.username,
        role: user.role,
        email: user.email
      },
      process.env.JWT_SECRET || 'course-resource-system-secret-key-2024',
      { expiresIn: '7d' }
    );

    // 返回用户信息（排除密码）- 修复：使用解构赋值替代 delete
    const userData = {
      _id: user._id,
      username: user.username,
      email: user.email,
      role: user.role,
      avatar: user.avatar,
      createdAt: user.createdAt,
      updatedAt: user.updatedAt
    };

    res.status(201).json({
      success: true,
      message: '注册成功',
      data: {
        token,
        user: userData
      }
    });
  } catch (error) {
    console.error('注册失败:', error);
    res.status(500).json({
      success: false,
      message: '注册失败',
      error: error instanceof Error ? error.message : '未知错误'
    });
  }
};

// 获取当前用户信息
export const getProfile = async (req: Request, res: Response): Promise<void> => {
  try {
    // 使用 AuthRequest 类型
    const authReq = req as any;
    
    if (!authReq.userId) {
      res.status(401).json({
        success: false,
        message: '请先登录'
      });
      return;
    }

    const user = await User.findById(authReq.userId).select('-password');
    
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
    console.error('获取用户信息失败:', error);
    res.status(500).json({
      success: false,
      message: '获取用户信息失败'
    });
  }
};

// 更新用户信息
export const updateProfile = async (req: Request, res: Response): Promise<void> => {
  try {
    const authReq = req as any;
    const { username, email, avatar } = req.body;

    if (!authReq.userId) {
      res.status(401).json({
        success: false,
        message: '请先登录'
      });
      return;
    }

    const updateData: any = {};
    if (username) updateData.username = username;
    if (email) updateData.email = email;
    if (avatar !== undefined) updateData.avatar = avatar;

    const user = await User.findByIdAndUpdate(
      authReq.userId,
      updateData,
      { new: true, select: '-password' }  // 使用 select 排除密码字段
    );

    res.json({
      success: true,
      message: '个人信息更新成功',
      data: user
    });
  } catch (error) {
    console.error('更新用户信息失败:', error);
    res.status(500).json({
      success: false,
      message: '更新用户信息失败'
    });
  }
};

// 修改密码
export const changePassword = async (req: Request, res: Response): Promise<void> => {
  try {
    const authReq = req as any;
    const { currentPassword, newPassword } = req.body;

    if (!authReq.userId) {
      res.status(401).json({
        success: false,
        message: '请先登录'
      });
      return;
    }

    const user = await User.findById(authReq.userId);
    if (!user) {
      res.status(404).json({
        success: false,
        message: '用户不存在'
      });
      return;
    }

    // 验证当前密码
    const isMatch = await user.comparePassword(currentPassword);
    if (!isMatch) {
      res.status(400).json({
        success: false,
        message: '当前密码错误'
      });
      return;
    }

    // 更新密码
    user.password = newPassword;
    await user.save();

    res.json({
      success: true,
      message: '密码修改成功'
    });
  } catch (error) {
    console.error('修改密码失败:', error);
    res.status(500).json({
      success: false,
      message: '修改密码失败'
    });
  }
};

export default {
  login,
  register,
  getProfile,
  updateProfile,
  changePassword
};