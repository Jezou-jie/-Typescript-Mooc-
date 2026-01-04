// ============================================
// MOOC Edge爬虫 - 带封面图片提取功能版本
// ============================================
// 
// 🚀 功能说明：
// 1. 爬取课程列表和详细信息
// 2. 提取课程封面图片URL
// 3. 截图课程页面
// 4. 将封面图片与数据库信息关联存储
// 
// 如何启动：
// 1. 确保已安装依赖：npm install puppeteer-core mongoose typescript ts-node @types/node
// 2. 确保MongoDB已运行：mongodb://127.0.0.1:27017
// 3. 运行命令：
//    npx ts-node mooc-edge-crawler-with-cover.ts [页数]
//    例如：npx ts-node mooc-edge-crawler-with-cover.ts 66
// 
// ⚙️ 配置文件：
// - takeScreenshots: true/false 是否启用截图功能
// - saveCoverImages: true/false 是否保存封面图片到本地
// ============================================
import puppeteer, { Browser, Page } from 'puppeteer-core';
import mongoose from 'mongoose';
import * as fs from 'fs';
import * as path from 'path';
import * as https from 'https';
import * as http from 'http';

// 扩展数据库模型，添加封面图片字段
const CourseSchema = new mongoose.Schema({
  title: { type: String, required: true, index: true },
  description: { type: String },
  category: { type: String, index: true },
  subCategory: { type: String },
  platform: { type: String, default: '中国大学MOOC' },
  url: { type: String, unique: true, index: true },
  
  // 详细内容
  content: {
    overview: String,
    syllabus: String,
    requirements: String,
    teachingMethod: String,
    assessment: String,
    textbook: String
  },
  
  // 元数据
  metadata: {
    duration: String,
    level: { type: String, enum: ['初级', '中级', '高级', '专家'] },
    language: String,
    instructor: String,
    institution: String,
    startDate: Date,
    endDate: Date,
    credit: Number,
    enrolledCount: Number,
    rating: Number,
    reviewCount: Number,
    imageUrl: String,
    tags: [String],
    
    // 新增：封面图片相关字段
    coverImage: {
      url: String,           // 封面图片URL
      localPath: String,     // 本地保存路径
      fileName: String,      // 文件名
      size: Number,         // 文件大小
      width: Number,        // 图片宽度
      height: Number,       // 图片高度
      format: String,       // 图片格式
      downloaded: { type: Boolean, default: false } // 是否已下载
    }
  },
  
  // 新增：截图相关字段
  screenshots: {
    overview: String,
    full: String,
    syllabus: String,
    cover: String  // 封面图片单独截图
  },
  
  // 爬虫信息
  crawledAt: { type: Date, default: Date.now },
  lastCrawledAt: { type: Date, default: Date.now },
  crawlStatus: { type: String, enum: ['pending', 'processing', 'completed', 'failed', 'duplicate'], default: 'pending' },
  retryCount: { type: Number, default: 0 },
  
  // 原始数据（用于调试和扩展）
  rawData: { type: mongoose.Schema.Types.Mixed },
  
  // 系统字段
  createdAt: { type: Date, default: Date.now },
  updatedAt: { type: Date, default: Date.now },
  isActive: { type: Boolean, default: true },
  
  // 搜索字段
  searchKeywords: [String]
});

const Course = mongoose.model('Course', CourseSchema);

// 配置接口 - 添加封面图片相关配置
interface CrawlerConfig {
  startPage: number;
  endPage: number;
  maxConcurrent: number;
  requestDelay: number;
  timeout: number;
  batchSize: number;
  saveInterval: number;
  channelId: number;
  categoryId: string;
  orderBy: number;
  stats: number;
  pageSize: number;
  takeScreenshots: boolean;
  screenshotQuality: number;
  screenshotFullPage: boolean;
  saveCoverImages: boolean;      // 是否保存封面图片到本地
  coverImageDir: string;         // 封面图片保存目录
}

const defaultConfig: CrawlerConfig = {
  startPage: 1,
  endPage: 10,
  maxConcurrent: 1,
  requestDelay: 8000,
  timeout: 45000,
  batchSize: 10,
  saveInterval: 15000,
  channelId: 2001,
  categoryId: '-1',
  orderBy: 0,
  stats: 30,
  pageSize: 20,
  takeScreenshots: true,
  screenshotQuality: 80,
  screenshotFullPage: false,
  saveCoverImages: true,
  coverImageDir: 'course_covers'
};

class MOOCEdgeCrawler {
  private config: CrawlerConfig;
  private browser: Browser | null = null;
  private page: Page | null = null;
  private courseBuffer: any[] = [];
  private lastSaveTime: number = Date.now();
  private isSaving: boolean = false;
  private csrfKey: string = '';
  private cookies: any[] = [];
  private screenshotBaseDir: string = 'course_screenshots';
  
