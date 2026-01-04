import React, { useEffect, useState } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate, Outlet, useNavigate } from 'react-router-dom';
import { ConfigProvider, Spin, Layout, Menu } from 'antd';
import zhCN from 'antd/locale/zh_CN';
import 'antd/dist/reset.css';
import './App.css';

// 页面组件
import Login from './pages/Login';
import Register from './pages/Register';
import CourseList from './pages/CourseList';
import CourseDetail from './pages/CourseDetail';
import CourseForm from './pages/CourseForm';
import UserManagement from './pages/UserManagement';

const { Header, Content, Footer } = Layout;

// 路由守卫组件 - 检查是否已登录
const PrivateRoute: React.FC = () => {
  const [loading, setLoading] = useState(true);
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const navigate = useNavigate();

  useEffect(() => {
    const checkAuth = () => {
      const token = localStorage.getItem('token');
      const user = localStorage.getItem('user');
      
      console.log('PrivateRoute检查认证状态:', { 
        tokenExists: !!token, 
        userExists: !!user 
      });
      
      if (!token || !user) {
        console.log('未找到登录凭证，重定向到登录页');
        setIsAuthenticated(false);
        setLoading(false);
        return;
      }
      
      try {
        // 验证token格式
        const tokenParts = token.split('.');
        if (tokenParts.length !== 3) {
          console.log('Token格式错误，清除并重定向');
          localStorage.removeItem('token');
          localStorage.removeItem('user');
          setIsAuthenticated(false);
          setLoading(false);
          return;
        }
        
        // 解析token载荷
        try {
          const payload = JSON.parse(atob(tokenParts[1]));
          const expirationTime = payload.exp * 1000;
          const currentTime = Date.now();
          
          console.log('Token验证:', {
            userId: payload.userId,
            username: payload.username,
            role: payload.role,
            expiration: new Date(expirationTime).toLocaleString(),
            currentTime: new Date(currentTime).toLocaleString(),
            isValid: currentTime < expirationTime
          });
          
          if (currentTime > expirationTime) {
            console.log('Token已过期');
            localStorage.removeItem('token');
            localStorage.removeItem('user');
            setIsAuthenticated(false);
          } else {
            console.log('Token有效，用户已认证');
            setIsAuthenticated(true);
          }
        } catch (decodeError) {
          console.error('Token解码失败:', decodeError);
          // 即使解码失败，仍然尝试认证（后端会验证）
          setIsAuthenticated(true);
        }
      } catch (error) {
        console.error('Token验证失败:', error);
        localStorage.removeItem('token');
        localStorage.removeItem('user');
        setIsAuthenticated(false);
      } finally {
        setLoading(false);
      }
    };
    
    checkAuth();
  }, []);

  if (loading) {
    return (
      <div style={{ textAlign: 'center', padding: '100px' }}>
        <Spin size="large" />
        <p>验证登录状态...</p>
      </div>
    );
  }

  if (isAuthenticated) {
    return <Outlet />;
  } else {
    console.log('用户未认证，重定向到登录页');
    return <Navigate to="/login" replace />;
  }
};

// 管理员路由守卫组件 - 检查是否是管理员
const AdminRoute: React.FC = () => {
  const [loading, setLoading] = useState(true);
  const [isAdmin, setIsAdmin] = useState(false);
  const navigate = useNavigate();

  useEffect(() => {
    const checkAdmin = () => {
      const userStr = localStorage.getItem('user');
      
      if (!userStr) {
        console.log('未找到用户信息，重定向到登录页');
        setIsAdmin(false);
        setLoading(false);
        return;
      }

      try {
        const user = JSON.parse(userStr);
        console.log('AdminRoute检查用户角色:', user.role);
        
        if (user.role === 'admin') {
          console.log('用户是管理员，允许访问');
          setIsAdmin(true);
        } else {
          console.log('用户不是管理员，重定向到课程列表');
          setIsAdmin(false);
        }
      } catch (error) {
        console.error('解析用户信息失败:', error);
        setIsAdmin(false);
      } finally {
        setLoading(false);
      }
    };
    
    checkAdmin();
  }, []);

  if (loading) {
    return (
      <div style={{ textAlign: 'center', padding: '100px' }}>
        <Spin size="large" />
        <p>验证管理员权限...</p>
      </div>
    );
  }

  if (isAdmin) {
    return <Outlet />;
  } else {
    console.log('用户不是管理员，重定向到课程列表');
    return <Navigate to="/courses" replace />;
  }
};

