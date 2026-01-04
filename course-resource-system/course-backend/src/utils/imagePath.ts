// utils/imagePath.ts - 简化版本
export function getCourseImageUrl(course: any): string {
  if (!course) return '';
  
  console.log('获取图片URL，课程:', course.title);
  console.log('coverImage:', course.coverImage);
  console.log('metadata.imageUrl:', course.metadata?.imageUrl);
  
  // 优先级 1: 本地已下载的图片
  if (course.coverImage?.downloaded === true && course.coverImage?.fileName) {
    const filename = encodeURIComponent(course.coverImage.fileName);
    const url = `http://localhost:5000/course_covers/${filename}`;
    console.log('使用本地图片:', url);
    return url;
  }
  
  // 优先级 2: 原始图片URL
  if (course.metadata?.imageUrl) {
    console.log('使用远程图片:', course.metadata.imageUrl);
    return course.metadata.imageUrl;
  }
  
  // 优先级 3: coverImage的URL
  if (course.coverImage?.url) {
    console.log('使用coverImage URL:', course.coverImage.url);
    return course.coverImage.url;
  }
  
  console.log('使用默认图片');
  return '/images/default-course.jpg';
}