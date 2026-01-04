import React, { useState, useEffect } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import {
  Card,
  Typography,
  Button,
  Tag,
  Descriptions,
  Image,
  Spin,
  message,
  Row,
  Col,
  Divider,
  Badge,
  Space,
  Modal,
  Tabs,
  List,
  Avatar,
  Rate
} from 'antd';
import {
  ArrowLeftOutlined,
  EditOutlined,
  DeleteOutlined,
  CalendarOutlined,
  UserOutlined,
  BankOutlined,
  GlobalOutlined,
  ClockCircleOutlined,
  LikeOutlined,
  CommentOutlined as CommentIconOutlined
} from '@ant-design/icons';
import { courseApi, commentApi } from '../api';
import dayjs from 'dayjs';

// 导入CommentSection组件
import CommentSection from '../components/CommentSection';

const { Title, Text, Paragraph } = Typography;
const { TabPane } = Tabs;

interface CourseDetailType {
  _id: string;
  title: string;
  description: string;
  category: string;
  subCategory?: string;
  platform: string;
  url: string;
  imageUrl?: string;
  content: {
    overview: string;
    syllabus: string;
    requirements: string;
    teachingMethod: string;
    assessment: string;
    textbook: string;
  };
  metadata: {
    duration: string;
    level: string;
    language: string;
    instructor: string;
    institution: string;
    startDate?: string;
    endDate?: string;
    credit: number;
    enrolledCount: number;
    rating: number;
    reviewCount: number;
    imageUrl: string;
    tags: string[];
  };
  coverImage?: {
    url: string;
    localPath: string;
    fileName: string;
    size: number;
    width: number;
    height: number;
    format: string;
    downloaded: boolean;
  };
  screenshots?: {
    overview: string;
    full: string;
    syllabus: string;
    cover: string;
  };
  crawledAt?: string;
  lastCrawledAt?: string;
  crawlStatus?: string;
  searchKeywords: string[];
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

interface CommentType {
  _id: string;
  content: string;
  user: {
    _id: string;
    username: string;
    avatar?: string;
  };
  courseId: string;
  rating?: number;
  createdAt: string;
  isDeleted?: boolean;
}

const CourseDetail: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [course, setCourse] = useState<CourseDetailType | null>(null);
  const [loading, setLoading] = useState(true);
  const [comments, setComments] = useState<CommentType[]>([]);
  const [commentsLoading, setCommentsLoading] = useState(false);
  const [user, setUser] = useState<any>(null);
  const [activeTab, setActiveTab] = useState('overview');

  useEffect(() => {
    // 获取用户信息
    const userStr = localStorage.getItem('user');
    if (userStr) {
      try {
        setUser(JSON.parse(userStr));
      } catch (error) {
        console.error('解析用户信息失败:', error);
      }
    }
    
    // 获取课程详情
    if (id) {
      fetchCourseDetail();
      fetchComments();
    } else {
      message.error('课程ID无效');
      navigate('/courses');
    }
  }, [id, navigate]);

  const fetchCourseDetail = async () => {
    setLoading(true);
    try {
      console.log('📡 获取课程详情，ID:', id);
      const response = await courseApi.getById(id!);
      console.log('📦 课程详情响应:', response);
      
      if (response.success && response.data) {
        setCourse(response.data);
        console.log('✅ 课程详情加载成功:', response.data.title);
      } else {
        message.error(response.message || '课程不存在');
        navigate('/courses');
      }
    } catch (error: any) {
      console.error('❌ 获取课程详情失败:', error);
      
      if (error.response?.status === 404) {
        message.error('课程不存在或已被删除');
        navigate('/courses');
      } else if (error.response?.status === 401) {
        message.error('请先登录');
        navigate('/login');
      } else {
        message.error('获取课程详情失败，请稍后重试');
      }
    } finally {
      setLoading(false);
    }
  };

