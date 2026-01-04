const axios = require('axios');
const { MongoClient } = require('mongodb');

console.log('=== 系统测试（从src/scripts运行） ===\n');

async function testAPI() {
  console.log('1. 测试后端API...');
  
  try {
    const response = await axios.get('http://localhost:5000/api/health', {
      timeout: 5000
    });
    console.log('✅ 后端API正常运行');
    console.log('   状态:', response.data.status);
    console.log('   时间:', response.data.timestamp);
    return true;
  } catch (error) {
    console.log('❌ 后端API未运行');
    console.log('   错误:', error.message);
    console.log('   请运行: npm run dev');
    return false;
  }
}

async function testDatabase() {
  console.log('\n2. 测试MongoDB连接...');
  
  try {
    const uri = 'mongodb://localhost:27017';
    const client = new MongoClient(uri);
    
    await client.connect();
    console.log('✅ MongoDB连接成功');
    
    // 检查数据库
    const db = client.db('course_resource');
    const collections = await db.listCollections().toArray();
    
    console.log(`   数据库: ${db.databaseName}`);
    console.log(`   集合数: ${collections.length}`);
    
    if (collections.length > 0) {
      console.log('   集合列表:');
      collections.forEach(col => {
        console.log(`     - ${col.name}`);
      });
      
      // 检查users集合
      const users = db.collection('users');
      const userCount = await users.countDocuments();
      console.log(`   users文档数: ${userCount}`);
      
      if (userCount > 0) {
        const allUsers = await users.find().limit(3).toArray();
        console.log('   前3个用户:');
        allUsers.forEach(user => {
          console.log(`     - ${user.username} (${user.role})`);
        });
      }
      
      // 检查courses集合
      const courses = db.collection('courses');
      const courseCount = await courses.countDocuments();
      console.log(`   courses文档数: ${courseCount}`);
      
      if (courseCount > 0) {
        const allCourses = await courses.find().limit(3).toArray();
        console.log('   前3门课程:');
        allCourses.forEach(course => {
          console.log(`     - ${course.title} (${course.platform})`);
        });
      }
    }
    
    await client.close();
    return true;
  } catch (error) {
    console.log('❌ MongoDB连接失败');
    console.log('   错误:', error.message);
    console.log('   请确保MongoDB服务已启动:');
    console.log('   Windows: mongod 或 net start MongoDB');
    return false;
  }
}

async function testLogin() {
  console.log('\n3. 测试登录功能...');
  
  try {
    const response = await axios.post('http://localhost:5000/api/auth/login', {
      username: 'admin',
      password: 'admin123'
    }, {
      timeout: 5000
    });
    
    if (response.data.success) {
      const user = response.data.data.user;
      const token = response.data.data.token;
      
      console.log('✅ 登录成功');
      console.log(`   用户: ${user.username}`);
      console.log(`   角色: ${user.role}`);
      console.log(`   Token: ${token.substring(0, 30)}...`);
      
      return token;
    } else {
      console.log('❌ 登录失败:', response.data.message);
      return null;
    }
  } catch (error) {
    console.log('❌ 登录请求失败');
    if (error.response) {
      console.log('   状态码:', error.response.status);
      console.log('   错误信息:', error.response.data?.message || error.response.data);
    } else {
      console.log('   错误:', error.message);
    }
    return null;
  }
}

async function testCourses(token) {
  console.log('\n4. 测试课程接口...');
  
  if (!token) {
    console.log('⚠️  跳过课程测试（无token）');
    return;
  }
  
  try {
    const response = await axios.get('http://localhost:5000/api/courses', {
      headers: { Authorization: `Bearer ${token}` },
      timeout: 5000
    });
    
    if (response.data.success) {
      const courses = response.data.data;
      const total = response.data.pagination?.total || courses.length;
      
      console.log('✅ 获取课程成功');
      console.log(`   当前页课程数: ${courses.length}`);
      console.log(`   总课程数: ${total}`);
      
      if (courses.length > 0) {
        console.log('   前3门课程:');
        courses.slice(0, 3).forEach((course, i) => {
          console.log(`     ${i+1}. ${course.title}`);
          console.log(`       平台: ${course.platform}, 分类: ${course.category}`);
        });
      } else {
        console.log('   ⚠️  没有课程数据');
      }
    } else {
      console.log('❌ 获取课程失败:', response.data.message);
    }
  } catch (error) {
    console.log('❌ 课程请求失败');
    if (error.response) {
      console.log('   状态码:', error.response.status);
      console.log('   错误信息:', error.response.data?.message || error.response.data);
    } else {
      console.log('   错误:', error.message);
    }
  }
}

