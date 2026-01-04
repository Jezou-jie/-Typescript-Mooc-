const { exec } = require('child_process');
const fs = require('fs');
const path = require('path');

console.log('=== 系统修复脚本 ===\n');

async function checkDependencies() {
  console.log('1. 检查依赖...');
  
  return new Promise((resolve) => {
    exec('npm list', (error, stdout, stderr) => {
      if (error) {
        console.log('   ❌ npm依赖检查失败');
        resolve(false);
      } else {
        console.log('   ✅ npm依赖正常');
        resolve(true);
      }
    });
  });
}

async function checkEnvFile() {
  console.log('2. 检查环境变量文件...');
  
  const envPath = path.join(__dirname, '..', '..', '.env');
  const envExamplePath = path.join(__dirname, '..', '..', '.env.example');
  
  if (!fs.existsSync(envPath)) {
    console.log('   ⚠️  .env文件不存在');
    
    let envContent = '';
    if (fs.existsSync(envExamplePath)) {
      envContent = fs.readFileSync(envExamplePath, 'utf8');
      console.log('   从.env.example复制内容');
    } else {
      envContent = `PORT=5000
MONGODB_URI=mongodb://localhost:27017/course_resource
JWT_SECRET=course-resource-system-secret-key-2024
NODE_ENV=development
`;
      console.log('   创建默认.env内容');
    }
    
    fs.writeFileSync(envPath, envContent);
    console.log('   ✅ 已创建.env文件');
  } else {
    console.log('   ✅ .env文件已存在');
  }
  
  return true;
}

async function checkDatabase() {
  console.log('3. 检查数据库...');
  
  return new Promise((resolve) => {
    const { MongoClient } = require('mongodb');
    
    MongoClient.connect('mongodb://localhost:27017', { serverSelectionTimeoutMS: 3000 })
      .then(async (client) => {
        console.log('   ✅ MongoDB连接成功');
        
        const db = client.db('course_resource');
        const collections = await db.listCollections().toArray();
        
        console.log(`   数据库: ${db.databaseName}`);
        console.log(`   集合数: ${collections.length}`);
        
        if (collections.length === 0) {
          console.log('   ⚠️  数据库中没有集合');
          console.log('   将创建必要集合...');
          
          // 创建users集合
          await db.createCollection('users');
          console.log('     创建users集合');
          
          // 创建courses集合
          await db.createCollection('courses');
          console.log('     创建courses集合');
          
          // 创建comments集合
          await db.createCollection('comments');
          console.log('     创建comments集合');
        }
        
        await client.close();
        resolve(true);
      })
      .catch(error => {
        console.log('   ❌ MongoDB连接失败');
        console.log('     错误:', error.message);
        console.log('\n   请确保MongoDB服务已启动:');
        console.log('     Windows: mongod 或 net start MongoDB');
        console.log('     Linux/Mac: sudo systemctl start mongod');
        resolve(false);
      });
  });
}

async function checkBackend() {
  console.log('4. 检查后端服务...');
  
  return new Promise((resolve) => {
    exec('npm run dev --version', (error, stdout, stderr) => {
      if (error) {
        console.log('   ⚠️  无法检查后端服务');
        resolve(false);
      } else {
        console.log('   ✅ 后端脚本可运行');
        resolve(true);
      }
    });
  });
}

async function runAllChecks() {
  console.log('开始系统检查...\n');
  
  await checkEnvFile();
  const dbOk = await checkDatabase();
  
  if (!dbOk) {
    console.log('\n❌ 数据库检查失败，请先启动MongoDB');
    return;
  }
  
  await checkDependencies();
  await checkBackend();
  
  console.log('\n=== 检查完成 ===');
  console.log('\n下一步:');
  console.log('1. 创建管理员用户: node src/scripts/create-admin.js');
  console.log('2. 启动后端: npm run dev');
  console.log('3. 测试系统: node src/scripts/test-system.js');
  console.log('4. 启动前端: cd ../course-frontend && npm start');
}

runAllChecks().catch(error => {
  console.error('修复过程中出错:', error);
});