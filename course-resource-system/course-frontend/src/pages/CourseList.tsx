import React, { useState, useEffect } from 'react';
import { 
  Table, 
  Input, 
  Button, 
  Card, 
  Tag, 
  Space, 
  Modal, 
  message,
  Pagination,
  Form,
  Row,
  Col,
  Select,
  Dropdown,
  Avatar,
  Badge,
  Tooltip,
  Tabs
} from 'antd';
import { 
  SearchOutlined, 
  EditOutlined, 
  DeleteOutlined, 
  PlusOutlined,
  EyeOutlined,
  UserOutlined,
  LogoutOutlined,
  CloudDownloadOutlined,
  FilterOutlined,
  ReloadOutlined,
  CommentOutlined,
  SettingOutlined
} from '@ant-design/icons';
import { Link, useNavigate } from 'react-router-dom';
import { courseApi } from '../api';

const { Search } = Input;
const { Option } = Select;
const { TabPane } = Tabs;

interface Course {
  _id: string;
  title: string;
  description: string;
  category: string;
  platform: string;
  url: string;
  imageUrl?: string;
  metadata: {
    level: string;
    instructor: string;
    institution: string;
    enrolledCount: number;
    rating: number;
    tags?: string[];
    startDate?: string;
    endDate?: string;
  };
  coverImage?: {
    localPath: string;
    fileName: string;
    downloaded: boolean;
    size?: number;
  };
  searchKeywords: string[];
  isActive: boolean;
  crawledAt?: string;
  lastCrawledAt?: string;
  crawlStatus?: string;
  commentCount?: number;
}

// 定义请求参数类型
interface RequestParams {
  page?: number;
  limit?: number;
  title?: string;
  description?: string;
  instructor?: string;
  institution?: string;
  platform?: string;
  category?: string;
  level?: string;
  [key: string]: any; // 添加索引签名，允许字符串索引
}