async function createTestData(token) {
  console.log('\n5. 创建测试数据...');
  
  if (!token) {
    console.log('⚠️  跳过创建测试数据（无token）');
    return;
  }
  
  try {
    // 先检查数据库中的课程数量
    const uri = 'mongodb://localhost:27017';
    const client = new MongoClient(uri);
    await client.connect();
    const db = client.db('course_resource');
    const coursesCollection = db.collection('courses');
    const courseCount = await coursesCollection.countDocuments();
    
    if (courseCount > 0) {
      console.log(`   数据库中已有 ${courseCount} 门课程`);
      await client.close();
      return;
    }
    
    await client.close();
    
    // 如果没有课程，创建测试数据
    console.log('   数据库中没有课程，尝试创建测试数据...');
    
    const testCourses = [
      {
        title: 'Python编程从入门到实践',
        description: '学习Python基础语法和编程思维',
        category: '编程',
        platform: '慕课网',
        url: 'https://www.imooc.com/course/python',
        content: {
          overview: '适合零基础学员的Python入门课程',
          syllabus: '变量、数据类型、控制流、函数、面向对象',
          requirements: '无需编程基础',
          teachingMethod: '视频教学+实战练习'
        },
        metadata: {
          duration: '12周',
          level: '初级',
          language: '中文',
          instructor: '张老师',
          institution: '清华大学'
        }
      },
      {
        title: '机器学习实战',
        description: '掌握机器学习核心算法与应用',
        category: '人工智能',
        platform: 'Coursera',
        url: 'https://www.coursera.org/machine-learning',
        content: {
          overview: '系统学习机器学习理论和实践',
          syllabus: '线性回归、逻辑回归、神经网络、SVM',
          requirements: 'Python基础，数学基础',
          teachingMethod: '视频+编程作业+论坛讨论'
        },
        metadata: {
          duration: '16周',
          level: '中级',
          language: '英文',
          instructor: 'Andrew Ng',
          institution: 'Stanford University'
        }
      }
    ];
    
    // 使用课程创建接口
    let createdCount = 0;
    for (const courseData of testCourses) {
      try {
        const response = await axios.post('http://localhost:5000/api/courses', courseData, {
          headers: { Authorization: `Bearer ${token}` },
          timeout: 5000
        });
        
        if (response.data.success) {
          console.log(`   ✅ 创建课程: ${courseData.title}`);
          createdCount++;
        }
      } catch (error) {
        console.log(`   ❌ 创建课程失败 ${courseData.title}:`, error.response?.data?.message || error.message);
      }
    }
    
    console.log(`   成功创建 ${createdCount} 门测试课程`);
    
  } catch (error) {
    console.log('   创建测试数据失败:', error.message);
  }
}

async function runAllTests() {
  console.log('开始系统测试...');
  
  const apiOk = await testAPI();
  if (!apiOk) return;
  
  const dbOk = await testDatabase();
  if (!dbOk) return;
  
  const token = await testLogin();
  await testCourses(token);
  await createTestData(token);
  
  console.log('\n=== 测试完成 ===');
  console.log('\n下一步:');
  console.log('1. 检查是否有错误信息');
  console.log('2. 如果没有课程数据，请登录后手动创建');
  console.log('3. 访问 http://localhost:3000 查看前端');
}

// 运行测试
runAllTests().catch(error => {
  console.error('测试过程中出错:', error);
  process.exit(1);
});