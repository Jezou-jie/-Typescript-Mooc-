// course-frontend/src/components/AdminRoute.tsx
import React from 'react';
import { Navigate } from 'react-router-dom';

interface AdminRouteProps {
  children: React.ReactNode;
  user: any;
}

const AdminRoute: React.FC<AdminRouteProps> = ({ children, user }) => {
  // 检查用户是否登录且为管理员
  if (!user) {
    return <Navigate to="/login" replace />;
  }

  if (user.role !== 'admin') {
    return <Navigate to="/courses" replace />;
  }

  return <>{children}</>;
};

export default AdminRoute;