  // 爬虫状态
  private status = {
    totalPages: 0,
    completedPages: 0,
    totalCourses: 0,
    completedCourses: 0,
    failedCourses: 0,
    duplicateCourses: 0,
    downloadedCovers: 0,
    startTime: new Date(),
    estimatedTime: 0
  };

  constructor(config?: Partial<CrawlerConfig>) {
    this.config = { ...defaultConfig, ...config };
    this.status.totalPages = this.config.endPage - this.config.startPage + 1;
    
    // 创建封面图片目录
    if (this.config.saveCoverImages) {
      if (!fs.existsSync(this.config.coverImageDir)) {
        fs.mkdirSync(this.config.coverImageDir, { recursive: true });
        console.log(`📁 封面图片目录已创建: ${this.config.coverImageDir}`);
      }
    }
  }

  // 获取Edge浏览器路径
  private getEdgePath(): string {
    const edgePaths = [
      'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
      'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
      process.env.LOCALAPPDATA + '\\Microsoft\\Edge\\Application\\msedge.exe',
      'C:\\Program Files (x86)\\Microsoft\\Edge Beta\\Application\\msedge.exe',
      'C:\\Program Files\\Microsoft\\Edge Beta\\Application\\msedge.exe',
      'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe'
    ];
    
    for (const edgePath of edgePaths) {
      try {
        if (fs.existsSync(edgePath)) {
          console.log(`✅ 找到浏览器: ${edgePath}`);
          return edgePath;
        }
      } catch (e) {}
    }
    
    throw new Error('未找到Edge浏览器，请确保已安装Microsoft Edge并设置正确路径');
  }

  // 初始化浏览器
  async initBrowser(): Promise<void> {
    console.log('🚀 启动Microsoft Edge浏览器...');
    const edgePath = this.getEdgePath();
    
    try {
      const launchOptions: any = {
        executablePath: edgePath,
        headless: false,
        args: [
          '--no-sandbox',
          '--disable-setuid-sandbox',
          '--disable-dev-shm-usage',
          '--no-first-run',
          '--no-zygote',
          '--window-size=1920,1080',
          '--disable-blink-features=AutomationControlled',
          '--disable-web-security',
          '--disable-features=IsolateOrigins,site-per-process',
          '--user-agent=Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36 Edg/120.0.0.0'
        ],
        defaultViewport: { width: 1920, height: 1080 },
        timeout: 120000,
        ignoreHTTPSErrors: true
      };
      
      this.browser = await puppeteer.launch(launchOptions);
      this.page = await this.browser.newPage();
      
      // 设置请求拦截
      await this.page.setRequestInterception(true);
      this.page.on('request', (req) => {
        const url = req.url();
        const resourceType = req.resourceType();
        const allowedTypes = ['document', 'xhr', 'fetch', 'script', 'stylesheet', 'image', 'font'];
        
        if (allowedTypes.includes(resourceType) || 
            url.includes('icourse163.org') ||
            url.includes('nosdn.127.net') ||
            url.includes('edu-image.nosdn.127.net')) {
          req.continue();
        } else {
          req.abort();
        }
      });
      
      // 监听响应获取 csrfKey
      this.page.on('response', async (response) => {
        const url = response.url();
        if (url.includes('searchCourseCardByChannelAndCategoryId.rpc')) {
          try {
            const match = url.match(/csrfKey=([a-f0-9]+)/i);
            if (match && match[1]) {
              this.csrfKey = match[1];
              console.log(`🔑 从API URL获取csrfKey: ${this.csrfKey.substring(0, 8)}...`);
            }
          } catch (e) {
            console.error('提取csrfKey失败:', e);
          }
        }
      });
      
      // 访问测试页面
      console.log('🌐 访问测试页面...');
      await this.page.goto('https://www.icourse163.org/', {
        waitUntil: 'networkidle2',
        timeout: 30000
      });
      
      await this.sleep(3000);
      
      // 获取Cookie
      this.cookies = await this.page.cookies();
      const studySiCookie = this.cookies.find(c => c.name === 'NTESSTUDYSI');
      if (studySiCookie) {
        this.csrfKey = studySiCookie.value;
        console.log(`🔑 从Cookie获取csrfKey: ${this.csrfKey.substring(0, 8)}...`);
      }
      
      if (!this.csrfKey) {
        this.csrfKey = '8e91a8d7b6f5410385ac2a762cee7d82';
        console.log(`🔑 使用默认csrfKey: ${this.csrfKey.substring(0, 8)}...`);
      }
      
      console.log('✅ Edge浏览器启动成功');
    } catch (error: any) {
      console.error('❌ 浏览器启动失败:', error.message);
      throw error;
    }
  }

