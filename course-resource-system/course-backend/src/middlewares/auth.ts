// course-backend/src/middlewares/auth.ts
import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';

// 扩展 Express Request 类型
export interface AuthRequest extends Request {
  user?: any;
  userId?: string;
  userRole?: string;
  username?: string;
}

// 认证中间件
export const authenticate = (req: Request, res: Response, next: NextFunction): void => {
  try {
    // 多种方式获取 token
    let token: string | undefined;
    
    // 1. 从 Authorization 头部获取
    const authHeader = req.header('Authorization');
    if (authHeader && authHeader.startsWith('Bearer ')) {
      token = authHeader.substring(7);
    }
    
    // 2. 从查询参数获取（用于调试）
    if (!token && req.query.token) {
      token = req.query.token as string;
    }
    
    // 3. 从请求体获取（用于调试）
    if (!token && req.body.token) {
      token = req.body.token;
    }
    
    if (!token) {
      console.log('认证失败：未提供 token');
      res.status(401).json({ 
        success: false, 
        message: '请先登录',
        code: 'NO_TOKEN'
      });
      return;
    }

    // 验证 token
    const secret = process.env.JWT_SECRET || 'course-resource-system-secret-key-2024';
    const decoded = jwt.verify(token, secret) as any;
    
    // 转换为 AuthRequest 类型并设置用户信息
    const authReq = req as AuthRequest;
    authReq.userId = decoded.userId;
    authReq.userRole = decoded.role;
    authReq.username = decoded.username;
    authReq.user = decoded;
    
    console.log(`用户认证成功: ${decoded.username} (${decoded.role})`);
    next();
  } catch (error) {
    console.error('认证失败:', error);
    
    if (error instanceof jwt.TokenExpiredError) {
      res.status(401).json({ 
        success: false, 
        message: '登录已过期，请重新登录',
        code: 'TOKEN_EXPIRED'
      });
    } else if (error instanceof jwt.JsonWebTokenError) {
      res.status(401).json({ 
        success: false, 
        message: '无效的登录凭证',
        code: 'INVALID_TOKEN'
      });
    } else {
      res.status(401).json({ 
        success: false, 
        message: '认证失败，请重新登录',
        code: 'AUTH_FAILED'
      });
    }
  }
};

// 管理员权限检查
export const requireAdmin = (req: Request, res: Response, next: NextFunction): void => {
  const authReq = req as AuthRequest;
  
  console.log(`检查管理员权限: 用户角色 = ${authReq.userRole}`);
  
  if (authReq.userRole !== 'admin') {
    res.status(403).json({ 
      success: false, 
      message: '需要管理员权限',
      code: 'REQUIRE_ADMIN'
    });
    return;
  }
  next();
};

// 用户权限检查（至少是普通用户）
export const requireUser = (req: Request, res: Response, next: NextFunction): void => {
  const authReq = req as AuthRequest;
  
  if (!authReq.userId) {
    res.status(401).json({ 
      success: false, 
      message: '请先登录',
      code: 'REQUIRE_LOGIN'
    });
    return;
  }
  next();
};