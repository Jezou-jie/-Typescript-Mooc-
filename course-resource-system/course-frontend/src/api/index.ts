import axios from 'axios';

const API_BASE_URL = 'http://localhost:5000/api';

const api = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
  timeout: 15000,
});

// 请求拦截器
api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('token');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
      console.log('🔑 请求携带Token:', token.substring(0, 20) + '...');
    } else {
      console.log('⚠️ 请求未携带Token');
    }
    return config;
  },
  (error) => {
    console.error('❌ 请求拦截器错误:', error);
    return Promise.reject(error);
  }
);

// 响应拦截器
api.interceptors.response.use(
  (response) => {
    console.log('✅ API响应成功:', {
      url: response.config.url,
      status: response.status,
      data: response.data
    });
    return response;
  },
  (error) => {
    console.error('❌ API错误:', {
      url: error.config?.url,
      status: error.response?.status,
      data: error.response?.data,
      message: error.message
    });
    
    // 处理401错误（未授权）
    if (error.response?.status === 401) {
      console.log('🔒 认证失败，清除本地存储');
      localStorage.removeItem('token');
      localStorage.removeItem('user');
      window.location.href = '/login';
    }
    
    return Promise.reject(error);
  }
);

// 认证API
export const authApi = {
  login: (credentials: { username: string; password: string }) => 
    api.post('/auth/login', credentials).then(res => res.data),
  register: (userData: any) => 
    api.post('/auth/register', userData).then(res => res.data),
  getProfile: () => 
    api.get('/auth/profile').then(res => res.data),
  updateProfile: (data: any) => 
    api.put('/auth/profile', data).then(res => res.data),
  changePassword: (data: any) => 
    api.put('/auth/change-password', data).then(res => res.data),
};

// 用户管理API
export const userApi = {
  getAll: (params?: any) => 
    api.get('/users', { params }).then(res => res.data),
  getStats: () => 
    api.get('/users/stats').then(res => res.data),
  getById: (id: string) => 
    api.get(`/users/${id}`).then(res => res.data),
  update: (id: string, data: any) => 
    api.put(`/users/${id}`, data).then(res => res.data),
  delete: (id: string) => 
    api.delete(`/users/${id}`).then(res => res.data),
  batchUpdate: (data: any) => 
    api.post('/users/batch/update', data).then(res => res.data),
  getCurrent: () => 
    api.get('/users/me').then(res => res.data),
};

// 课程API
export const courseApi = {
  getAll: async (params?: any) => {
    console.log('📡 请求课程列表，参数:', params);
    try {
      const response = await api.get('/courses', { params });
      console.log('📦 课程列表API响应:', {
        status: response.status,
        success: response.data?.success,
        courseCount: response.data?.data?.length || 0,
        total: response.data?.pagination?.total || 0
      });
      return response.data;
    } catch (error: any) {
      console.error('❌ 课程列表API错误:', {
        status: error.response?.status,
        data: error.response?.data,
        message: error.message
      });
      throw error;
    }
  },
  getById: (id: string) => 
    api.get(`/courses/${id}`).then(res => res.data),
  create: (data: any) => 
    api.post('/courses', data).then(res => res.data),
  update: (id: string, data: any) => 
    api.put(`/courses/${id}`, data).then(res => res.data),
  delete: (id: string) => 
    api.delete(`/courses/${id}`).then(res => res.data),
  search: (query: string) => 
    api.get(`/courses/search?q=${query}`).then(res => res.data),
  getPlatforms: () => 
    api.get('/courses/platforms').then(res => res.data),
  getCategories: () => 
    api.get('/courses/categories').then(res => res.data),
  getLevels: () => 
    api.get('/courses/levels').then(res => res.data),
  getInstitutions: () => 
    api.get('/courses/institutions').then(res => res.data),
  getStats: () => 
    api.get('/courses/stats/all').then(res => res.data),
};

// 评论API
export const commentApi = {
  getByCourse: (courseId: string, params?: any) => 
    api.get(`/comments/course/${courseId}`, { params }).then(res => res.data),
  getMyComments: (params?: any) => 
    api.get('/comments/my-comments', { params }).then(res => res.data),
  create: (data: any) => 
    api.post('/comments', data).then(res => res.data),
  update: (id: string, data: any) => 
    api.put(`/comments/${id}`, data).then(res => res.data),
  delete: (id: string) => 
    api.delete(`/comments/${id}`).then(res => res.data),
};

export default api;