  // 关闭浏览器
  async closeBrowser(): Promise<void> {
    if (this.browser) {
      await this.browser.close();
      console.log('📴 浏览器已关闭');
    }
  }

  // 连接数据库
  async connectDatabase(): Promise<boolean> {
    try {
      await mongoose.connect('mongodb://127.0.0.1:27017/course_resource', {
        maxPoolSize: 20,
        minPoolSize: 5
      });
      console.log('✅ 数据库连接成功');
      return true;
    } catch (error) {
      console.error('❌ 数据库连接失败:', error);
      return false;
    }
  }

  // 直接API调用
  private async directApiCall(pageNum: number): Promise<any[]> {
    console.log(`🚀 直接API调用第 ${pageNum} 页...`);
    
    try {
      const apiUrl = `https://www.icourse163.org/web/j/mocSearchBean.searchCourseCardByChannelAndCategoryId.rpc`;
      const urlWithParams = `${apiUrl}?csrfKey=${this.csrfKey}`;
      
      const requestBodyParams = new URLSearchParams();
      const mocCourseQueryVoStr = JSON.stringify({
        categoryId: "-1",
        categoryChannelId: 2001,
        orderBy: this.config.orderBy,
        stats: 30,
        pageIndex: pageNum,
        pageSize: 20
      });
      requestBodyParams.append('mocCourseQueryVo', mocCourseQueryVoStr);
      
      const cookieString = this.cookies
        .map(cookie => `${cookie.name}=${cookie.value}`)
        .join('; ');
      
      const response = await fetch(urlWithParams, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8',
          'Accept': 'application/json',
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36 Edg/143.0.0.0',
          'Origin': 'https://www.icourse163.org',
          'Referer': 'https://www.icourse163.org/channel/2001.htm?cate=-1&subCate=-1',
          'Cookie': cookieString,
        },
        body: requestBodyParams.toString()
      });
      
      if (!response.ok) {
        throw new Error(`HTTP错误: ${response.status} ${response.statusText}`);
      }
      
      const result = await response.json();
      