const CourseList: React.FC = () => {
  const [courses, setCourses] = useState<Course[]>([]);
  const [loading, setLoading] = useState(false);
  const [searchConditions, setSearchConditions] = useState({
    title: '',
    description: '',
    instructor: '',
    institution: ''
  });
  const [platformFilter, setPlatformFilter] = useState<string>();
  const [categoryFilter, setCategoryFilter] = useState<string>();
  const [levelFilter, setLevelFilter] = useState<string>();
  const [user, setUser] = useState<any>(null);
  const [platforms, setPlatforms] = useState<string[]>([]);
  const [categories, setCategories] = useState<string[]>([]);
  const [pagination, setPagination] = useState({
    current: 1,
    pageSize: 10,
    total: 0,
  });
  const [deleteModalVisible, setDeleteModalVisible] = useState(false);
  const [selectedCourse, setSelectedCourse] = useState<Course | null>(null);
  const [activeTab, setActiveTab] = useState('all');
  const navigate = useNavigate();

  // 加载用户信息
  useEffect(() => {
    console.log('🔐 检查用户状态');
    const token = localStorage.getItem('token');
    const userStr = localStorage.getItem('user');
    
    if (!token || !userStr) {
      console.log('❌ 用户未登录，跳转到登录页');
      navigate('/login');
      return;
    }
    
    try {
      const userData = JSON.parse(userStr);
      console.log('✅ 用户已登录:', userData.username, '角色:', userData.role);
      setUser(userData);
      
      // 立即获取数据
      fetchCourses();
      fetchFilters();
    } catch (error) {
      console.error('解析用户信息失败:', error);
      localStorage.removeItem('token');
      localStorage.removeItem('user');
      navigate('/login');
    }
  }, [navigate]);

  const fetchCourses = async (params?: any) => {
    console.log('🔄 开始获取课程列表');
    console.log('请求参数:', params || '无');
    console.log('当前搜索条件:', searchConditions);
    
    setLoading(true);
    
    try {
      // 构建请求参数 - 使用明确类型的对象
      const requestParams: RequestParams = {
        page: params?.current || pagination.current,
        limit: params?.pageSize || pagination.pageSize,
        title: searchConditions.title || undefined,
        description: searchConditions.description || undefined,
        instructor: searchConditions.instructor || undefined,
        institution: searchConditions.institution || undefined,
        platform: platformFilter || undefined,
        category: categoryFilter || undefined,
        level: levelFilter || undefined,
      };
      
      // 清理空参数 - 修复TypeScript错误
      Object.keys(requestParams).forEach((key: string) => {
        if (requestParams[key] === undefined) {
          delete requestParams[key];
        }
      });
      
      console.log('📤 发送API请求，参数:', requestParams);
      
      // 调用API
      const response = await courseApi.getAll(requestParams);
      
      console.log('📥 API响应:', response);
      console.log('响应结构:', {
        success: response.success,
        dataType: Array.isArray(response.data) ? '数组' : typeof response.data,
        dataLength: Array.isArray(response.data) ? response.data.length : '非数组',
        pagination: response.pagination
      });
      
      // 处理响应数据 - 修复：直接使用response.data.data
      let coursesData: Course[] = [];
      if (response.success) {
        // 关键修复：直接访问response.data.data
        coursesData = response.data?.data || 
                      (Array.isArray(response.data) ? response.data : []);
        
        console.log(`📊 获取到 ${coursesData.length} 条课程数据`);
        
        if (coursesData.length > 0) {
          console.log('第一条课程数据:', {
            id: coursesData[0]._id,
            title: coursesData[0].title,
            platform: coursesData[0].platform,
            imageUrl: coursesData[0].imageUrl
          });
        }
      } else {
        console.warn('⚠️ API返回success=false:', response.message);
        message.error(response.message || '获取课程失败');
        return;
      }
      
      // 更新状态
      setCourses(coursesData);
      
      // 更新分页
      if (response.pagination) {
        setPagination({
          current: response.pagination.page || 1,
          pageSize: response.pagination.limit || 10,
          total: response.pagination.total || coursesData.length,
        });
      } else {
        // 如果没有分页信息，使用默认值
        setPagination({
          ...pagination,
          total: coursesData.length,
        });
      }
      
      console.log('✅ 状态更新完成');
      console.log('课程状态:', {
        coursesCount: coursesData.length,
        pagination: response.pagination || '无分页信息'
      });
    } catch (error: any) {
      console.error('❌ 获取课程失败:', error);
      
      // 详细错误信息
      if (error.response) {
        console.error('错误响应:', {
          status: error.response.status,
          data: error.response.data,
          headers: error.response.headers
        });
      }
      
      message.error(error.response?.data?.message || error.message || '加载课程失败');
      
      // 如果是权限错误，重定向到登录页
      if (error.response?.status === 401) {
        console.log('🔒 认证失败，清除本地存储');
        localStorage.removeItem('token');
        localStorage.removeItem('user');
        setTimeout(() => {
          navigate('/login');
        }, 1000);
      }
    } finally {
      setLoading(false);
      console.log('🏁 加载状态结束');
    }
  };

  const fetchFilters = async () => {
    try {
      console.log('🔍 获取筛选选项');
      // 尝试获取平台和分类列表
      const [platformsRes, categoriesRes] = await Promise.all([
        courseApi.getPlatforms(),
        courseApi.getCategories(),
      ]);
      
      const platformsData = platformsRes.data || platformsRes.data?.data || [];
      const categoriesData = categoriesRes.data || categoriesRes.data?.data || [];
      
      console.log('平台列表:', platformsData);
      console.log('分类列表:', categoriesData);
      
      setPlatforms(platformsData);
      setCategories(categoriesData);
    } catch (error) {
      // 如果API不存在，使用默认值
      console.log('使用默认筛选选项');
      setPlatforms(['中国大学MOOC', '学堂在线', '智慧树', '超星尔雅']);
      setCategories(['国家精品', '省级精品', '校级精品', '普通课程']);
    }
  };

  const handleSearch = () => {
    setPagination({ ...pagination, current: 1 });
    fetchCourses({ current: 1 });
  };

  const handleReset = () => {
    setSearchConditions({
      title: '',
      description: '',
      instructor: '',
      institution: ''
    });
    setPlatformFilter(undefined);
    setCategoryFilter(undefined);
    setLevelFilter(undefined);
    setPagination({ ...pagination, current: 1 });
    fetchCourses({ current: 1 });
  };

  const handleDelete = async () => {
    if (!selectedCourse) return;
    
    try {
      await courseApi.delete(selectedCourse._id);
      message.success('删除成功');
      setDeleteModalVisible(false);
      fetchCourses();
    } catch (error: any) {
      if (error.response?.status === 403) {
        message.error('没有权限删除课程');
      } else {
        message.error('删除失败');
      }
    }
  };

  // 登出函数
  const handleLogout = () => {
    Modal.confirm({
      title: '确认登出',
      content: '确定要退出登录吗？',
      okText: '确认',
      cancelText: '取消',
      onOk: () => {
        // 清除本地存储
        localStorage.removeItem('token');
        localStorage.removeItem('user');
        // 跳转到登录页
        navigate('/login');
        message.success('已退出登录');
      },
    });
  };

  // 检查是否是管理员
  const isAdmin = () => {
    return user?.role === 'admin';
  };

  // 获取图片URL
  const getImageUrl = (imageUrl?: string) => {
    if (!imageUrl) return '';
    
    // 如果已经是完整URL，直接返回
    if (imageUrl.startsWith('http')) {
      return imageUrl;
    }
    
    // 如果是相对路径，添加基础URL并进行编码
    const encodedUrl = encodeURI(imageUrl);
    return `http://localhost:5000${encodedUrl}`;
  };

  // 检查是否有本地图片
  const hasLocalImage = (course: Course) => {
    return course.coverImage?.downloaded === true;
  };

  // 用户菜单
  const userMenu = (
    <div style={{ padding: '12px 16px', width: 200 }}>
      <div style={{ marginBottom: '12px', borderBottom: '1px solid #f0f0f0', paddingBottom: '8px' }}>
        <div style={{ fontWeight: 'bold', fontSize: '16px' }}>{user?.username || '用户'}</div>
        <div style={{ fontSize: '12px', color: '#666' }}>
          {isAdmin() ? '管理员' : '普通用户'}
          {user?.email && <div style={{ marginTop: '4px' }}>{user.email}</div>}
        </div>
      </div>
      
      {/* 如果是管理员，显示管理入口 */}
      {isAdmin() && (
        <div style={{ marginBottom: '8px' }}>
          <Button 
            type="text" 
            block 
            icon={<SettingOutlined />}
            onClick={() => navigate('/admin')}
            style={{ textAlign: 'left', justifyContent: 'flex-start' }}
          >
            管理面板
          </Button>
        </div>
      )}
      
      <div style={{ borderTop: '1px solid #f0f0f0', paddingTop: '8px' }}>
        <Button 
          type="text" 
          danger
          block 
          icon={<LogoutOutlined />}
          onClick={handleLogout}
          style={{ textAlign: 'left', justifyContent: 'flex-start' }}
        >
          退出登录
        </Button>
      </div>
    </div>
  );

  const columns = [
    {
      title: '封面',
      dataIndex: 'imageUrl',
      key: 'image',
      width: 80,
      render: (imageUrl: string, record: Course) => {
        const fullUrl = getImageUrl(imageUrl);
        const localImage = hasLocalImage(record);
        
        return (
          <Tooltip title={localImage ? "已下载到本地" : "远程图片"}>
            <div style={{ position: 'relative' }}>
              {fullUrl ? (
                <img 
                  src={fullUrl} 
                  alt={record.title}
                  style={{ 
                    width: '60px', 
                    height: '34px',
                    objectFit: 'cover',
                    borderRadius: '4px',
                    border: localImage ? '2px solid #52c41a' : '1px solid #f0f0f0'
                  }}
                  onError={(e) => {
                    console.error('图片加载失败:', fullUrl);
                    e.currentTarget.src = 'https://via.placeholder.com/60x34?text=无封面';
                  }}
                />
              ) : (
                <div style={{
                  width: '60px',
                  height: '34px',
                  backgroundColor: '#f5f5f5',
                  borderRadius: '4px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  color: '#999',
                  fontSize: '10px'
                }}>
                  无封面
                </div>
              )}
              
              {localImage && (
                <div style={{
                  position: 'absolute',
                  top: '-6px',
                  right: '-6px',
                  width: '12px',
                  height: '12px',
                  backgroundColor: '#52c41a',
                  borderRadius: '50%',
                  border: '1px solid white'
                }} />
              )}
            </div>
          </Tooltip>
        );
      },
    },
    {
      title: '课程名称',
      dataIndex: 'title',
      key: 'title',
      render: (text: string, record: Course) => (
        <div>
          <Link to={`/courses/${record._id}`}>
            <span style={{ fontWeight: 500 }}>{text}</span>
            {hasLocalImage(record) && (
              <CloudDownloadOutlined 
                style={{ 
                  color: '#52c41a', 
                  marginLeft: '5px',
                  fontSize: '12px'
                }} 
                title="有本地图片"
              />
            )}
          </Link>
          <div style={{ fontSize: '12px', color: '#666', marginTop: '2px' }}>
            {record.description?.substring(0, 60)}...
          </div>
          <div style={{ fontSize: '11px', color: '#999', marginTop: '2px' }}>
            {record.commentCount !== undefined && (
              <span>
                <CommentOutlined style={{ marginRight: 3 }} />
                {record.commentCount} 条评论
              </span>
            )}
          </div>
        </div>
      ),
    },
    {
      title: '平台',
      dataIndex: 'platform',
      key: 'platform',
      render: (text: string) => (
        <Tag 
          color={text === '中国大学MOOC' ? 'blue' : 
                 text === '学堂在线' ? 'cyan' : 
                 text === '智慧树' ? 'green' : 
                 text === '超星尔雅' ? 'purple' : 'default'}
        >
          {text}
        </Tag>
      ),
    },
    {
      title: '分类',
      dataIndex: 'category',
      key: 'category',
      render: (text: string) => (
        <Tag 
          color={text === '国家精品' ? 'red' : 
                 text === '省级精品' ? 'orange' : 
                 text === '校级精品' ? 'gold' : 'lime'}
        >
          {text}
        </Tag>
      ),
    },
    {
      title: '难度',
      dataIndex: ['metadata', 'level'],
      key: 'level',
      render: (text: string) => (
        <Tag 
          color={text === '初级' ? 'green' : 
                 text === '中级' ? 'orange' : 
                 text === '高级' ? 'red' : 'default'}
        >
          {text || '未知'}
        </Tag>
      ),
    },
    {
      title: '教师',
      dataIndex: ['metadata', 'instructor'],
      key: 'instructor',
      render: (text: string) => text || '未知',
    },
    {
      title: '机构',
      dataIndex: ['metadata', 'institution'],
      key: 'institution',
    },
    {
      title: '学习人数',
      dataIndex: ['metadata', 'enrolledCount'],
      key: 'enrolledCount',
      render: (count: number) => count?.toLocaleString() || '0',
    },
    {
      title: '状态',
      dataIndex: 'isActive',
      key: 'isActive',
      render: (active: boolean) => (
        <Tag color={active ? 'success' : 'error'}>
          {active ? '活跃' : '停用'}
        </Tag>
      ),
    },
    {
      title: '操作',
      key: 'action',
      width: isAdmin() ? 150 : 80,
      render: (_: any, record: Course) => (
        <Space>
          <Tooltip title="查看详情">
            <Link to={`/courses/${record._id}`}>
              <Button type="text" icon={<EyeOutlined />} />
            </Link>
          </Tooltip>
          
          {/* 只有管理员可以编辑和删除 */}
          {isAdmin() && (
            <>
              <Tooltip title="编辑">
                <Link to={`/courses/edit/${record._id}`}>
                  <Button type="text" icon={<EditOutlined />} />
                </Link>
              </Tooltip>
              <Tooltip title="删除">
                <Button 
                  type="text" 
                  danger 
                  icon={<DeleteOutlined />}
                  onClick={() => {
                    setSelectedCourse(record);
                    setDeleteModalVisible(true);
                  }}
                />
              </Tooltip>
            </>
          )}
        </Space>
      ),
    },
  ];

  // 如果不是管理员，移除某些列
  const getUserColumns = () => {
    if (isAdmin()) {
      return columns;
    }
    // 普通用户不显示操作列中的编辑和删除按钮
    return columns.filter(col => col.key !== 'action' || true); // 普通用户只能查看详情
  };

  // 调试渲染信息
  console.log('🎨 渲染CourseList组件');
  console.log('渲染状态:', {
    courses: courses.length,
    loading,
    pagination,
    user: user?.username || '未登录',
    isAdmin: isAdmin()
  });

  // 如果课程列表为空，显示占位内容
  if (courses.length === 0 && !loading) {
    return (
      <div style={{ padding: 20 }}>
        <Card 
          title={
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <div>
                <span style={{ fontSize: '18px', fontWeight: 'bold' }}>课程管理</span>
                <span style={{ fontSize: '12px', color: '#999', marginLeft: '8px' }}>
                  暂无课程数据
                </span>
              </div>
              <Dropdown overlay={userMenu} trigger={['click']} placement="bottomRight">
                <div style={{ 
                  display: 'flex', 
                  alignItems: 'center', 
                  cursor: 'pointer',
                  padding: '6px 12px',
                  borderRadius: '6px',
                  backgroundColor: '#f5f5f5',
                  marginRight: '16px',
                }}>
                  <Avatar 
                    size="small" 
                    icon={<UserOutlined />}
                    style={{ 
                      marginRight: '8px',
                      backgroundColor: isAdmin() ? '#1890ff' : '#52c41a'
                    }}
                  />
                  <div>
                    <div style={{ fontWeight: 500 }}>{user?.username || '用户'}</div>
                    <div style={{ fontSize: '11px', color: '#666' }}>
                      {isAdmin() ? '管理员' : '普通用户'}
                    </div>
                  </div>
                </div>
              </Dropdown>
            </div>
          }
        >
          <div style={{ textAlign: 'center', padding: 50 }}>
            <p style={{ fontSize: 16, marginBottom: 20 }}>暂无课程数据</p>
            <p style={{ color: '#666', marginBottom: 30 }}>请检查后端服务或数据库连接</p>
            <Button type="primary" onClick={() => fetchCourses()}>重新加载</Button>
          </div>
        </Card>
      </div>
    );
  }

  return (
    <div>
      <Card 
        title={
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <div>
              <span style={{ fontSize: '18px', fontWeight: 'bold' }}>课程管理</span>
              <span style={{ fontSize: '12px', color: '#999', marginLeft: '8px' }}>
                共 {pagination.total} 门课程
              </span>
            </div>
            <div style={{ display: 'flex', alignItems: 'center' }}>
              <Dropdown overlay={userMenu} trigger={['click']} placement="bottomRight">
                <div style={{ 
                  display: 'flex', 
                  alignItems: 'center', 
                  cursor: 'pointer',
                  padding: '6px 12px',
                  borderRadius: '6px',
                  backgroundColor: '#f5f5f5',
                  marginRight: '16px',
                  transition: 'all 0.3s',
                }}>
                  <Avatar 
                    size="small" 
                    icon={<UserOutlined />}
                    style={{ 
                      marginRight: '8px',
                      backgroundColor: isAdmin() ? '#1890ff' : '#52c41a'
                    }}
                  />
                  <div>
                    <div style={{ fontWeight: 500 }}>{user?.username || '用户'}</div>
                    <div style={{ fontSize: '11px', color: '#666' }}>
                      {isAdmin() ? '管理员' : '普通用户'}
                    </div>
                  </div>
                </div>
              </Dropdown>
              
              {/* 只有管理员可以添加课程 */}
              {isAdmin() && (
                <Link to="/courses/create">
                  <Button type="primary" icon={<PlusOutlined />}>
                    添加课程
                  </Button>
                </Link>
              )}
            </div>
          </div>
        }
        extra={
          <Tabs 
            activeKey={activeTab} 
            onChange={setActiveTab}
            size="small"
            style={{ marginBottom: -16 }}
          >
            <TabPane tab="全部课程" key="all" />
            <TabPane tab="活跃课程" key="active" />
            <TabPane tab="热门课程" key="hot" />
          </Tabs>
        }
      >
        <Form layout="vertical">
          <Row gutter={16}>
            <Col span={6}>
              <Form.Item label="课程名">
                <Input
                  placeholder="输入课程名"
                  value={searchConditions.title}
                  onChange={(e) => setSearchConditions({
                    ...searchConditions,
                    title: e.target.value
                  })}
                  onPressEnter={handleSearch}
                  allowClear
                  prefix={<SearchOutlined style={{ color: '#bfbfbf' }} />}
                />
              </Form.Item>
            </Col>
            <Col span={6}>
              <Form.Item label="课程内容">
                <Input
                  placeholder="输入课程内容关键词"
                  value={searchConditions.description}
                  onChange={(e) => setSearchConditions({
                    ...searchConditions,
                    description: e.target.value
                  })}
                  onPressEnter={handleSearch}
                  allowClear
                  prefix={<SearchOutlined style={{ color: '#bfbfbf' }} />}
                />
              </Form.Item>
            </Col>
            <Col span={6}>
              <Form.Item label="授课老师">
                <Input
                  placeholder="输入授课老师"
                  value={searchConditions.instructor}
                  onChange={(e) => setSearchConditions({
                    ...searchConditions,
                    instructor: e.target.value
                  })}
                  onPressEnter={handleSearch}
                  allowClear
                  prefix={<UserOutlined style={{ color: '#bfbfbf' }} />}
                />
              </Form.Item>
            </Col>
            <Col span={6}>
              <Form.Item label="机构">
                <Input
                  placeholder="输入机构"
                  value={searchConditions.institution}
                  onChange={(e) => setSearchConditions({
                    ...searchConditions,
                    institution: e.target.value
                  })}
                  onPressEnter={handleSearch}
                  allowClear
                  prefix={<SettingOutlined style={{ color: '#bfbfbf' }} />}
                />
              </Form.Item>
            </Col>
          </Row>
          
          <Row gutter={16}>
            <Col span={4}>
              <Form.Item label="平台">
                <Select
                  placeholder="选择平台"
                  value={platformFilter}
                  onChange={setPlatformFilter}
                  allowClear
                  style={{ width: '100%' }}
                >
                  {platforms.map(platform => (
                    <Option key={platform} value={platform}>{platform}</Option>
                  ))}
                </Select>
              </Form.Item>
            </Col>
            <Col span={4}>
              <Form.Item label="分类">
                <Select
                  placeholder="选择分类"
                  value={categoryFilter}
                  onChange={setCategoryFilter}
                  allowClear
                  style={{ width: '100%' }}
                >
                  {categories.map(category => (
                    <Option key={category} value={category}>{category}</Option>
                  ))}
                </Select>
              </Form.Item>
            </Col>
            <Col span={4}>
              <Form.Item label="难度">
                <Select
                  placeholder="选择难度"
                  value={levelFilter}
                  onChange={setLevelFilter}
                  allowClear
                  style={{ width: '100%' }}
                >
                  <Option value="初级">初级</Option>
                  <Option value="中级">中级</Option>
                  <Option value="高级">高级</Option>
                </Select>
              </Form.Item>
            </Col>
            <Col span={6}>
              <Form.Item label="操作">
                <Space>
                  <Button 
                    type="primary" 
                    onClick={handleSearch} 
                    icon={<FilterOutlined />}
                    style={{ minWidth: 80 }}
                  >
                    搜索
                  </Button>
                  <Button 
                    onClick={handleReset} 
                    icon={<ReloadOutlined />}
                    style={{ minWidth: 80 }}
                  >
                    重置
                  </Button>
                </Space>
              </Form.Item>
            </Col>
          </Row>
        </Form>

        <Table
          columns={getUserColumns()}
          dataSource={courses}
          rowKey="_id"
          loading={loading}
          pagination={false}
          locale={{ emptyText: loading ? '加载中...' : '暂无课程数据' }}
        />

        <div style={{ marginTop: 16, textAlign: 'right' }}>
          <Pagination
            current={pagination.current}
            pageSize={pagination.pageSize}
            total={pagination.total}
            onChange={(page, pageSize) => {
              setPagination({ ...pagination, current: page, pageSize });
              fetchCourses({ current: page, pageSize });
            }}
            showSizeChanger
            showQuickJumper
            showTotal={(total) => `共 ${total} 条记录`}
            pageSizeOptions={['10', '20', '50', '100']}
          />
        </div>
      </Card>

      <Modal
        title="确认删除"
        open={deleteModalVisible}
        onOk={handleDelete}
        onCancel={() => setDeleteModalVisible(false)}
        okText="删除"
        cancelText="取消"
        okButtonProps={{ danger: true }}
      >
        <p>确定要删除课程 "{selectedCourse?.title}" 吗？</p>
        <p style={{ color: '#ff4d4f', fontWeight: 'bold' }}>此操作不可撤销，将永久删除该课程！</p>
      </Modal>
    </div>
  );
};

export default CourseList;