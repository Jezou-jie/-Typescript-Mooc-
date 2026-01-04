import React, { useState, useEffect } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import {
  Form,
  Input,
  Button,
  Card,
  Select,
  message,
  Spin,
  Row,
  Col,
  DatePicker,
  InputNumber,
  Switch,
  Divider,
  Tag,
  Upload
} from 'antd';
import { 
  ArrowLeftOutlined,
  SaveOutlined,
  ReloadOutlined,
  DownOutlined,
  UpOutlined,
  UploadOutlined
} from '@ant-design/icons';
import { courseApi } from '../api';
import dayjs from 'dayjs';

const { TextArea } = Input;
const { Option } = Select;

const CourseForm: React.FC = () => {
  const [form] = Form.useForm();
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);
  const [pageLoading, setPageLoading] = useState(!!id);
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [showContent, setShowContent] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [localImageUrl, setLocalImageUrl] = useState<string | null>(null);

  const isEditMode = !!id;

  useEffect(() => {
    console.log('课程表单模式:', isEditMode ? '编辑' : '创建');
    
    if (isEditMode) {
      fetchCourse();
    } else {
      // 创建模式下设置一些默认值
      form.setFieldsValue({
        isActive: true,
        crawlStatus: 'manual',
        metadata_level: '初级',
        metadata_language: '中文',
        metadata_credit: 0,
        metadata_enrolledCount: 0,
        metadata_rating: 0,
        metadata_reviewCount: 0,
      });
      setPageLoading(false);
    }
  }, [id]);

  const fetchCourse = async () => {
    try {
      console.log('开始获取课程数据，ID:', id);
      const response = await courseApi.getById(id!);
      
      if (!response.success) {
        throw new Error(response.message || '获取课程失败');
      }
      
      const course = response.data.data || response.data;
      console.log('获取到的课程数据:', course);
      
      if (!course) {
        throw new Error('课程数据为空');
      }
      
      // 转换日期格式
      let metadata_startDate = null;
      let metadata_endDate = null;
      
      if (course.metadata?.startDate) {
        try {
          metadata_startDate = dayjs(course.metadata.startDate);
        } catch (error) {
          console.error('转换开始日期失败:', error);
        }
      }
      
      if (course.metadata?.endDate) {
        try {
          metadata_endDate = dayjs(course.metadata.endDate);
        } catch (error) {
          console.error('转换结束日期失败:', error);
        }
      }
      
      // 展平嵌套对象
      const formData = {
        ...course,
        // 展平 metadata
        metadata_level: course.metadata?.level || '初级',
        metadata_language: course.metadata?.language || '中文',
        metadata_instructor: course.metadata?.instructor || '',
        metadata_institution: course.metadata?.institution || '',
        metadata_duration: course.metadata?.duration || '',
        metadata_credit: course.metadata?.credit || 0,
        metadata_enrolledCount: course.metadata?.enrolledCount || 0,
        metadata_rating: course.metadata?.rating || 0,
        metadata_reviewCount: course.metadata?.reviewCount || 0,
        metadata_imageUrl: course.metadata?.imageUrl || '',
        metadata_tags: course.metadata?.tags || [],
        metadata_startDate,
        metadata_endDate,
        
        // 展平 content
        content_overview: course.content?.overview || '',
        content_syllabus: course.content?.syllabus || '',
        content_requirements: course.content?.requirements || '',
        content_teachingMethod: course.content?.teachingMethod || '',
        content_assessment: course.content?.assessment || '',
        content_textbook: course.content?.textbook || '',
      };
      
      console.log('展平后的表单数据:', formData);
      
      // 清除所有验证状态
      form.resetFields();
      
      // 设置表单值
      setTimeout(() => {
        form.setFieldsValue(formData);
        console.log('表单数据设置完成');
      }, 100);
      
    } catch (error: any) {
      console.error('加载课程数据失败:', error);
      message.error({
        content: `加载课程数据失败: ${error.message || '未知错误'}`,
        duration: 3,
      });
      // 延迟跳转，避免连续弹窗
      setTimeout(() => {
        navigate('/courses');
      }, 1500);
    } finally {
      setPageLoading(false);
    }
  };

  // 处理图片上传
  const handleImageUpload = async (file: File) => {
    setUploading(true);
    try {
      console.log('上传文件:', file);
      console.log('文件类型:', file.type);
      console.log('文件大小:', file.size, 'bytes');
      
      // 验证文件类型
      const allowedTypes = ['image/jpeg', 'image/png', 'image/gif', 'image/webp'];
      if (!allowedTypes.includes(file.type)) {
        throw new Error('只支持 JPG、PNG、GIF、WebP 格式的图片');
      }
      
      // 验证文件大小（5MB限制）
      const maxSize = 5 * 1024 * 1024; // 5MB
      if (file.size > maxSize) {
        throw new Error('图片大小不能超过5MB');
      }
      
      // 创建FormData
      const formData = new FormData();
      formData.append('image', file);
      
      console.log('准备上传到服务器...');
      
      // 获取token
      const token = localStorage.getItem('token');
      if (!token) {
        throw new Error('请先登录后再上传图片');
      }
      
      // 使用新的上传接口
      const response = await fetch('http://localhost:5001/api/upload/image', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`
        },
        body: formData,
      });
      
      console.log('上传响应状态:', response.status);
      
      if (!response.ok) {
        const errorText = await response.text();
        console.error('上传失败响应:', errorText);
        throw new Error(`上传失败: ${response.status} ${response.statusText}`);
      }
      
      const result = await response.json();
      console.log('上传成功响应:', result);
      
      if (result.success && result.data && result.data.url) {
        const imageUrl = result.data.url;
        setLocalImageUrl(imageUrl);
        
        // 更新表单中的图片URL字段
        form.setFieldsValue({
          metadata_imageUrl: imageUrl
        });
        
        message.success('图片上传成功');
      } else {
        throw new Error(result.message || '上传失败');
      }
    } catch (error: any) {
      console.error('图片上传失败:', error);
      message.error(`图片上传失败: ${error.message}`);
    } finally {
      setUploading(false);
    }
  };

  // 图片上传前验证
  const beforeUpload = (file: File) => {
    const isImage = file.type.startsWith('image/');
    if (!isImage) {
      message.error('只能上传图片文件!');
      return false;
    }
    
    const isLt5M = file.size / 1024 / 1024 < 5;
    if (!isLt5M) {
      message.error('图片大小不能超过5MB!');
      return false;
    }
    
    // 手动处理上传
    handleImageUpload(file).then(() => {
      // 上传成功，不显示额外消息
    }).catch(() => {
      // 错误已在handleImageUpload中处理
    });
    
    return false; // 阻止自动上传
  };

  const handleSubmit = async () => {
    try {
      console.log('开始表单验证...');
      
      // 1. 手动验证表单
      const values = await form.validateFields();
      console.log('✅ 表单验证通过，数据:', values);
      
      setLoading(true);
      
      // 2. 构建提交数据（重建嵌套结构）
      const submitData = {
        title: values.title || '',
        description: values.description || '',
        category: values.category || '普通课程',
        platform: values.platform || '',
        url: values.url || '',
        isActive: values.isActive !== undefined ? values.isActive : true,
        crawlStatus: values.crawlStatus || 'manual',
        searchKeywords: values.searchKeywords || [],
        
        // 如果有本地图片，设置coverImage
        ...(localImageUrl && {
          coverImage: {
            url: localImageUrl,
            localPath: `course_covers/${Date.now()}_${values.title}.jpg`,
            fileName: `${Date.now()}_${values.title}.jpg`,
            downloaded: true,
            size: 0,
            width: 0,
            height: 0,
            format: 'jpg'
          }
        }),
        
        // 重建 metadata 嵌套对象
        metadata: {
          level: values.metadata_level || '初级',
          language: values.metadata_language || '中文',
          instructor: values.metadata_instructor || '',
          institution: values.metadata_institution || '',
          duration: values.metadata_duration || '',
          credit: values.metadata_credit || 0,
          enrolledCount: values.metadata_enrolledCount || 0,
          rating: values.metadata_rating || 0,
          reviewCount: values.metadata_reviewCount || 0,
          imageUrl: values.metadata_imageUrl || '',
          tags: values.metadata_tags || [],
          startDate: values.metadata_startDate ? 
            values.metadata_startDate.toISOString() : null,
          endDate: values.metadata_endDate ? 
            values.metadata_endDate.toISOString() : null,
        },
        
        // 重建 content 嵌套对象
        content: {
          overview: values.content_overview || '',
          syllabus: values.content_syllabus || '',
          requirements: values.content_requirements || '',
          teachingMethod: values.content_teachingMethod || '',
          assessment: values.content_assessment || '',
          textbook: values.content_textbook || '',
        },
      };
      
      console.log('🚀 准备提交的数据:', JSON.stringify(submitData, null, 2));
      
      // 3. 发送请求
      let response;
      if (isEditMode) {
        console.log('🔄 更新课程，ID:', id);
        response = await courseApi.update(id!, submitData);
      } else {
        console.log('🆕 创建新课程');
        response = await courseApi.create(submitData);
      }
      
      console.log('📥 后端响应:', response);
      
      if (response && response.success) {
        message.success({
          content: isEditMode ? '课程更新成功' : '课程创建成功',
          duration: 2,
        });
        
        // 延迟跳转
        setTimeout(() => {
          navigate('/courses');
        }, 1500);
      } else {
        throw new Error(response?.message || '操作失败');
      }
      
    } catch (error: any) {
      console.error('❌ 提交失败:', error);
      
      // 处理表单验证错误
      if (error.errorFields) {
        console.log('验证错误字段:', error.errorFields);
        const firstError = error.errorFields[0];
        message.error(`请检查: ${firstError.errors[0]}`);
      } 
      // 处理API错误
      else if (error.response) {
        const errorData = error.response.data;
        console.error('后端错误详情:', errorData);
        
        if (errorData.errors) {
          const errorMessages = Object.values(errorData.errors).join(', ');
          message.error(`数据验证失败: ${errorMessages}`);
        } else {
          message.error(errorData.message || '服务器错误');
        }
      } else {
        message.error(error.message || '提交失败');
      }
    } finally {
      setLoading(false);
    }
  };

  const handleDebug = () => {
    const values = form.getFieldsValue();
    const errors = form.getFieldsError();
    
    console.log('=== 表单调试信息 ===');
    console.log('当前表单值:', values);
    console.log('表单验证错误:', errors);
    console.log('必填字段检查:', {
      title: values.title,
      description: values.description,
      platform: values.platform,
      url: values.url
    });
    
    message.info('表单数据已输出到控制台');
  };

  if (pageLoading) {
    return (
      <div style={{ textAlign: 'center', padding: '100px' }}>
        <Spin size="large" />
        <div style={{ marginTop: 20 }}>加载课程数据中...</div>
      </div>
    );
  }

  return (
    <div style={{ padding: 20 }}>
      <div style={{ marginBottom: 16 }}>
        <Link to="/courses">
          <Button icon={<ArrowLeftOutlined />}>
            返回列表
          </Button>
        </Link>
        
        <Tag color="blue" style={{ marginLeft: 16 }}>
          {isEditMode ? '编辑模式' : '创建模式'}
        </Tag>
      </div>

      <Card 
        title={isEditMode ? '编辑课程' : '创建新课程'}
        extra={
          <Button 
            icon={<ReloadOutlined />}
            onClick={handleDebug}
            type="dashed"
          >
            调试表单
          </Button>
        }
      >
        <Form
          form={form}
          layout="vertical"
          autoComplete="off"
        >
          {/* 基本字段 */}
          <div style={{ marginBottom: 24 }}>
            <h3>基本信息</h3>
            <Row gutter={16}>
              <Col span={24}>
                <Form.Item
                  name="title"
                  label="课程标题"
                  rules={[{ required: true, message: '请输入课程标题' }]}
                  validateTrigger="onBlur"
                >
                  <Input 
                    placeholder="请输入课程标题，例如：国际交流实用英文写作" 
                    size="large"
                  />
                </Form.Item>
              </Col>
            </Row>

            <Row gutter={16}>
              <Col span={24}>
                <Form.Item
                  name="description"
                  label="课程描述"
                  rules={[{ required: true, message: '请输入课程描述' }]}
                  validateTrigger="onBlur"
                >
                  <TextArea 
                    rows={4} 
                    placeholder="请输入课程描述"
                    showCount
                    maxLength={1000}
                  />
                </Form.Item>
              </Col>
            </Row>

            <Row gutter={16}>
              <Col span={12}>
                <Form.Item
                  name="platform"
                  label="平台"
                  rules={[{ required: true, message: '请选择平台' }]}
                  validateTrigger="onBlur"
                >
                  <Select placeholder="选择平台" size="large">
                    <Option value="中国大学MOOC">中国大学MOOC</Option>
                    <Option value="学堂在线">学堂在线</Option>
                    <Option value="智慧树">智慧树</Option>
                    <Option value="超星尔雅">超星尔雅</Option>
                    <Option value="其他">其他</Option>
                  </Select>
                </Form.Item>
              </Col>
              
              <Col span={12}>
                <Form.Item
                  name="category"
                  label="分类"
                  rules={[{ required: true, message: '请选择分类' }]}
                  validateTrigger="onBlur"
                >
                  <Select placeholder="选择分类" size="large">
                    <Option value="国家精品">国家精品</Option>
                    <Option value="省级精品">省级精品</Option>
                    <Option value="校级精品">校级精品</Option>
                    <Option value="普通课程">普通课程</Option>
                  </Select>
                </Form.Item>
              </Col>
            </Row>

            <Row gutter={16}>
              <Col span={24}>
                <Form.Item
                  name="url"
                  label="课程链接"
                  rules={[
                    { required: true, message: '请输入课程链接' },
                    { type: 'url', message: '请输入有效的URL' }
                  ]}
                  validateTrigger="onBlur"
                >
                  <Input 
                    placeholder="https://www.icourse163.org/course/..." 
                    size="large"
                  />
                </Form.Item>
              </Col>
            </Row>
          </div>

          {/* 高级选项 - 元数据 */}
          <div style={{ marginBottom: 24 }}>
            <div style={{ 
              display: 'flex', 
              justifyContent: 'space-between', 
              alignItems: 'center',
              marginBottom: 16,
              cursor: 'pointer'
            }} onClick={() => setShowAdvanced(!showAdvanced)}>
              <h3 style={{ margin: 0 }}>课程信息</h3>
              {showAdvanced ? <UpOutlined /> : <DownOutlined />}
            </div>
            
            {showAdvanced && (
              <>
                <Row gutter={16}>
                  <Col span={8}>
                    <Form.Item name="metadata_level" label="难度级别">
                      <Select placeholder="选择难度级别">
                        <Option value="初级">初级</Option>
                        <Option value="中级">中级</Option>
                        <Option value="高级">高级</Option>
                      </Select>
                    </Form.Item>
                  </Col>
                  
                  <Col span={8}>
                    <Form.Item name="metadata_language" label="授课语言">
                      <Select placeholder="选择授课语言">
                        <Option value="中文">中文</Option>
                        <Option value="英文">英文</Option>
                        <Option value="中英双语">中英双语</Option>
                      </Select>
                    </Form.Item>
                  </Col>
                  
                  <Col span={8}>
                    <Form.Item name="metadata_duration" label="课程时长">
                      <Input placeholder="例如：10周" />
                    </Form.Item>
                  </Col>
                </Row>

                <Row gutter={16}>
                  <Col span={12}>
                    <Form.Item name="metadata_instructor" label="授课教师">
                      <Input placeholder="授课教师姓名" />
                    </Form.Item>
                  </Col>
                  
                  <Col span={12}>
                    <Form.Item name="metadata_institution" label="开课机构">
                      <Input placeholder="开课机构名称" />
                    </Form.Item>
                  </Col>
                </Row>

                <Row gutter={16}>
                  <Col span={12}>
                    <Form.Item name="metadata_startDate" label="开课时间">
                      <DatePicker style={{ width: '100%' }} />
                    </Form.Item>
                  </Col>
                  
                  <Col span={12}>
                    <Form.Item name="metadata_endDate" label="结课时间">
                      <DatePicker style={{ width: '100%' }} />
                    </Form.Item>
                  </Col>
                </Row>

                <Row gutter={16}>
                  <Col span={6}>
                    <Form.Item name="metadata_enrolledCount" label="学习人数">
                      <InputNumber min={0} style={{ width: '100%' }} />
                    </Form.Item>
                  </Col>
                  
                  <Col span={6}>
                    <Form.Item name="metadata_rating" label="课程评分">
                      <InputNumber min={0} max={5} step={0.1} style={{ width: '100%' }} />
                    </Form.Item>
                  </Col>
                  
                  <Col span={6}>
                    <Form.Item name="metadata_reviewCount" label="评价数量">
                      <InputNumber min={0} style={{ width: '100%' }} />
                    </Form.Item>
                  </Col>
                  
                  <Col span={6}>
                    <Form.Item name="metadata_credit" label="学分">
                      <InputNumber min={0} style={{ width: '100%' }} />
                    </Form.Item>
                  </Col>
                </Row>

                {/* 图片上传部分 */}
                <div style={{ marginBottom: 16 }}>
                  <Form.Item name="metadata_imageUrl" label="课程封面">
                    <div style={{ display: 'flex', gap: 16, alignItems: 'center' }}>
                      <Input 
                        placeholder="封面图片URL，或上传本地图片" 
                        style={{ flex: 1 }}
                      />
                      <Upload
                        name="image"
                        accept="image/*"
                        beforeUpload={beforeUpload}
                        showUploadList={false}
                      >
                        <Button 
                          icon={<UploadOutlined />}
                          loading={uploading}
                        >
                          上传本地图片
                        </Button>
                      </Upload>
                    </div>
                  </Form.Item>
                  
                  {localImageUrl && (
                    <div style={{ marginTop: 8 }}>
                      <div style={{ 
                        width: 200, 
                        height: 120, 
                        border: '1px solid #d9d9d9',
                        borderRadius: 4,
                        overflow: 'hidden'
                      }}>
                        <img 
                          src={localImageUrl} 
                          alt="课程封面" 
                          style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                        />
                      </div>
                      <div style={{ marginTop: 4, fontSize: 12, color: '#999' }}>
                        已上传本地图片
                      </div>
                    </div>
                  )}
                </div>
              </>
            )}
          </div>

          {/* 高级选项 - 内容 */}
          <div style={{ marginBottom: 24 }}>
            <div style={{ 
              display: 'flex', 
              justifyContent: 'space-between', 
              alignItems: 'center',
              marginBottom: 16,
              cursor: 'pointer'
            }} onClick={() => setShowContent(!showContent)}>
              <h3 style={{ margin: 0 }}>课程内容</h3>
              {showContent ? <UpOutlined /> : <DownOutlined />}
            </div>
            
            {showContent && (
              <>
                <Form.Item name="content_overview" label="课程概述">
                  <TextArea rows={6} placeholder="课程详细概述" showCount maxLength={5000} />
                </Form.Item>

                <Form.Item name="content_syllabus" label="课程大纲">
                  <TextArea rows={8} placeholder="课程大纲内容" showCount maxLength={10000} />
                </Form.Item>

                <Row gutter={16}>
                  <Col span={12}>
                    <Form.Item name="content_requirements" label="先修要求">
                      <TextArea rows={4} placeholder="学习本课程需要的前置知识" />
                    </Form.Item>
                  </Col>
                  
                  <Col span={12}>
                    <Form.Item name="content_textbook" label="参考教材">
                      <TextArea rows={4} placeholder="参考教材信息" />
                    </Form.Item>
                  </Col>
                </Row>

                <Form.Item name="content_teachingMethod" label="教学方法">
                  <Input placeholder="教学方法描述" />
                </Form.Item>

                <Form.Item name="content_assessment" label="考核方式">
                  <Input placeholder="考核方式描述" />
                </Form.Item>
              </>
            )}
          </div>

          {/* 其他设置 */}
          <div style={{ marginBottom: 32 }}>
            <h3>其他设置</h3>
            <Row gutter={16}>
              <Col span={12}>
                <Form.Item name="searchKeywords" label="搜索关键词">
                  <Select
                    mode="tags"
                    placeholder="输入关键词后按回车"
                    style={{ width: '100%' }}
                    tokenSeparators={[',', '，', ';', '；']}
                  />
                </Form.Item>
              </Col>
              
              <Col span={6}>
                <Form.Item name="isActive" label="课程状态" valuePropName="checked">
                  <Switch checkedChildren="活跃" unCheckedChildren="停用" />
                </Form.Item>
              </Col>
              
              <Col span={6}>
                <Form.Item name="crawlStatus" label="爬取状态">
                  <Select>
                    <Option value="manual">手动创建</Option>
                    <Option value="completed">已完成</Option>
                    <Option value="pending">待处理</Option>
                  </Select>
                </Form.Item>
              </Col>
            </Row>
          </div>

          {/* 提交按钮 */}
          <div style={{ textAlign: 'center', marginTop: 40 }}>
            <Button 
              type="primary" 
              onClick={handleSubmit}
              loading={loading}
              icon={<SaveOutlined />}
              size="large"
              style={{ width: 200, height: 50 }}
            >
              {isEditMode ? '更新课程' : '创建课程'}
            </Button>
            
            <div style={{ marginTop: 16 }}>
              <Button 
                onClick={() => navigate('/courses')}
                style={{ marginLeft: 16 }}
              >
                取消
              </Button>
            </div>
          </div>
        </Form>
      </Card>
    </div>
  );
};

export default CourseForm;