      if (result.code === 0 && result.result?.list) {
        const courses = this.parseApiResponse(result.result);
        console.log(`✅ 直接API调用成功: 获取到 ${courses.length} 个课程`);
        return courses;
      } else {
        console.error(`❌ API返回错误: code=${result.code}, message=${result.message}`);
        return [];
      }
    } catch (error: any) {
      console.error('❌ 直接API调用失败:', error.message);
      return [];
    }
  }

  // 解析API响应
  private parseApiResponse(apiResult: any): any[] {
    const courses = [];
    
    if (!apiResult || !Array.isArray(apiResult.list)) {
      return courses;
    }
    
    for (const item of apiResult.list) {
      if (item.mocCourseBaseCardVo) {
        const courseInfo = item.mocCourseBaseCardVo;
        
        // 构建课程URL
        const schoolSN = courseInfo.schoolSN || 'UNKNOWN';
        const courseId = courseInfo.id;
        const courseUrl = `https://www.icourse163.org/course/${schoolSN}-${courseId}`;
        
        // 提取标签
        const tags = courseInfo.tags ? 
          courseInfo.tags.map((tag: any) => tag.name).filter(Boolean) : [];
        
        // 构建课程对象
        const course = {
          title: courseInfo.name || '未知课程',
          url: courseUrl,
          description: '',
          category: '国家精品',
          subCategory: '',
          platform: '中国大学MOOC',
          
          content: {
            overview: '',
            syllabus: '',
            requirements: '',
            teachingMethod: '',
            assessment: '',
            textbook: ''
          },
          
          metadata: {
            duration: '',
            level: '初级',
            language: '中文',
            instructor: courseInfo.teacherName || '',
            institution: courseInfo.schoolName || '',
            startDate: courseInfo.startTime ? new Date(courseInfo.startTime) : null,
            endDate: courseInfo.endTime ? new Date(courseInfo.endTime) : null,
            credit: 0,
            enrolledCount: courseInfo.enrollCount || 0,
            rating: 0,
            reviewCount: 0,
            imageUrl: courseInfo.bigPhoto || '',
            tags: tags,
            
            // 封面图片信息
            coverImage: {
              url: courseInfo.bigPhoto || '',  // 使用API返回的封面图片
              localPath: '',
              fileName: '',
              size: 0,
              width: 0,
              height: 0,
              format: '',
              downloaded: false
            }
          },
          
          screenshots: {
            overview: '',
            full: '',
            syllabus: '',
            cover: ''
          },
          
          crawledAt: new Date(),
          lastCrawledAt: new Date(),
          crawlStatus: 'processing',
          retryCount: 0,
          
          rawData: courseInfo,
          
          createdAt: new Date(),
          updatedAt: new Date(),
          isActive: true,
          
          searchKeywords: []
        };
        
        courses.push(course);
      }
    }
    
    return courses;
  }

  // 从课程页面提取封面图片
  private async extractCoverImageFromPage(): Promise<{
    url: string;
    width: number;
    height: number;
    elementInfo: any;
  } | null> {
    if (!this.page) return null;
    
    try {
      const coverData = await this.page.evaluate(() => {
        // 查找封面图片元素
        const coverSelectors = [
          '#j-courseImg img',
          '.course-cover img',
          '.course-img img',
          '.cover img',
          '.m-recimg img',
          'img[class*="cover"]',
          'img[class*="course"]',
          '.img[alt*="图片"]',
          '.img[alt*="cover"]',
          '.img[alt*="课程"]'
        ];
        
        for (const selector of coverSelectors) {
          const elements = document.querySelectorAll(selector);
          for (const element of Array.from(elements)) {
            const img = element as HTMLImageElement;
            if (img.src && img.src.includes('edu-image.nosdn.127.net') || 
                img.src.includes('nos.netease.com')) {
              // 获取图片尺寸
              const rect = img.getBoundingClientRect();
              return {
                url: img.src,
                width: rect.width,
                height: rect.height,
                elementInfo: {
                  tagName: img.tagName,
                  className: img.className,
                  id: img.id,
                  alt: img.alt,
                  naturalWidth: img.naturalWidth,
                  naturalHeight: img.naturalHeight,
                  currentSrc: img.currentSrc
                }
              };
            }
          }
        }
        
        return null;
      });
      
      return coverData;
    } catch (error) {
      console.error('❌ 提取封面图片失败:', error);
      return null;
    }
  }

  // 下载封面图片到本地
  private async downloadCoverImage(url: string, courseTitle: string): Promise<{
    localPath: string;
    fileName: string;
    size: number;
    width?: number;
    height?: number;
    format: string;
  } | null> {
    if (!this.config.saveCoverImages) {
      return null;
    }
    
    try {
      // 生成安全的文件名
      const safeTitle = courseTitle
        .replace(/[<>:"/\\|?*]/g, '_')
        .substring(0, 50)
        .trim();
      
      const timestamp = Date.now();
      const urlObj = new URL(url);
      const pathParts = urlObj.pathname.split('/');
      const originalName = pathParts[pathParts.length - 1];
      const extMatch = originalName.match(/\.(jpg|jpeg|png|gif|webp|bmp)/i);
      const extension = extMatch ? extMatch[1].toLowerCase() : 'jpg';
      
      const fileName = `${safeTitle}_${timestamp}.${extension}`;
      const filePath = path.join(this.config.coverImageDir, fileName);
      
      // 创建可写流
      const fileStream = fs.createWriteStream(filePath);
      
      return new Promise((resolve, reject) => {
        const protocol = url.startsWith('https') ? https : http;
        
        const request = protocol.get(url, (response) => {
          if (response.statusCode !== 200) {
            reject(new Error(`下载失败: HTTP ${response.statusCode}`));
            return;
          }
          
          const chunks: Buffer[] = [];
          response.on('data', (chunk: Buffer) => {
            chunks.push(chunk);
            fileStream.write(chunk);
          });
          
          response.on('end', () => {
            fileStream.end();
            const totalSize = chunks.reduce((sum, chunk) => sum + chunk.length, 0);
            
            resolve({
              localPath: filePath,
              fileName: fileName,
              size: totalSize,
              format: extension,
              width: 0,
              height: 0
            });
            
            this.status.downloadedCovers++;
            console.log(`💾 封面图片已保存: ${fileName} (${Math.round(totalSize / 1024)} KB)`);
          });
        });
        
        request.on('error', (error) => {
          fileStream.close();
          reject(error);
        });
        
        request.setTimeout(30000, () => {
          request.destroy();
          reject(new Error('下载超时'));
        });
      });
    } catch (error: any) {
      console.error(`❌ 下载封面图片失败 (${courseTitle}):`, error.message);
      return null;
    }
  }

  // 截图功能
  private async takeScreenshot(course: any, suffix: string = ''): Promise<string> {
    if (!this.page || !this.config.takeScreenshots) {
      return '';
    }
    
    try {
      const today = new Date().toISOString().split('T')[0];
      const screenshotDir = path.join(this.screenshotBaseDir, today);
      
      if (!fs.existsSync(screenshotDir)) {
        fs.mkdirSync(screenshotDir, { recursive: true });
      }
      
      const safeTitle = course.title
        .replace(/[<>:"/\\|?*]/g, '_')
        .substring(0, 50);
      
      const timestamp = Date.now();
      const filename = `${safeTitle}_${timestamp}${suffix ? '_' + suffix : ''}.png`;
      const filePath = path.join(screenshotDir, filename);
      
      const screenshotOptions: any = {
        path: filePath,
        fullPage: this.config.screenshotFullPage
      };
      
      await this.page.screenshot(screenshotOptions);
      return filePath;
    } catch (error: any) {
      console.error('❌ 截图失败:', error.message);
      return '';
    }
  }

  // 截取封面图片区域
  private async takeCoverScreenshot(course: any): Promise<string> {
    if (!this.page || !this.config.takeScreenshots) {
      return '';
    }
    
    try {
      // 查找封面图片元素
      const coverElement = await this.page.$('#j-courseImg img, .m-recimg img');
      if (!coverElement) {
        return '';
      }
      
      const today = new Date().toISOString().split('T')[0];
      const screenshotDir = path.join(this.screenshotBaseDir, today);
      
      if (!fs.existsSync(screenshotDir)) {
        fs.mkdirSync(screenshotDir, { recursive: true });
      }
      
      const safeTitle = course.title
        .replace(/[<>:"/\\|?*]/g, '_')
        .substring(0, 50);
      
      const timestamp = Date.now();
      const filename = `${safeTitle}_${timestamp}_cover.png`;
      const filePath = path.join(screenshotDir, filename);
      
      await coverElement.screenshot({
        path: filePath
      });
      
      console.log(`📸 封面截图已保存: ${filePath}`);
      return filePath;
    } catch (error: any) {
      console.error('❌ 封面截图失败:', error.message);
      return '';
    }
  }

  // 获取课程详情
  async fetchCourseDetail(course: any): Promise<any> {
    const shortTitle = course.title.length > 30 ? 
      course.title.substring(0, 30) + '...' : course.title;
    
    console.log(`🔍 获取课程详情: ${shortTitle}`);
    
    if (!this.page) {
      throw new Error('浏览器页面未初始化');
    }
    
    const maxRetries = 3;
    
    for (let attempt = 1; attempt <= maxRetries; attempt++) {
      try {
        console.log(`🌐 访问课程页面 (尝试 ${attempt}/${maxRetries}): ${course.url}`);
        
        await this.page.goto(course.url, {
          waitUntil: 'networkidle2',
          timeout: 25000
        });
        
        await this.sleep(3000);
        
        // 检查页面是否成功加载
        const pageTitle = await this.page.title();
        if (!pageTitle || pageTitle.includes('出错') || pageTitle.includes('Error')) {
          throw new Error(`页面标题异常: ${pageTitle}`);
        }
        
        // === 提取封面图片 ===
        console.log('🖼️  提取封面图片...');
        const coverImageData = await this.extractCoverImageFromPage();
        
        if (coverImageData) {
          console.log(`✅ 找到封面图片: ${coverImageData.url.substring(0, 80)}...`);
          
          // 更新封面图片URL
          course.metadata.coverImage.url = coverImageData.url;
          course.metadata.coverImage.width = coverImageData.width;
          course.metadata.coverImage.height = coverImageData.height;
          course.metadata.imageUrl = coverImageData.url; // 同时更新旧的imageUrl字段
          
          // 下载封面图片到本地
          if (this.config.saveCoverImages) {
            const downloadResult = await this.downloadCoverImage(
              coverImageData.url, 
              course.title
            );
            
            if (downloadResult) {
              course.metadata.coverImage.localPath = downloadResult.localPath;
              course.metadata.coverImage.fileName = downloadResult.fileName;
              course.metadata.coverImage.size = downloadResult.size;
              course.metadata.coverImage.format = downloadResult.format;
              course.metadata.coverImage.downloaded = true;
            }
          }
        } else {
          console.log('⚠️  未找到封面图片，使用API返回的图片');
        }
        
        // === 截图功能 ===
        if (this.config.takeScreenshots) {
          try {
            // 截取课程概述页
            const overviewScreenshot = await this.takeScreenshot(course, 'overview');
            if (overviewScreenshot) {
              course.screenshots.overview = overviewScreenshot;
            }
            
            // 截取封面区域
            const coverScreenshot = await this.takeCoverScreenshot(course);
            if (coverScreenshot) {
              course.screenshots.cover = coverScreenshot;
            }
            
            // 完整页面截图
            if (this.config.screenshotFullPage) {
              await this.sleep(1000);
              const fullScreenshot = await this.takeScreenshot(course, 'full');
              if (fullScreenshot) {
                course.screenshots.full = fullScreenshot;
              }
            }
          } catch (screenshotError: any) {
            console.error('❌ 截图过程出错:', screenshotError.message);
          }
        }
        
        // === 提取课程详细信息 ===
        const detail = await this.page.evaluate(() => {
          // 尝试多种选择器获取描述
          const selectors = [
            '.course-description',
            '.course-desc',
            '.description',
            '.summary',
            '.intro',
            '.m-cintro',
            '.f-richEditorText',
            '.text'
          ];
          
          let description = '';
          for (const selector of selectors) {
            const element = document.querySelector(selector);
            if (element && element.textContent && element.textContent.trim().length > 10) {
              description = element.textContent.trim();
              break;
            }
          }
          
          // 提取课时、学分等信息
          const infoElements = document.querySelectorAll('.m-info .info, .course-info .item, .stat-item, .course-banner-info li');
          let duration = '';
          let credit = 0;
          let level = '';
          
          infoElements.forEach(element => {
            const text = element.textContent || '';
            if (text.includes('学时') || text.includes('课时')) {
              const match = text.match(/\d+/);
              if (match) duration = match[0];
            }
            if (text.includes('学分')) {
              const match = text.match(/\d+(\.\d+)?/);
              if (match) credit = parseFloat(match[0]);
            }
            if (text.includes('难度') || text.includes('级别')) {
              if (text.includes('初级')) level = '初级';
              else if (text.includes('中级')) level = '中级';
              else if (text.includes('高级')) level = '高级';
            }
          });
          
          // 提取评分
          let rating = 0;
          const ratingElement = document.querySelector('.score, .rating, .star-rating, .u-score');
          if (ratingElement) {
            const ratingText = ratingElement.textContent || '';
            const match = ratingText.match(/\d+(\.\d+)?/);
            if (match) rating = parseFloat(match[0]);
          }
          
          // 提取标签
          const tagElements = document.querySelectorAll('.tag, .label, .course-tag, .u-tag');
          const tags: string[] = [];
          tagElements.forEach(element => {
            const tagText = element.textContent?.trim();
            if (tagText && tagText.length > 0) {
              tags.push(tagText);
            }
          });
          
          return { description, duration, credit, level, rating, tags };
        });
        
        // 更新课程信息
        course.description = detail.description;
        course.metadata.duration = detail.duration;
        course.metadata.credit = detail.credit;
        course.metadata.level = detail.level || course.metadata.level;
        course.metadata.rating = detail.rating || course.metadata.rating;
        course.metadata.tags = [...course.metadata.tags, ...detail.tags];
        course.content.overview = detail.description;
        course.crawlStatus = 'completed';
        course.lastCrawledAt = new Date();
        course.updatedAt = new Date();
        
        console.log(`✅ 课程详情获取完成: ${shortTitle}`);
        return course;
        
      } catch (error: any) {
        console.error(`❌ 获取课程详情失败 (${shortTitle}) 第 ${attempt} 次尝试:`, error.message);
        
        if (attempt < maxRetries) {
          const retryDelay = attempt * 3000;
          console.log(`⏳ ${retryDelay/1000} 秒后重试...`);
          await this.sleep(retryDelay);
        }
      }
    }
    
    // 所有重试都失败
    console.error(`❌ 获取课程详情完全失败 (${shortTitle})，保留基础信息`);
    course.crawlStatus = 'completed';
    course.lastCrawledAt = new Date();
    course.updatedAt = new Date();
    return course;
  }

  // 添加到缓冲区
  async addToBuffer(course: any): Promise<void> {
    this.courseBuffer.push(course);
    const now = Date.now();
    
    if (this.courseBuffer.length >= this.config.batchSize || 
        (now - this.lastSaveTime >= this.config.saveInterval && !this.isSaving)) {
      await this.saveBuffer();
    }
  }

  // 保存缓冲区
  async saveBuffer(): Promise<void> {
    if (this.isSaving || this.courseBuffer.length === 0) {
      return;
    }
    
    this.isSaving = true;
    const bufferToSave = [...this.courseBuffer];
    this.courseBuffer = [];
    
    console.log(`💾 保存 ${bufferToSave.length} 个课程...`);
    
    try {
      for (const course of bufferToSave) {
        try {
          // 生成搜索关键词
          const searchKeywords = this.generateKeywords(
            course.title, 
            course.description, 
            course.category
          );
          
          const courseWithKeywords = {
            ...course,
            searchKeywords
          };
          
          const existing = await Course.findOne({ url: course.url });
          
          if (existing) {
            // 更新现有记录，特别是封面图片信息
            await Course.updateOne(
              { _id: existing._id },
              { 
                $set: { 
                  ...courseWithKeywords,
                  updatedAt: new Date(),
                  crawlStatus: 'duplicate'
                }
              }
            );
            this.status.duplicateCourses++;
          } else {
            await Course.create(courseWithKeywords);
            this.status.completedCourses++;
          }
        } catch (error) {
          console.error('❌ 保存课程失败:', error);
          this.status.failedCourses++;
        }
      }
      
      this.lastSaveTime = Date.now();
      console.log(`✅ 保存完成`);
    } catch (error) {
      console.error('❌ 批量保存失败:', error);
      this.courseBuffer.push(...bufferToSave);
    } finally {
      this.isSaving = false;
    }
  }

  // 生成关键词
  private generateKeywords(title: string, description: string, category: string): string[] {
    const keywords = new Set<string>();
    
    // 标题中的中文词
    const chineseWords = title.match(/[\u4e00-\u9fa5]+/g) || [];
    chineseWords.forEach((word: string) => {
      if (word.length > 1) keywords.add(word);
    });
    
    // 添加分类
    if (category) keywords.add(category);
    
    // 常见学科关键词
    const subjects = ['计算机', '数学', '物理', '化学', '生物', '英语', '历史', 
                      '哲学', '经济', '管理', '法律', '医学', '工程', '艺术'];
    subjects.forEach(subject => {
      if (title.includes(subject) || description.includes(subject)) {
        keywords.add(subject);
      }
    });
    
    return Array.from(keywords).slice(0, 15);
  }

  // 处理页面
  async processPage(pageNum: number): Promise<void> {
    console.log(`\n📖 开始处理第 ${pageNum} 页`);
    
    // 获取课程列表
    const courses = await this.directApiCall(pageNum);
    this.status.totalCourses += courses.length;
    
    if (courses.length === 0) {
      console.log(`⚠️ 第 ${pageNum} 页未获取到课程，跳过`);
      this.status.completedPages++;
      return;
    }
    
    console.log(`✅ 第 ${pageNum} 页找到 ${courses.length} 个课程`);
    
    // 分批处理课程详情
    const batchSize = Math.min(this.config.maxConcurrent, 1);
    const batches = [];
    
    for (let i = 0; i < courses.length; i += batchSize) {
      batches.push(courses.slice(i, i + batchSize));
    }
    
    for (let batchIndex = 0; batchIndex < batches.length; batchIndex++) {
      const batch = batches[batchIndex];
      
      for (let i = 0; i < batch.length; i++) {
        const course = batch[i];
        
        // 批次内添加小延迟
        await this.sleep(i * 500);
        
        try {
          const detailedCourse = await this.fetchCourseDetail(course);
          await this.addToBuffer(detailedCourse);
          this.updateStatus();
        } catch (error) {
          console.error(`❌ 处理课程失败: ${course.title}`, error);
          this.status.failedCourses++;
        }
      }
      
      // 批次之间延迟
      if (batchIndex < batches.length - 1) {
        await this.sleep(this.config.requestDelay);
      }
    }
    
    this.status.completedPages++;
    console.log(`✅ 第 ${pageNum} 页处理完成`);
  }

  // 更新状态
  private updateStatus(): void {
    const elapsed = Date.now() - this.status.startTime.getTime();
    const completedRate = this.status.completedPages / this.status.totalPages;
    
    if (completedRate > 0) {
      const estimatedTotal = elapsed / completedRate;
      this.status.estimatedTime = estimatedTotal - elapsed;
    }
    
    // 每处理3个课程打印一次进度
    if (this.status.completedCourses % 3 === 0) {
      this.printProgress();
    }
  }

  // 打印进度
  private printProgress(): void {
    const elapsedMinutes = Math.floor((Date.now() - this.status.startTime.getTime()) / 60000);
    const estimatedMinutes = Math.floor(this.status.estimatedTime / 60000);
    
    console.log(`
📊 爬虫进度报告
================================
总页数: ${this.status.totalPages} | 已完成: ${this.status.completedPages}
总课程: ${this.status.totalCourses} | 已完成: ${this.status.completedCourses}
失败: ${this.status.failedCourses} | 重复: ${this.status.duplicateCourses}
下载封面: ${this.status.downloadedCovers} 个
已运行: ${elapsedMinutes} 分钟 | 预计剩余: ${estimatedMinutes} 分钟
缓冲区: ${this.courseBuffer.length} 个课程
================================
    `);
  }

  // 最终报告
  private printFinalReport(): void {
    const totalTime = Date.now() - this.status.startTime.getTime();
    const minutes = Math.floor(totalTime / 60000);
    const seconds = Math.floor((totalTime % 60000) / 1000);
    
    console.log(`
🎉 MOOC爬虫任务完成！
==============================
📊 最终统计
总页数: ${this.status.totalPages}
总课程数: ${this.status.totalCourses}
成功保存: ${this.status.completedCourses}
失败: ${this.status.failedCourses}
重复: ${this.status.duplicateCourses}
下载封面图片: ${this.status.downloadedCovers}
总耗时: ${minutes}分${seconds}秒
平均速度: ${(this.status.totalCourses / (totalTime / 60000)).toFixed(2)} 课程/分钟
==============================
💡 数据库信息:
数据库: course_resource
集合: courses
包含字段: 封面图片URL、本地路径、尺寸等
==============================
📸 截图信息:
截图目录: ${this.screenshotBaseDir}/
封面图片目录: ${this.config.coverImageDir}/
==============================
    `);
  }

  // 睡眠函数
  private sleep(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  // 主运行函数
  async run(): Promise<void> {
    console.log('🚀 MOOC Edge爬虫启动 - 带封面图片提取功能');
    console.log('==============================');
    
    // 检查目录
    if (this.config.takeScreenshots) {
      console.log('📸 截图功能已启用');
      if (!fs.existsSync(this.screenshotBaseDir)) {
        fs.mkdirSync(this.screenshotBaseDir, { recursive: true });
        console.log(`📁 截图目录已创建: ${this.screenshotBaseDir}`);
      }
    }
    
    if (this.config.saveCoverImages) {
      console.log('🖼️  封面图片下载功能已启用');
    }
    
    // 连接数据库
    const connected = await this.connectDatabase();
    if (!connected) {
      console.log('❌ 数据库连接失败，程序退出');
      return;
    }
    
    try {
      // 启动浏览器
      await this.initBrowser();
      
      if (!this.browser || !this.page) {
        console.log('❌ 浏览器初始化失败，程序退出');
        return;
      }
      
      // 处理每一页
      for (let page = this.config.startPage; page <= this.config.endPage; page++) {
        console.log(`\n📄 处理页面 ${page}/${this.config.endPage}`);
        await this.processPage(page);
        
        // 页间延迟
        if (page < this.config.endPage) {
          const delay = Math.max(this.config.requestDelay, 5000);
          console.log(`⏳ 页面间延迟 ${delay / 1000} 秒...`);
          await this.sleep(delay);
        }
        
        // 定期保存
        if (this.courseBuffer.length > 0) {
          await this.saveBuffer();
        }
      }
      
      // 保存剩余数据
      if (this.courseBuffer.length > 0) {
        await this.saveBuffer();
      }
      
      // 最终报告
      this.printFinalReport();
      
    } catch (error) {
      console.error('❌ 爬虫运行失败:', error);
    } finally {
      // 关闭浏览器
      await this.closeBrowser();
      
      // 断开数据库连接
      await mongoose.disconnect();
      console.log('📡 数据库连接已断开');
    }
  }
}

// 主函数
async function main() {
  console.log('🎓 MOOC Edge爬虫系统 - 带封面图片提取功能');
  console.log('==============================');
  
  // 命令行参数处理
  const args = process.argv.slice(2);
  const totalPages = args[0] ? parseInt(args[0]) : 10;
  
  // 配置
  const config: Partial<CrawlerConfig> = {
    startPage: 1,
    endPage: totalPages,
    maxConcurrent: 1,
    requestDelay: 8000,
    timeout: 45000,
    batchSize: 10,
    saveInterval: 15000,
    pageSize: 20,
    orderBy: 0,
    takeScreenshots: true,
    screenshotQuality: 80,
    screenshotFullPage: false,
    saveCoverImages: true,  // 启用封面图片下载
    coverImageDir: 'course_covers'  // 封面图片保存目录
  };
  
  console.log(`目标: 爬取 ${totalPages} 页`);
  console.log(`截图: ${config.takeScreenshots ? '已启用' : '未启用'}`);
  console.log(`封面图片下载: ${config.saveCoverImages ? '已启用' : '未启用'}`);
  if (config.saveCoverImages) {
    console.log(`封面图片目录: ${config.coverImageDir}`);
  }
  console.log(`并发: ${config.maxConcurrent}`);
  console.log(`延迟: ${config.requestDelay}毫秒\n`);
  
  const crawler = new MOOCEdgeCrawler(config);
  await crawler.run();
}

// 运行程序
if (require.main === module) {
  main().catch(error => {
    console.error('❌ 程序运行失败:', error);
    process.exit(1);
  });
}

export { MOOCEdgeCrawler };