  const fetchComments = async () => {
    if (!id) return;
    
    setCommentsLoading(true);
    try {
      const response = await commentApi.getByCourse(id);
      if (response.success && response.data) {
        setComments(response.data);
      }
    } catch (error) {
      console.error('获取评论失败:', error);
    } finally {
      setCommentsLoading(false);
    }
  };

  const handleDelete = () => {
    if (!course) return;
    
    Modal.confirm({
      title: '确认删除',
      content: `确定要删除课程 "${course.title}" 吗？此操作不可撤销。`,
      okText: '删除',
      cancelText: '取消',
      okButtonProps: { danger: true },
      onOk: async () => {
        try {
          await courseApi.delete(course._id);
          message.success('课程删除成功');
          navigate('/courses');
        } catch (error) {
          message.error('删除失败');
        }
      },
    });
  };

  const handleEdit = () => {
    if (course) {
      navigate(`/courses/edit/${course._id}`);
    }
  };

  // 格式化日期
  const formatDate = (dateString?: string) => {
    if (!dateString) return '未设置';
    return dayjs(dateString).format('YYYY-MM-DD');
  };

  // 获取图片URL
  const getImageUrl = (imageUrl?: string) => {
    if (!imageUrl) return '';
    
    if (imageUrl.startsWith('http')) {
      return imageUrl;
    }
    
    const encodedUrl = encodeURI(imageUrl);
    return `http://localhost:5000${encodedUrl}`;
  };

  // 检查是否是管理员
  const isAdmin = () => {
    return user?.role === 'admin';
  };

  // 检查是否有本地图片
  const hasLocalImage = () => {
    return course?.coverImage?.downloaded === true;
  };

  if (loading) {
    return (
      <div style={{ textAlign: 'center', padding: '100px' }}>
        <Spin size="large" />
        <div style={{ marginTop: 20 }}>加载课程详情中...</div>
      </div>
    );
  }

  if (!course) {
    return (
      <div style={{ padding: 20 }}>
        <Card>
          <div style={{ textAlign: 'center', padding: 50 }}>
            <Title level={3}>课程不存在</Title>
            <Paragraph>该课程可能已被删除或不存在</Paragraph>
            <Button type="primary" onClick={() => navigate('/courses')}>
              返回课程列表
            </Button>
          </div>
        </Card>
      </div>
    );
  }

  const imageUrl = getImageUrl(course.imageUrl);

