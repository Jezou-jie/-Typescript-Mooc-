// course-frontend/src/pages/UserManagement.tsx
import React, { useState, useEffect } from 'react';
import {
  Table,
  Button,
  Card,
  Space,
  Modal,
  message,
  Pagination,
  Input,
  Tag,
  Avatar,
  Tooltip,
  Dropdown,
  Menu,
  Form,
  Select,
  Row,
  Col,
  Badge,
  Popconfirm
} from 'antd';
import {
  SearchOutlined,
  EditOutlined,
  DeleteOutlined,
  UserOutlined,
  TeamOutlined,
  ReloadOutlined,
  FilterOutlined,
  MoreOutlined,
  EyeOutlined,
  MailOutlined,
  CalendarOutlined,
  LockOutlined,
  UnlockOutlined
} from '@ant-design/icons';
import { Link, useNavigate } from 'react-router-dom';
import api from '../api';

const { Search } = Input;
const { Option } = Select;

interface User {
  _id: string;
  username: string;
  email: string;
  role: 'admin' | 'user';
  avatar: string;
  createdAt: string;
  updatedAt: string;
}

const UserManagement: React.FC = () => {
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(false);
  const [searchText, setSearchText] = useState('');
  const [roleFilter, setRoleFilter] = useState<string>();
  const [currentUser, setCurrentUser] = useState<any>(null);
  const [pagination, setPagination] = useState({
    current: 1,
    pageSize: 10,
    total: 0,
  });
  const [deleteModalVisible, setDeleteModalVisible] = useState(false);
  const [editModalVisible, setEditModalVisible] = useState(false);
  const [selectedUser, setSelectedUser] = useState<User | null>(null);
  const [editForm] = Form.useForm();
  const [batchModalVisible, setBatchModalVisible] = useState(false);
  const [selectedRowKeys, setSelectedRowKeys] = useState<React.Key[]>([]);
  const navigate = useNavigate();

  // 加载当前用户信息
  useEffect(() => {
    const userStr = localStorage.getItem('user');
    if (userStr) {
      try {
        const userData = JSON.parse(userStr);
        if (userData.role !== 'admin') {
          message.error('需要管理员权限');
          navigate('/courses');
          return;
        }
        setCurrentUser(userData);
      } catch (error) {
        console.error('解析用户信息失败:', error);
        navigate('/login');
      }
    } else {
      navigate('/login');
    }
  }, [navigate]);

  // 获取用户列表
  const fetchUsers = async (params?: any) => {
    setLoading(true);
    try {
      const response = await api.get('/users', {
        params: {
          page: params?.current || pagination.current,
          limit: params?.pageSize || pagination.pageSize,
          search: searchText || undefined,
          role: roleFilter,
          excludeCurrent: true
        }
      });
      
      setUsers(response.data.data || []);
      setPagination({
        ...pagination,
        current: response.data.pagination?.page || 1,
        total: response.data.pagination?.total || 0,
      });
    } catch (error) {
      message.error('加载用户列表失败');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (currentUser?.role === 'admin') {
      fetchUsers();
    }
  }, [currentUser]);

  const handleSearch = () => {
    setPagination({ ...pagination, current: 1 });
    fetchUsers({ current: 1 });
  };

  const handleReset = () => {
    setSearchText('');
    setRoleFilter(undefined);
    setSelectedRowKeys([]);
    setPagination({ ...pagination, current: 1 });
    fetchUsers({ current: 1 });
  };

  // 删除用户
  const handleDelete = async () => {
    if (!selectedUser) return;
    
    try {
      await api.delete(`/users/${selectedUser._id}`);
      message.success('用户删除成功');
      setDeleteModalVisible(false);
      fetchUsers();
    } catch (error: any) {
      if (error.response?.status === 400) {
        message.error('不能删除自己的账户');
      } else {
        message.error('删除失败');
      }
    }
  };

  // 更新用户角色
  const handleUpdateRole = async (userId: string, newRole: string) => {
    try {
      await api.put(`/users/${userId}`, { role: newRole });
      message.success('用户角色更新成功');
      fetchUsers();
    } catch (error) {
      message.error('更新失败');
    }
  };

  // 批量更新角色
  const handleBatchUpdate = async (values: any) => {
    if (selectedRowKeys.length === 0) {
      message.warning('请先选择用户');
      return;
    }
    
    try {
      await api.post('/users/batch/update', {
        ids: selectedRowKeys,
        role: values.role
      });
      message.success(`成功更新 ${selectedRowKeys.length} 个用户的角色`);
      setBatchModalVisible(false);
      setSelectedRowKeys([]);
      fetchUsers();
    } catch (error) {
      message.error('批量更新失败');
    }
  };

  // 用户操作菜单
  const getActionMenu = (record: User) => (
    <Menu>
      <Menu.Item key="view" onClick={() => navigate(`/users/${record._id}`)}>
        <EyeOutlined /> 查看详情
      </Menu.Item>
      <Menu.Item key="edit" onClick={() => handleEdit(record)}>
        <EditOutlined /> 编辑信息
      </Menu.Item>
      <Menu.Item 
        key="role" 
        onClick={() => handleUpdateRole(
          record._id, 
          record.role === 'admin' ? 'user' : 'admin'
        )}
      >
        {record.role === 'admin' ? <LockOutlined /> : <UnlockOutlined />}
        {record.role === 'admin' ? '设为普通用户' : '设为管理员'}
      </Menu.Item>
      <Menu.Divider />
      <Menu.Item 
        key="delete" 
        danger
        onClick={() => {
          setSelectedUser(record);
          setDeleteModalVisible(true);
        }}
      >
        <DeleteOutlined /> 删除用户
      </Menu.Item>
    </Menu>
  );

  // 编辑用户
  const handleEdit = (user: User) => {
    setSelectedUser(user);
    editForm.setFieldsValue({
      username: user.username,
      email: user.email,
      role: user.role
    });
    setEditModalVisible(true);
  };

  const handleEditSubmit = async (values: any) => {
    if (!selectedUser) return;
    
    try {
      await api.put(`/users/${selectedUser._id}`, values);
      message.success('用户信息更新成功');
      setEditModalVisible(false);
      fetchUsers();
    } catch (error) {
      message.error('更新失败');
    }
  };

  const columns = [
    {
      title: '用户',
      dataIndex: 'username',
      key: 'username',
      render: (text: string, record: User) => (
        <div style={{ display: 'flex', alignItems: 'center' }}>
          <Avatar 
            size="small" 
            icon={<UserOutlined />}
            src={record.avatar}
            style={{ 
              marginRight: 8,
              backgroundColor: record.role === 'admin' ? '#1890ff' : '#52c41a'
            }}
          />
          <div>
            <div style={{ fontWeight: 500 }}>{text}</div>
            <div style={{ fontSize: '12px', color: '#666' }}>
              <MailOutlined /> {record.email}
            </div>
          </div>
        </div>
      ),
    },
    {
      title: '角色',
      dataIndex: 'role',
      key: 'role',
      render: (role: string) => (
        <Tag color={role === 'admin' ? 'red' : 'blue'}>
          {role === 'admin' ? '管理员' : '普通用户'}
        </Tag>
      ),
    },
    {
      title: '注册时间',
      dataIndex: 'createdAt',
      key: 'createdAt',
      render: (date: string) => (
        <div>
          <CalendarOutlined style={{ marginRight: 4 }} />
          {new Date(date).toLocaleDateString()}
        </div>
      ),
    },
    {
      title: '状态',
      key: 'status',
      render: () => (
        <Badge status="success" text="正常" />
      ),
    },
    {
      title: '操作',
      key: 'action',
      width: 100,
      render: (_: any, record: User) => (
        <Space>
          <Tooltip title="设为管理员">
            <Button
              type={record.role === 'user' ? 'primary' : 'default'}
              size="small"
              onClick={() => handleUpdateRole(record._id, 'admin')}
              disabled={record.role === 'admin'}
            >
              <UserOutlined />
            </Button>
          </Tooltip>
          <Tooltip title="设为普通用户">
            <Button
              type={record.role === 'admin' ? 'primary' : 'default'}
              size="small"
              onClick={() => handleUpdateRole(record._id, 'user')}
              disabled={record.role === 'user'}
            >
              <TeamOutlined />
            </Button>
          </Tooltip>
          <Dropdown overlay={getActionMenu(record)} trigger={['click']}>
            <Button type="text" icon={<MoreOutlined />} />
          </Dropdown>
        </Space>
      ),
    },
  ];

  // 行选择配置
  const rowSelection = {
    selectedRowKeys,
    onChange: (keys: React.Key[]) => {
      setSelectedRowKeys(keys);
    },
  };

  return (
    <div>
      <Card 
        title={
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <div>
              <TeamOutlined style={{ marginRight: 8 }} />
              <span style={{ fontSize: '18px', fontWeight: 'bold' }}>用户管理</span>
              <span style={{ fontSize: '12px', color: '#999', marginLeft: 8 }}>
                共 {pagination.total} 个用户
              </span>
            </div>
            <Space>
              {selectedRowKeys.length > 0 && (
                <Button 
                  type="primary"
                  onClick={() => setBatchModalVisible(true)}
                >
                  批量操作 ({selectedRowKeys.length})
                </Button>
              )}
              <Link to="/courses">
                <Button>返回课程</Button>
              </Link>
            </Space>
          </div>
        }
      >
        <div style={{ marginBottom: 16 }}>
          <Row gutter={16}>
            <Col span={8}>
              <Search
                placeholder="搜索用户名或邮箱"
                value={searchText}
                onChange={(e) => setSearchText(e.target.value)}
                onSearch={handleSearch}
                enterButton={<SearchOutlined />}
                allowClear
              />
            </Col>
            <Col span={4}>
              <Select
                placeholder="选择角色"
                value={roleFilter}
                onChange={setRoleFilter}
                style={{ width: '100%' }}
                allowClear
              >
                <Option value="admin">管理员</Option>
                <Option value="user">普通用户</Option>
              </Select>
            </Col>
            <Col span={12}>
              <Space>
                <Button 
                  type="primary" 
                  onClick={handleSearch}
                  icon={<FilterOutlined />}
                >
                  筛选
                </Button>
                <Button 
                  onClick={handleReset}
                  icon={<ReloadOutlined />}
                >
                  重置
                </Button>
              </Space>
            </Col>
          </Row>
        </div>

        <Table
          columns={columns}
          dataSource={users}
          rowKey="_id"
          rowSelection={rowSelection}
          loading={loading}
          pagination={false}
          locale={{ emptyText: '暂无用户数据' }}
        />

        <div style={{ marginTop: 16, textAlign: 'right' }}>
          <Pagination
            current={pagination.current}
            pageSize={pagination.pageSize}
            total={pagination.total}
            onChange={(page, pageSize) => {
              setPagination({ ...pagination, current: page, pageSize });
              fetchUsers({ current: page, pageSize });
            }}
            showSizeChanger
            showTotal={(total) => `共 ${total} 条记录`}
            pageSizeOptions={['10', '20', '50', '100']}
          />
        </div>
      </Card>

      {/* 删除确认模态框 */}
      <Modal
        title="确认删除用户"
        open={deleteModalVisible}
        onOk={handleDelete}
        onCancel={() => setDeleteModalVisible(false)}
        okText="删除"
        cancelText="取消"
        okButtonProps={{ danger: true }}
      >
        <p>确定要删除用户 "{selectedUser?.username}" 吗？</p>
        <p style={{ color: '#ff4d4f' }}>
          此操作将永久删除该用户的所有数据，无法恢复！
        </p>
      </Modal>

      {/* 编辑用户模态框 */}
      <Modal
        title="编辑用户信息"
        open={editModalVisible}
        onOk={() => editForm.submit()}
        onCancel={() => setEditModalVisible(false)}
        okText="保存"
        cancelText="取消"
      >
        <Form
          form={editForm}
          layout="vertical"
          onFinish={handleEditSubmit}
        >
          <Form.Item
            name="username"
            label="用户名"
            rules={[{ required: true, message: '请输入用户名' }]}
          >
            <Input placeholder="请输入用户名" />
          </Form.Item>
          <Form.Item
            name="email"
            label="邮箱"
            rules={[
              { required: true, message: '请输入邮箱' },
              { type: 'email', message: '请输入有效的邮箱地址' }
            ]}
          >
            <Input placeholder="请输入邮箱" />
          </Form.Item>
          <Form.Item
            name="role"
            label="角色"
            rules={[{ required: true, message: '请选择角色' }]}
          >
            <Select placeholder="请选择角色">
              <Option value="admin">管理员</Option>
              <Option value="user">普通用户</Option>
            </Select>
          </Form.Item>
        </Form>
      </Modal>

      {/* 批量操作模态框 */}
      <Modal
        title="批量更新用户角色"
        open={batchModalVisible}
        onOk={() => editForm.submit()}
        onCancel={() => setBatchModalVisible(false)}
        okText="确定"
        cancelText="取消"
      >
        <Form
          form={editForm}
          layout="vertical"
          onFinish={handleBatchUpdate}
          initialValues={{ role: 'user' }}
        >
          <p>已选择 {selectedRowKeys.length} 个用户</p>
          <Form.Item
            name="role"
            label="设置为角色"
            rules={[{ required: true, message: '请选择角色' }]}
          >
            <Select placeholder="请选择角色">
              <Option value="admin">管理员</Option>
              <Option value="user">普通用户</Option>
            </Select>
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
};

export default UserManagement;