import React, { useState, useEffect, useRef } from 'react';
import { 
  Form, 
  Input, 
  Button, 
  List, 
  Avatar, 
  Rate, 
  message, 
  Modal,
  Space,
  Typography,
  Alert,
  Tag,
  Dropdown,
  Menu,
  Popconfirm,
  Spin,
  Tooltip,
  Card
} from 'antd';
import { 
  SendOutlined, 
  UserOutlined, 
  LikeOutlined,
  EditOutlined,
  DeleteOutlined,
  ExclamationCircleOutlined,
  MoreOutlined,
  WarningOutlined,
  StarOutlined,
  ReloadOutlined,
  ClockCircleOutlined,
  InfoCircleOutlined,
  SyncOutlined,
  CommentOutlined,
  FrownOutlined
} from '@ant-design/icons';
import { commentApi } from '../api';

const { TextArea } = Input;
const { Text, Title } = Typography;

interface User {
  _id: string;
  username: string;
  avatar?: string;
  role?: string;
}

interface Comment {
  _id: string;
  content: string;
  user?: User;
  courseId: string;
  rating?: number;
  createdAt: string;
  updatedAt: string;
  deletedAt?: string;
  flags?: number;
  reportCount?: number;
}

interface CommentSectionProps {
  courseId: string;
  user: any;
  onCommentAdded?: () => void;
  onCommentUpdated?: () => void;
}