  return (
    <div style={{ padding: 20 }}>
      <div style={{ marginBottom: 16 }}>
        <Button 
          icon={<ArrowLeftOutlined />} 
          onClick={() => navigate('/courses')}
        >
          返回列表
        </Button>
        
        {/* 管理员操作按钮 */}
        {isAdmin() && (
          <Space style={{ float: 'right' }}>
            <Button 
              type="primary" 
              icon={<EditOutlined />}
              onClick={handleEdit}
            >
              编辑
            </Button>
            <Button 
              danger 
              icon={<DeleteOutlined />}
              onClick={handleDelete}
            >
              删除
            </Button>
          </Space>
        )}
      </div>

      <Card>
        <Row gutter={[24, 24]}>
          {/* 左侧：课程封面和基本信息 */}
          <Col xs={24} md={8}>
            <div style={{ position: 'relative' }}>
              {imageUrl ? (
                <Image
                  src={imageUrl}
                  alt={course.title}
                  style={{
                    width: '100%',
                    borderRadius: '8px',
                    boxShadow: '0 4px 12px rgba(0,0,0,0.1)'
                  }}
                  fallback="https://via.placeholder.com/400x225?text=封面加载失败"
                  onError={(e) => {
                    console.error('图片加载失败:', imageUrl);
                    e.currentTarget.src = 'https://via.placeholder.com/400x225?text=封面加载失败';
                  }}
                />
              ) : (
                <div style={{
                  width: '100%',
                  height: 225,
                  backgroundColor: '#f5f5f5',
                  borderRadius: '8px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  color: '#999'
                }}>
                  暂无封面
                </div>
              )}
              
              {hasLocalImage() && (
                <Badge.Ribbon 
                  text="本地图片" 
                  color="green"
                  style={{ fontSize: 12 }}
                />
              )}
            </div>

            {/* 课程基本信息卡片 */}
            <Card style={{ marginTop: 16 }}>
              <Descriptions column={1} size="small">
                <Descriptions.Item label="平台">
                  <Tag color="blue">{course.platform}</Tag>
                </Descriptions.Item>
                <Descriptions.Item label="分类">
                  <Tag color={course.category === '国家精品' ? 'red' : 'green'}>
                    {course.category}
                  </Tag>
                </Descriptions.Item>
                <Descriptions.Item label="难度">
                  <Tag color={
                    course.metadata.level === '初级' ? 'green' : 
                    course.metadata.level === '中级' ? 'orange' : 'red'
                  }>
                    {course.metadata.level || '未设置'}
                  </Tag>
                </Descriptions.Item>
                <Descriptions.Item label="授课教师">
                  <Space>
                    <UserOutlined />
                    <Text>{course.metadata.instructor || '未设置'}</Text>
                  </Space>
                </Descriptions.Item>
                <Descriptions.Item label="开课机构">
                  <Space>
                    <BankOutlined />
                    <Text>{course.metadata.institution || '未设置'}</Text>
                  </Space>
                </Descriptions.Item>
                <Descriptions.Item label="开课时间">
                  <Space>
                    <CalendarOutlined />
                    <Text>{formatDate(course.metadata.startDate)}</Text>
                  </Space>
                </Descriptions.Item>
                <Descriptions.Item label="结课时间">
                  <Space>
                    <CalendarOutlined />
                    <Text>{formatDate(course.metadata.endDate)}</Text>
                  </Space>
                </Descriptions.Item>
                <Descriptions.Item label="课程链接">
                  <Button 
                    type="link" 
                    href={course.url} 
                    target="_blank"
                    icon={<GlobalOutlined />}
                    style={{ padding: 0 }}
                  >
                    前往学习
                  </Button>
                </Descriptions.Item>
              </Descriptions>

              {/* 统计信息 */}
              <Divider orientation="left" plain>
                统计信息
              </Divider>
              <Row gutter={8} style={{ textAlign: 'center' }}>
                <Col span={8}>
                  <div>
                    <Title level={4} style={{ margin: 0 }}>
                      {course.metadata.enrolledCount?.toLocaleString() || 0}
                    </Title>
                    <Text type="secondary">学习人数</Text>
                  </div>
                </Col>
                <Col span={8}>
                  <div>
                    <Title level={4} style={{ margin: 0 }}>
                      {course.metadata.rating || 0}
                    </Title>
                    <Text type="secondary">评分</Text>
                  </div>
                </Col>
                <Col span={8}>
                  <div>
                    <Title level={4} style={{ margin: 0 }}>
                      {course.metadata.reviewCount || 0}
                    </Title>
                    <Text type="secondary">评价</Text>
                  </div>
                </Col>
              </Row>
            </Card>
          </Col>

          {/* 右侧：课程详情内容 */}
          <Col xs={24} md={16}>
            <div>
              <Title level={2}>{course.title}</Title>
              
              <Space style={{ marginBottom: 16 }}>
                <Tag icon={<ClockCircleOutlined />} color="default">
                  更新时间: {dayjs(course.updatedAt).format('YYYY-MM-DD')}
                </Tag>
                <Tag color={course.isActive ? 'success' : 'error'}>
                  {course.isActive ? '活跃' : '停用'}
                </Tag>
              </Space>

              <Paragraph style={{ fontSize: 16, lineHeight: 1.8 }}>
                {course.description}
              </Paragraph>

              {/* 课程标签 */}
              {course.searchKeywords && course.searchKeywords.length > 0 && (
                <div style={{ marginBottom: 24 }}>
                  <Text strong>关键词：</Text>
                  <Space wrap style={{ marginTop: 8 }}>
                    {course.searchKeywords.map((keyword, index) => (
                      <Tag key={index} color="blue">{keyword}</Tag>
                    ))}
                  </Space>
                </div>
              )}

              {/* 标签页 */}
              <Tabs activeKey={activeTab} onChange={setActiveTab}>
                <TabPane tab="课程概述" key="overview">
                  {course.content.overview ? (
                    <div style={{ lineHeight: 1.8, whiteSpace: 'pre-line' }}>
                      {course.content.overview}
                    </div>
                  ) : (
                    <div style={{ color: '#999', textAlign: 'center', padding: 40 }}>
                      暂无课程概述
                    </div>
                  )}
                </TabPane>
                
                <TabPane tab="课程大纲" key="syllabus">
                  {course.content.syllabus ? (
                    <div style={{ lineHeight: 1.8, whiteSpace: 'pre-line' }}>
                      {course.content.syllabus}
                    </div>
                  ) : (
                    <div style={{ color: '#999', textAlign: 'center', padding: 40 }}>
                      暂无课程大纲
                    </div>
                  )}
                </TabPane>
                
                <TabPane tab="先修要求" key="requirements">
                  {course.content.requirements ? (
                    <div style={{ lineHeight: 1.8, whiteSpace: 'pre-line' }}>
                      {course.content.requirements}
                    </div>
                  ) : (
                    <div style={{ color: '#999', textAlign: 'center', padding: 40 }}>
                      暂无先修要求
                    </div>
                  )}
                </TabPane>
                
                <TabPane tab="参考教材" key="textbook">
                  {course.content.textbook ? (
                    <div style={{ lineHeight: 1.8, whiteSpace: 'pre-line' }}>
                      {course.content.textbook}
                    </div>
                  ) : (
                    <div style={{ color: '#999', textAlign: 'center', padding: 40 }}>
                      暂无参考教材
                    </div>
                  )}
                </TabPane>
                
                {/* 评论标签页 - 使用CommentSection组件 */}
                <TabPane 
                  tab={`评论 (${comments.length})`} 
                  key="comments"
                  disabled={commentsLoading}
                >
                  <CommentSection 
                    courseId={course._id}
                    user={user}
                    onCommentAdded={() => {
                      fetchComments();
                      fetchCourseDetail();
                    }}
                    onCommentUpdated={() => {
                      fetchComments();
                    }}
                  />
                </TabPane>
              </Tabs>
            </div>
          </Col>
        </Row>
      </Card>

      {/* 爬虫信息（仅管理员可见） */}
      {isAdmin() && (
        <Card style={{ marginTop: 16 }} title="爬虫信息">
          <Descriptions column={2} size="small">
            <Descriptions.Item label="爬取状态">
              <Tag color={
                course.crawlStatus === 'completed' ? 'success' : 
                course.crawlStatus === 'pending' ? 'warning' : 'error'
              }>
                {course.crawlStatus || '未知'}
              </Tag>
            </Descriptions.Item>
            <Descriptions.Item label="最后爬取时间">
              {course.lastCrawledAt ? dayjs(course.lastCrawledAt).format('YYYY-MM-DD HH:mm:ss') : '未爬取'}
            </Descriptions.Item>
            <Descriptions.Item label="创建时间">
              {dayjs(course.createdAt).format('YYYY-MM-DD HH:mm:ss')}
            </Descriptions.Item>
            <Descriptions.Item label="更新时间">
              {dayjs(course.updatedAt).format('YYYY-MM-DD HH:mm:ss')}
            </Descriptions.Item>
          </Descriptions>
        </Card>
      )}
    </div>
  );
};

export default CourseDetail;