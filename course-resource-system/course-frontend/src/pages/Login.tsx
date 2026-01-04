import React, { useState } from 'react';
import { Form, Input, Button, Card, message, Typography, Alert } from 'antd';
import { UserOutlined, LockOutlined } from '@ant-design/icons';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';
import { authApi } from '../api'; // 导入统一的API

const { Title } = Typography;

const Login: React.FC = () => {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string>('');
  const [debugInfo, setDebugInfo] = useState<string>('');
  const navigate = useNavigate();
  const [form] = Form.useForm();

  // 登录提交处理
  const onFinish = async (values: { username: string; password: string }) => {
    console.log('提交登录表单:', values);
    setLoading(true);
    setError('');
    setDebugInfo('');
    
    try {
      // 使用统一的API调用（从api/index.ts导入）
      console.log('调用登录API...');
      const response = await authApi.login(values);
      
      console.log('登录响应数据:', response.data);
      
      // 🔴 关键修正：根据测试结果，数据结构是 response.data.token 和 response.data.user
      const { token, user } = response.data;
      
      if (!token) {
        throw new Error('登录响应中缺少token');
      }
      
      console.log('登录成功，token:', token.substring(0, 20) + '...');
      console.log('用户信息:', user);
      
      // 存储token和用户信息到localStorage
      localStorage.setItem('token', token);
      localStorage.setItem('user', JSON.stringify(user));
      
      message.success('登录成功');
      
      // 根据用户角色跳转到不同页面
      setTimeout(() => {
        if (user.role === 'admin') {
          // 管理员跳转到用户管理页面
          console.log('管理员登录，跳转到 /admin');
          navigate('/admin');
        } else {
          // 普通用户跳转到课程列表
          console.log('普通用户登录，跳转到 /courses');
          navigate('/courses');
        }
      }, 500);
      
    } catch (error: any) {
      console.error('登录失败详情:', error);
      
      let errorMessage = '登录失败';
      
      if (error.response) {
        // 服务器返回了错误状态码
        console.log('错误状态码:', error.response.status);
        console.log('错误数据:', error.response.data);
        
        if (error.response.status === 401) {
          errorMessage = '用户名或密码错误';
        } else if (error.response.status === 400) {
          errorMessage = error.response.data?.message || '请求参数错误';
        } else if (error.response.status === 500) {
          errorMessage = '服务器内部错误，请稍后重试';
        } else {
          errorMessage = error.response.data?.message || `请求失败: ${error.response.status}`;
        }
      } else if (error.request) {
        // 请求发送了但没有收到响应
        console.log('没有收到响应:', error.request);
        errorMessage = '无法连接到服务器，请检查：\n1. 后端服务是否启动 (localhost:5000)\n2. 网络连接是否正常';
      } else {
        // 请求配置出错
        console.log('请求配置错误:', error.message);
        errorMessage = error.message || '请求配置错误';
      }
      
      setError(errorMessage);
      message.error(errorMessage.split('\n')[0]); // 只显示第一行错误信息
    } finally {
      setLoading(false);
    }
  };

  // 表单验证失败处理
  const onFinishFailed = (errorInfo: any) => {
    console.log('表单验证失败:', errorInfo);
    setError('请检查表单输入是否正确');
  };

  // 测试管理员登录功能
  const handleTestAdminLogin = () => {
    console.log('使用管理员测试账号登录');
    form.setFieldsValue({ username: 'admin', password: 'admin123' });
    onFinish({ username: 'admin', password: 'admin123' });
  };

  // 测试普通用户登录功能
  const handleTestUserLogin = () => {
    console.log('使用普通用户测试账号登录');
    form.setFieldsValue({ username: 'testuser', password: 'test123' });
    onFinish({ username: 'testuser', password: 'test123' });
  };

  // 快速注册测试用户
  const handleQuickRegister = async () => {
    try {
      setLoading(true);
      console.log('创建测试用户...');
      
      const response = await authApi.register({
        username: 'testuser',
        email: 'test@example.com',
        password: 'test123'
      });
      
      if (response.data.success) {
        const token = response.data.token;
        const user = response.data.user;
        
        // 自动登录新创建的用户
        localStorage.setItem('token', token);
        localStorage.setItem('user', JSON.stringify(user));
        
        message.success(`测试用户创建成功！用户名: testuser, 密码: test123`);
        
        // 跳转到课程列表
        setTimeout(() => {
          navigate('/courses');
        }, 500);
      }
    } catch (error: any) {
      console.error('注册测试用户失败:', error);
      
      if (error.response?.data?.message?.includes('已存在') || 
          error.response?.data?.message?.includes('exists')) {
        message.info('测试用户已存在，可直接使用 testuser / test123 登录');
      } else {
        message.error('注册测试用户失败: ' + (error.response?.data?.message || error.message));
      }
    } finally {
      setLoading(false);
    }
  };

  // 调试函数：检查API状态
  const handleDebugAPI = async () => {
    try {
      console.log('测试API连接...');
      setDebugInfo('正在测试API连接...');
      
      // 1. 测试后端连接
      const apiTest = await axios.get('http://localhost:5000/api/courses', {
        timeout: 3000
      }).catch(err => ({ data: { error: err.message } }));
      
      // 2. 检查本地存储
      const token = localStorage.getItem('token');
      const user = localStorage.getItem('user');
      
      setDebugInfo(`
API状态:
1. 后端连接: ${apiTest.data.error ? '失败 - ' + apiTest.data.error : '成功'}
2. 本地Token: ${token ? '存在 (' + token.substring(0, 20) + '...)' : '不存在'}
3. 本地用户: ${user ? '存在 (' + JSON.parse(user).username + ')' : '不存在'}
4. 当前时间: ${new Date().toLocaleString()}
      `);
      
    } catch (error: any) {
      console.error('调试失败:', error);
      setDebugInfo(`调试失败: ${error.message}`);
    }
  };

  // 清空本地存储并重新登录
  const handleClearAndLogin = () => {
    localStorage.clear();
    message.info('已清除本地存储，请重新登录');
    window.location.reload();
  };

  return (
    <div style={{
      display: 'flex',
      justifyContent: 'center',
      alignItems: 'center',
      minHeight: '100vh',
      backgroundColor: '#f0f2f5',
      padding: '20px'
    }}>
      <Card style={{ 
        width: '100%', 
        maxWidth: 450, 
        boxShadow: '0 4px 12px rgba(0,0,0,0.15)' 
      }}>
        <div style={{ textAlign: 'center', marginBottom: 24 }}>
          <Title level={3} style={{ marginBottom: 8 }}>课程资源管理系统</Title>
          <p style={{ color: '#666', marginBottom: 0 }}>请输入用户名和密码登录</p>
        </div>
        
        {error && (
          <Alert
            message="登录错误"
            description={
              <div style={{ whiteSpace: 'pre-line' }}>
                {error}
              </div>
            }
            type="error"
            showIcon
            style={{ marginBottom: 24 }}
            closable
            onClose={() => setError('')}
          />
        )}
        
        <Form
          form={form}
          name="login"
          initialValues={{ remember: true }}
          onFinish={onFinish}
          onFinishFailed={onFinishFailed}
          autoComplete="off"
          size="large"
        >
          <Form.Item
            name="username"
            rules={[
              { required: true, message: '请输入用户名' },
              { min: 3, message: '用户名至少3个字符' }
            ]}
          >
            <Input 
              prefix={<UserOutlined />} 
              placeholder="用户名" 
              autoComplete="username"
              disabled={loading}
            />
          </Form.Item>

          <Form.Item
            name="password"
            rules={[
              { required: true, message: '请输入密码' },
              { min: 6, message: '密码至少6个字符' }
            ]}
          >
            <Input.Password
              prefix={<LockOutlined />}
              placeholder="密码"
              autoComplete="current-password"
              disabled={loading}
            />
          </Form.Item>

          <Form.Item>
            <Button 
              type="primary" 
              htmlType="submit" 
              loading={loading}
              block
              size="large"
            >
              {loading ? '登录中...' : '登录'}
            </Button>
          </Form.Item>
          
          <div style={{ textAlign: 'center', marginTop: 16 }}>
            <p style={{ marginBottom: 8, color: '#666' }}>没有账号？</p>
            <Button 
              type="link" 
              onClick={() => navigate('/register')}
              style={{ padding: 0 }}
              disabled={loading}
            >
              立即注册
            </Button>
          </div>
          
          {/* 测试区域 */}
          <div style={{ 
            textAlign: 'center', 
            marginTop: 24, 
            paddingTop: 16, 
            borderTop: '1px solid #f0f0f0' 
          }}>
            <p style={{ marginBottom: 12, color: '#666', fontWeight: 'bold' }}>测试功能</p>
            
            <div style={{ display: 'flex', gap: '8px', flexDirection: 'column' }}>
              <Button 
                type="dashed" 
                onClick={handleTestAdminLogin}
                loading={loading}
                block
                style={{ marginBottom: 8 }}
              >
                管理员登录 (admin / admin123)
              </Button>
              
              <Button 
                type="dashed" 
                onClick={handleTestUserLogin}
                loading={loading}
                block
                style={{ marginBottom: 8 }}
              >
                普通用户登录 (testuser / test123)
              </Button>
              
              <Button 
                type="dashed" 
                onClick={handleQuickRegister}
                loading={loading}
                block
                style={{ marginBottom: 8 }}
              >
                创建测试用户 (testuser / test123)
              </Button>
              
              <Button 
                type="dashed" 
                onClick={handleDebugAPI}
                loading={loading}
                block
                style={{ marginBottom: 8 }}
              >
                调试API连接
              </Button>
              
              <Button 
                type="dashed" 
                danger
                onClick={handleClearAndLogin}
                loading={loading}
                block
              >
                清除本地存储并刷新
              </Button>
            </div>
          </div>
          
          {/* 调试信息显示 */}
          {debugInfo && (
            <Alert
              message="调试信息"
              description={
                <pre style={{ 
                  fontSize: '12px', 
                  whiteSpace: 'pre-wrap',
                  maxHeight: '200px',
                  overflow: 'auto',
                  margin: 0 
                }}>
                  {debugInfo}
                </pre>
              }
              type="info"
              style={{ marginTop: 16 }}
              closable
              onClose={() => setDebugInfo('')}
            />
          )}
          
          {/* 帮助信息 */}
          <div style={{ marginTop: 24, textAlign: 'center' }}>
            <p style={{ fontSize: '12px', color: '#999' }}>
              如果遇到问题，请检查：
              <br />
              1. 后端服务是否运行在 http://localhost:5000
              <br />
              2. 数据库是否已启动并创建了admin用户
              <br />
              3. 查看浏览器控制台Network标签中的请求详情
              <br />
              4. 确保testadmin用户的角色已设置为admin
            </p>
          </div>
        </Form>
      </Card>
    </div>
  );
};

export default Login;