// 主布局组件
const MainLayout: React.FC = () => {
  const navigate = useNavigate();
  const [user, setUser] = useState<any>(null);
  
  // 从localStorage加载用户信息
  useEffect(() => {
    const userStr = localStorage.getItem('user');
    if (userStr) {
      try {
        const userData = JSON.parse(userStr);
        setUser(userData);
      } catch (error) {
        console.error('解析用户信息失败:', error);
      }
    }
  }, []);
  
  const handleLogout = () => {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    navigate('/login');
    // 强制刷新以清除所有状态
    window.location.reload();
  };
  
  // 动态生成菜单项
  const getMenuItems = () => {
    const items: any[] = [
      {
        key: 'courses',
        label: '课程列表',
        onClick: () => navigate('/courses')
      }
    ];

    // 只有管理员显示创建课程和用户管理
    if (user?.role === 'admin') {
      items.push(
        {
          key: 'create',
          label: '创建课程',
          onClick: () => navigate('/courses/create')
        },
        {
          key: 'users',
          label: '用户管理',
          onClick: () => navigate('/admin/users')
        }
      );
    }

    // 添加退出登录
    items.push({
      key: 'logout',
      label: '退出登录',
      onClick: handleLogout,
      style: { marginLeft: 'auto', color: '#ff4d4f' }
    });

    return items;
  };
  
  return (
    <Layout style={{ minHeight: '100vh' }}>
      <Header style={{ 
        display: 'flex', 
        alignItems: 'center', 
        background: '#001529',
        padding: '0 24px'
      }}>
        <div style={{ 
          color: 'white', 
          fontSize: '18px', 
          fontWeight: 'bold', 
          marginRight: '24px' 
        }}>
          课程资源管理系统
        </div>
        
        <Menu
          theme="dark"
          mode="horizontal"
          defaultSelectedKeys={['courses']}
          items={getMenuItems()}
          style={{ 
            flex: 1, 
            borderBottom: 'none',
            display: 'flex',
            alignItems: 'center'
          }}
        />
        
        <div style={{ 
          color: 'white', 
          marginLeft: 'auto',
          display: 'flex',
          alignItems: 'center',
          gap: '8px'
        }}>
          <span>欢迎, {user?.username || '用户'}</span>
          {user?.role === 'admin' && (
            <span style={{ 
              background: '#ff4d4f', 
              padding: '2px 8px', 
              borderRadius: '4px',
              fontSize: '12px'
            }}>
              管理员
            </span>
          )}
        </div>
      </Header>
      
      <Content style={{ 
        padding: '24px', 
        background: '#f0f2f5',
        minHeight: 'calc(100vh - 134px)' // 减去header和footer的高度
      }}>
        <Outlet />
      </Content>
      
      <Footer style={{ 
        textAlign: 'center', 
        background: '#f0f2f5',
        padding: '16px 24px'
      }}>
        课程资源管理系统 ©{new Date().getFullYear()}
      </Footer>
    </Layout>
  );
};

const App: React.FC = () => {
  return (
    <ConfigProvider locale={zhCN}>
      <Router>
        <div className="App">
          <Routes>
            {/* 公开路由 */}
            <Route path="/login" element={<Login />} />
            <Route path="/register" element={<Register />} />
            
            {/* 需要认证的路由 */}
            <Route element={<PrivateRoute />}>
              <Route path="/" element={<MainLayout />}>
                {/* 重定向根路径到课程列表 */}
                <Route index element={<Navigate to="/courses" replace />} />
                <Route path="courses" element={<CourseList />} />
                <Route path="courses/create" element={<CourseForm />} />
                <Route path="courses/edit/:id" element={<CourseForm />} />
                <Route path="courses/:id" element={<CourseDetail />} />
                
                {/* 需要管理员权限的路由 */}
                <Route element={<AdminRoute />}>
                  <Route path="admin">
                    {/* 访问 /admin 时重定向到 /admin/users */}
                    <Route index element={<Navigate to="users" replace />} />
                    <Route path="users" element={<UserManagement />} />
                    {/* 未来可以在此添加更多管理员路由，例如 /admin/dashboard */}
                  </Route>
                </Route>
              </Route>
            </Route>
            
            {/* 404 页面 - 重定向到登录页 */}
            <Route path="*" element={<Navigate to="/login" replace />} />
          </Routes>
        </div>
      </Router>
    </ConfigProvider>
  );
};

export default App;