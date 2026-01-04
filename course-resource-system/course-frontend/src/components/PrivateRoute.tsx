// course-frontend/src/components/PrivateRoute.tsx
import React from 'react';
import { Navigate } from 'react-router-dom';

interface PrivateRouteProps {
  children: React.ReactNode;
  user: any;
}

const PrivateRoute: React.FC<PrivateRouteProps> = ({ children, user }) => {
  // 检查用户是否登录
  if (!user) {
    return <Navigate to="/login" replace />;
  }

  return <>{children}</>;
};

export default PrivateRoute;