const CommentSection: React.FC<CommentSectionProps> = ({ 
  courseId, 
  user, 
  onCommentAdded,
  onCommentUpdated
}) => {
  const [comments, setComments] = useState<Comment[]>([]);
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [form] = Form.useForm();
  const [editingComment, setEditingComment] = useState<Comment | null>(null);
  const [rating, setRating] = useState<number>(0);
  const [error, setError] = useState<string>('');
  const [lastRefresh, setLastRefresh] = useState<string>('');
  const [refreshCount, setRefreshCount] = useState(0);
  const [cacheStatus, setCacheStatus] = useState<string>('');
  const [networkError, setNetworkError] = useState<boolean>(false);
  
  // 使用ref存储最新的评论数据
  const commentsRef = useRef<Comment[]>([]);
  const lastRequestTimeRef = useRef<number>(0);
  const requestControllerRef = useRef<AbortController | null>(null);

  // 获取API基础URL
  const getApiBaseUrl = (): string => {
    // 优先使用环境变量
    const envUrl = process.env.REACT_APP_API_URL;
    if (envUrl) return envUrl;
    
    // 开发环境使用当前页面的主机和端口
    if (process.env.NODE_ENV === 'development') {
      const port = window.location.port || '5001';
      return `${window.location.protocol}//${window.location.hostname}:${port}`;
    }
    
    // 生产环境使用相对路径
    return '';
  };

  // 处理响应数据的函数
  const handleResponseData = (result: any, fromCache: boolean = false): void => {
    console.log('处理响应数据:', result);
    
    if (result && result.success) {
      let commentsData = result.data;
      
      // 如果data是对象且有data属性（嵌套结构）
      if (result.data && result.data.data) {
        commentsData = result.data.data;
      }
      
      // 确保是数组
      if (Array.isArray(commentsData)) {
        console.log(`✅ 获取到 ${commentsData.length} 条评论 ${fromCache ? '(缓存)' : ''}`);
        
        // 确保每条评论都有用户信息
        const processedComments = commentsData.map((comment: any) => ({
          ...comment,
          _id: comment._id || comment.id,
          user: comment.user || {
            _id: 'unknown',
            username: '匿名用户',
            avatar: undefined,
            role: 'user'
          }
        }));
        
        setComments(processedComments);
        commentsRef.current = processedComments;
        setError('');
        setNetworkError(false);
        
        // 如果是从缓存获取，显示提示
        if (fromCache) {
          setCacheStatus('使用缓存数据');
          setTimeout(() => setCacheStatus(''), 2000);
        } else {
          setCacheStatus('');
        }
      } else {
        console.error('评论数据不是数组格式:', commentsData);
        setError('评论数据格式错误');
        setComments([]);
      }
    } else {
      const errorMsg = result?.message || '获取评论失败';
      setError(errorMsg);
      setComments([]);
    }
  };

  // 主要的获取评论函数
  const fetchComments = async (forceRefresh: boolean = false): Promise<void> => {
    if (!courseId) {
      setError('课程ID不能为空');
      return;
    }
    
    console.log(`🔄 ${forceRefresh ? '强制' : ''}获取评论，课程ID:`, courseId);
    setLoading(true);
    setError('');
    setNetworkError(false);
    
    const now = Date.now();
    
    // 防止频繁请求（1秒内）
    if (!forceRefresh && now - lastRequestTimeRef.current < 1000) {
      console.log('⏱️ 请求过于频繁，跳过');
      setLoading(false);
      return;
    }
    
    // 取消之前的请求
    if (requestControllerRef.current) {
      requestControllerRef.current.abort();
    }
    
    // 创建新的AbortController
    const controller = new AbortController();
    requestControllerRef.current = controller;
    
    lastRequestTimeRef.current = now;
    
    try {
      // 生成随机参数防止缓存
      const timestamp = new Date().getTime();
      const random = Math.random().toString(36).substring(7);
      
      // 构建API URL
      const baseUrl = getApiBaseUrl();
      const apiUrl = `${baseUrl}/api/comments/course/${courseId}`;
      
      // 构建完整的URL，添加防缓存参数
      const url = new URL(apiUrl);
      url.searchParams.append('_t', timestamp.toString());
      url.searchParams.append('_r', random);
      url.searchParams.append('_v', refreshCount.toString());
      
      if (forceRefresh) {
        url.searchParams.append('_force', 'true');
      }
      
      console.log('请求URL:', url.toString());
      
      // 获取token
      const token = localStorage.getItem('token') || '';
      
      const response = await fetch(url.toString(), {
        method: 'GET',
        headers: {
          'Authorization': token ? `Bearer ${token}` : '',
          'Cache-Control': 'no-cache, no-store, must-revalidate',
          'Pragma': 'no-cache',
          'Expires': '0',
          'X-No-Cache': 'true',
          'Accept': 'application/json',
          'Content-Type': 'application/json'
        },
        cache: 'no-store',
        signal: controller.signal,
        credentials: 'include'
      });
      
      console.log('响应状态:', response.status, response.statusText);
      
      // 检查响应
      if (!response.ok) {
        if (response.status === 401) {
          throw new Error('未授权，请重新登录');
        } else if (response.status === 404) {
          throw new Error('课程不存在或评论功能未开启');
        } else if (response.status >= 500) {
          throw new Error('服务器错误，请稍后重试');
        } else {
          throw new Error(`HTTP错误: ${response.status}`);
        }
      }
      
      const result = await response.json();
      console.log('响应数据:', result);
      
      handleResponseData(result);
      
      // 更新刷新计数
      setRefreshCount(prev => prev + 1);
      
    } catch (error: any) {
      // 如果是取消请求，不处理错误
      if (error.name === 'AbortError') {
        console.log('请求已取消');
        return;
      }
      
      console.error('❌ 获取评论失败:', error);
      
      let errorMessage = '获取评论失败: ';
      
      if (error.name === 'TypeError' && error.message.includes('Failed to fetch')) {
        setNetworkError(true);
        errorMessage += '网络连接失败，请检查网络连接和后端服务';
        message.warning({
          content: '网络连接失败，尝试备用方法...',
          duration: 2,
          key: 'network-warning'
        });
      } else {
        errorMessage += error.message;
      }
      
      setError(errorMessage);
      
      // 尝试备用方法
      console.log('尝试备用方法...');
      await fetchCommentsOriginal();
      
    } finally {
      setLoading(false);
      // 更新时间
      const now = new Date();
      setLastRefresh(now.toLocaleTimeString());
      requestControllerRef.current = null;
    }
  };

  // 备用的获取评论函数
  const fetchCommentsOriginal = async (): Promise<void> => {
    if (!courseId) {
      setError('课程ID不能为空');
      return;
    }
    
    console.log('🔄 开始获取评论（备用方法），课程ID:', courseId);
    setLoading(true);
    setError('');
    setNetworkError(false);
    
    try {
      const response = await commentApi.getByCourse(courseId);
      console.log('📥 获取评论响应:', response);
      
      // 检查响应结构
      if (response && response.success) {
        let commentsData = response.data;
        
        // 如果response.data是对象且有data属性（嵌套结构）
        if (response.data && response.data.data) {
          commentsData = response.data.data;
        }
        
        // 确保是数组
        if (Array.isArray(commentsData)) {
          console.log(`✅ 获取到 ${commentsData.length} 条评论`);
          
          // 确保每条评论都有用户信息
          const safeComments = commentsData.map((comment: Comment) => ({
            ...comment,
            user: comment.user || {
              _id: 'unknown',
              username: '匿名用户',
              avatar: undefined,
              role: 'user'
            }
          }));
          
          setComments(safeComments);
          commentsRef.current = safeComments;
          
          // 更新时间
          const now = new Date();
          setLastRefresh(now.toLocaleTimeString());
          
          // 清空错误
          setError('');
        } else {
          console.warn('⚠️ 评论数据不是数组格式:', commentsData);
          setComments([]);
          setError('评论数据格式错误');
        }
      } else {
        setComments([]);
        setError(response?.message || '获取评论失败');
      }
    } catch (error: any) {
      console.error('❌ 获取评论失败:', error);
      setNetworkError(true);
      setError('获取评论失败: ' + (error.message || '未知错误'));
      setComments([]);
    } finally {
      setLoading(false);
    }
  };

  // 提交评论
  const handleSubmit = async (values: any): Promise<void> => {
    if (!user) {
      message.warning('请先登录后再发表评论');
      return;
    }

    if (!values.content || values.content.trim().length < 5) {
      message.warning('评论至少需要5个字符');
      return;
    }

    console.log('📤 提交评论开始');
    console.log('用户:', user);
    console.log('表单值:', values);

    setSubmitting(true);
    setError('');
    try {
      const commentData = {
        courseId,
        content: values.content.trim(),
        rating: rating || undefined
      };

      console.log('提交数据:', commentData);
      
      let response;
      if (editingComment) {
        // 编辑评论
        response = await commentApi.update(editingComment._id, commentData);
        console.log('编辑评论响应:', response);
      } else {
        // 新建评论
        response = await commentApi.create(commentData);
        console.log('创建评论响应:', response);
      }
      
      // 检查响应
      if (response && response.success) {
        // 清空表单
        form.resetFields();
        setRating(0);
        setEditingComment(null);
        
        // 显示成功消息
        message.success({
          content: editingComment ? '评论更新成功' : '评论发表成功',
          duration: 2,
          key: 'comment-success'
        });
        
        // 立即添加到列表前端
        if (!editingComment && response.data) {
          const newComment = {
            ...response.data,
            _id: response.data._id || response.data.id,
            user: response.data.user || {
              _id: user._id,
              username: user.username,
              avatar: user.avatar,
              role: user.role
            }
          };
          setComments(prev => [newComment, ...prev]);
          commentsRef.current = [newComment, ...commentsRef.current];
          setError('');
          
          // 更新时间
          const now = new Date();
          setLastRefresh(now.toLocaleTimeString());
        } else {
          // 对于编辑操作，重新获取所有评论
          console.log('重新获取评论列表...');
          await fetchComments(true);
        }
        
        // 调用回调
        if (editingComment && onCommentUpdated) {
          onCommentUpdated();
        } else if (!editingComment && onCommentAdded) {
          onCommentAdded();
        }
      } else {
        const errorMsg = response?.message || '提交失败';
        setError(errorMsg);
        message.error(errorMsg);
      }
    } catch (error: any) {
      console.error('❌ 提交评论失败:', error);
      
      if (error.response) {
        console.error('响应数据:', error.response.data);
        const errorMsg = error.response.data?.message || 
                        error.response.data?.error || 
                        error.message || 
                        '提交评论失败';
        setError(errorMsg);
        message.error(errorMsg);
      } else if (error.request) {
        setError('网络请求失败');
        message.error('网络请求失败，请检查网络连接');
      } else {
        setError(error.message);
        message.error(error.message);
      }
    } finally {
      setSubmitting(false);
    }
  };

  // 删除评论
  const handleDelete = async (comment: Comment): Promise<void> => {
    try {
      console.log('删除评论:', comment._id);
      await commentApi.delete(comment._id);
      message.success('评论删除成功');
      
      // 重新获取评论（强制刷新）
      await fetchComments(true);
      
      if (onCommentUpdated) {
        onCommentUpdated();
      }
    } catch (error: any) {
      console.error('删除失败:', error);
      message.error(error.response?.data?.message || '删除失败');
    }
  };

  // 举报评论
  const handleReport = (comment: Comment): void => {
    Modal.confirm({
      title: '举报评论',
      content: '确定要举报这条评论吗？',
      okText: '举报',
      cancelText: '取消',
      okButtonProps: { danger: true },
      onOk: async () => {
        try {
          // 这里可以添加举报API调用
          message.success('举报已提交，我们会尽快处理');
        } catch (error) {
          message.error('举报失败');
        }
      },
    });
  };

  // 开始编辑评论
  const handleEdit = (comment: Comment): void => {
    setEditingComment(comment);
    form.setFieldsValue({ content: comment.content });
    setRating(comment.rating || 0);
  };

  // 取消编辑
  const handleCancelEdit = (): void => {
    setEditingComment(null);
    form.resetFields();
    setRating(0);
  };

  // 检查用户是否是评论的作者
  const isCommentAuthor = (comment: Comment): boolean => {
    if (!user || !user._id) return false;
    if (!comment.user || !comment.user._id) return false;
    return comment.user._id === user._id;
  };

  // 检查是否是管理员
  const isAdmin = (): boolean => {
    return user && user.role === 'admin';
  };

  // 获取安全的用户信息
  const getSafeUserInfo = (comment: Comment): User => {
    return {
      _id: comment.user?._id || 'unknown',
      username: comment.user?.username || '匿名用户',
      avatar: comment.user?.avatar,
      role: comment.user?.role || 'user'
    };
  };

  // 获取评论操作菜单
  const getCommentMenu = (comment: Comment): React.ReactElement => {
    const isAuthor = isCommentAuthor(comment);
    const admin = isAdmin();
    const canEdit = admin || isAuthor;
    const canDelete = admin || isAuthor;

    return (
      <Menu>
        {canEdit && (
          <Menu.Item 
            key="edit" 
            icon={<EditOutlined />}
            onClick={() => handleEdit(comment)}
          >
            编辑评论
          </Menu.Item>
        )}
        
        {canDelete && (
          <Menu.Item 
            key="delete" 
            icon={<DeleteOutlined />}
            danger
          >
            <Popconfirm
              title="确认删除评论"
              description="确定要删除这条评论吗？删除后不可恢复。"
              onConfirm={() => handleDelete(comment)}
              okText="删除"
              cancelText="取消"
              okButtonProps={{ danger: true }}
            >
              删除评论
            </Popconfirm>
          </Menu.Item>
        )}
        
        {!admin && !isAuthor && user && (
          <Menu.Item 
            key="report" 
            icon={<WarningOutlined />}
            onClick={() => handleReport(comment)}
          >
            举报评论
          </Menu.Item>
        )}
      </Menu>
    );
  };

  // 清除所有缓存并强制刷新
  const clearCacheAndRefresh = (): void => {
    // 取消当前请求
    if (requestControllerRef.current) {
      requestControllerRef.current.abort();
    }
    
    // 重置状态
    setComments([]);
    commentsRef.current = [];
    setRefreshCount(0);
    setError('');
    setCacheStatus('');
    
    // 强制重新获取
    fetchComments(true);
    
    message.info('正在强制刷新评论...');
  };

  // 测试网络连接
  const testConnection = async (): Promise<boolean> => {
    try {
      const baseUrl = getApiBaseUrl();
      const testUrl = `${baseUrl}/api/comments/health`;
      
      const response = await fetch(testUrl, {
        method: 'GET',
        headers: {
          'Cache-Control': 'no-cache'
        }
      });
      
      if (response.ok) {
        const data = await response.json();
        message.success(`连接成功: ${data.message || '后端服务正常'}`);
        return true;
      } else {
        message.error(`连接失败: HTTP ${response.status}`);
        return false;
      }
    } catch (error) {
      message.error('无法连接到后端服务');
      return false;
    }
  };

  // 初始化
  useEffect(() => {
    fetchComments();
    
    // 清理函数
    return () => {
      if (requestControllerRef.current) {
        requestControllerRef.current.abort();
      }
    };
  }, [courseId]);

  // 如果没有评论数据且有网络错误，显示修复建议
  const showNetworkErrorHelp = networkError && comments.length === 0;

  return (
    <div style={{ padding: '20px 0' }}>
      <Card 
        title={
          <Space>
            <CommentOutlined />
            <Text strong>课程评论</Text>
          </Space>
        }
        extra={
          <Space>
            {lastRefresh && (
              <Text type="secondary" style={{ fontSize: 12 }}>
                <ClockCircleOutlined /> 最后更新: {lastRefresh}
              </Text>
            )}
            <Tooltip title="强制刷新，忽略缓存">
              <Button 
                size="small" 
                onClick={() => fetchComments(true)}
                loading={loading}
                icon={<SyncOutlined />}
              >
                刷新
              </Button>
            </Tooltip>
            <Tooltip title="清除缓存并重新加载">
              <Button 
                size="small" 
                onClick={clearCacheAndRefresh}
                loading={loading}
                icon={<ReloadOutlined />}
              >
                清除缓存
              </Button>
            </Tooltip>
          </Space>
        }
        style={{ marginBottom: 24 }}
      >
        {/* 错误提示 */}
        {error && (
          <Alert
            message="错误"
            description={
              <div>
                <Text>{error}</Text>
                {showNetworkErrorHelp && (
                  <div style={{ marginTop: 8 }}>
                    <Button 
                      size="small" 
                      type="primary" 
                      onClick={async () => {
                        const success = await testConnection();
                        if (success) {
                          await fetchComments(true);
                        }
                      }}
                    >
                      测试连接
                    </Button>
                    <Text type="secondary" style={{ marginLeft: 8, fontSize: 12 }}>
                      请确保后端服务正在运行
                    </Text>
                  </div>
                )}
              </div>
            }
            type="error"
            showIcon
            style={{ marginBottom: 16 }}
            closable
            onClose={() => setError('')}
          />
        )}

        {/* 缓存状态提示 */}
        {cacheStatus && (
          <Alert
            message="提示"
            description={cacheStatus}
            type="info"
            showIcon
            icon={<InfoCircleOutlined />}
            style={{ marginBottom: 16 }}
            closable
            onClose={() => setCacheStatus('')}
          />
        )}

        {/* 评论表单 */}
        {user ? (
          <div style={{ 
            marginBottom: 24, 
            padding: 20, 
            backgroundColor: '#fafafa', 
            borderRadius: 8,
            border: '1px solid #f0f0f0'
          }}>
            <div style={{ marginBottom: 16 }}>
              <Text strong style={{ fontSize: 16 }}>
                {editingComment ? '编辑评论' : '发表评论'}
              </Text>
              {editingComment && (
                <Tag color="orange" style={{ marginLeft: 8 }}>
                  编辑模式
                </Tag>
              )}
              {isAdmin() && (
                <Tag color="red" style={{ marginLeft: 8, fontSize: '12px' }}>
                  管理员
                </Tag>
              )}
            </div>
            
            <Form form={form} onFinish={handleSubmit}>
              <Form.Item
                name="content"
                rules={[
                  { required: true, message: '请输入评论内容' },
                  { min: 5, message: '评论至少5个字符' },
                  { max: 1000, message: '评论最多1000个字符' }
                ]}
              >
                <TextArea
                  rows={4}
                  placeholder="写下你的评论..."
                  maxLength={1000}
                  showCount
                  style={{ fontSize: '14px' }}
                />
              </Form.Item>
              
              <div style={{ marginBottom: 16 }}>
                <Text type="secondary">评分：</Text>
                <Rate 
                  value={rating} 
                  onChange={setRating}
                  allowHalf
                  style={{ marginLeft: 8 }}
                />
                <Text type="secondary" style={{ marginLeft: 8 }}>
                  {rating ? `${rating} 星` : '未评分'}
                </Text>
              </div>
              
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <div>
                  {editingComment && (
                    <Button 
                      onClick={handleCancelEdit}
                      style={{ marginRight: 8 }}
                    >
                      取消编辑
                    </Button>
                  )}
                </div>
                <Button 
                  type="primary" 
                  htmlType="submit"
                  loading={submitting}
                  icon={<SendOutlined />}
                  size="middle"
                >
                  {editingComment ? '更新评论' : '发表评论'}
                </Button>
              </div>
            </Form>
          </div>
        ) : (
          <Alert
            message="提示"
            description="请先登录后发表评论"
            type="info"
            showIcon
            icon={<ExclamationCircleOutlined />}
            style={{ marginBottom: 24 }}
          />
        )}

        {/* 评论列表头部 */}
        <div style={{ 
          display: 'flex', 
          justifyContent: 'space-between', 
          alignItems: 'center', 
          marginBottom: 16,
          paddingBottom: 8,
          borderBottom: '2px solid #f0f0f0'
        }}>
          <div>
            <Text strong style={{ fontSize: 18 }}>
              评论 ({comments.length})
            </Text>
          </div>
          
          <div>
            <Space>
              {isAdmin() && (
                <Tag color="red" style={{ fontSize: '12px' }}>
                  管理员模式
                </Tag>
              )}
            </Space>
          </div>
        </div>

        {/* 评论列表 */}
        {loading ? (
          <div style={{ textAlign: 'center', padding: '40px' }}>
            <Spin size="large" />
            <div style={{ marginTop: 16, color: '#999' }}>加载评论中...</div>
          </div>
        ) : comments.length === 0 ? (
          <div style={{ 
            textAlign: 'center', 
            padding: '60px 20px', 
            color: '#999',
            backgroundColor: '#fafafa',
            borderRadius: 8
          }}>
            {networkError ? (
              <>
                <FrownOutlined style={{ fontSize: 48, marginBottom: 16 }} />
                <div style={{ fontSize: 16, marginBottom: 8 }}>无法加载评论</div>
                <div style={{ marginBottom: 16, fontSize: 14 }}>
                  请检查网络连接和后端服务
                </div>
                <Button 
                  type="primary" 
                  onClick={() => fetchComments(true)}
                  loading={loading}
                >
                  重试
                </Button>
              </>
            ) : user ? (
              '还没有评论，快来发表第一条评论吧！'
            ) : (
              '登录后即可查看和发表评论'
            )}
          </div>
        ) : (
          <List
            dataSource={comments}
            locale={{ emptyText: '暂无评论' }}
            renderItem={(comment) => {
              const safeUser = getSafeUserInfo(comment);
              const isAuthor = isCommentAuthor(comment);
              const admin = isAdmin();
              const menu = getCommentMenu(comment);

              return (
                <List.Item
                  style={{ 
                    padding: '20px 0',
                    borderBottom: '1px solid #f0f0f0',
                    backgroundColor: isAuthor ? '#f9f9f9' : 'transparent'
                  }}
                  actions={[
                    <Button 
                      type="text" 
                      size="small"
                      icon={<LikeOutlined />}
                      key="like"
                    >
                      0
                    </Button>,
                    menu && (
                      <Dropdown 
                        overlay={menu} 
                        trigger={['click']}
                        key="more"
                      >
                        <Button 
                          type="text" 
                          size="small" 
                          icon={<MoreOutlined />}
                        />
                      </Dropdown>
                    )
                  ].filter(Boolean)}
                >
                  <List.Item.Meta
                    avatar={
                      <div style={{ position: 'relative' }}>
                        <Avatar 
                          src={safeUser.avatar}
                          icon={!safeUser.avatar && <UserOutlined />}
                          style={{
                            border: safeUser.role === 'admin' ? '2px solid #ff4d4f' : 'none',
                            backgroundColor: safeUser.role === 'admin' ? '#fff2f0' : '#f0f0f0'
                          }}
                        >
                          {safeUser.username?.charAt(0)}
                        </Avatar>
                        {safeUser.role === 'admin' && (
                          <div style={{
                            position: 'absolute',
                            top: -4,
                            right: -4,
                            width: 16,
                            height: 16,
                            backgroundColor: '#ff4d4f',
                            borderRadius: '50%',
                            border: '2px solid white',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center'
                          }}>
                            <StarOutlined style={{ fontSize: 8, color: 'white' }} />
                          </div>
                        )}
                      </div>
                    }
                    title={
                      <Space>
                        <Text strong>{safeUser.username}</Text>
                        {safeUser.role === 'admin' && (
                          <Tag color="red" style={{ fontSize: '12px' }}>管理员</Tag>
                        )}
                        {isAuthor && (
                          <Tag color="blue" style={{ fontSize: '12px' }}>我的</Tag>
                        )}
                        {comment.rating && comment.rating > 0 && (
                          <Rate 
                            disabled 
                            defaultValue={comment.rating} 
                            style={{ fontSize: 14 }} 
                          />
                        )}
                      </Space>
                    }
                    description={
                      <Space direction="vertical" style={{ width: '100%' }}>
                        <Text type="secondary" style={{ fontSize: 12 }}>
                          {new Date(comment.createdAt).toLocaleString()}
                          {comment.createdAt !== comment.updatedAt && ' (已编辑)'}
                        </Text>
                        
                        <div style={{ 
                          marginTop: 8, 
                          whiteSpace: 'pre-wrap', 
                          lineHeight: 1.6,
                          fontSize: '14px'
                        }}>
                          {comment.content}
                        </div>
                      </Space>
                    }
                  />
                </List.Item>
              );
            }}
          />
        )}
      </Card>
    </div>
  );
};

export default CommentSection;