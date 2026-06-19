/** @type {import('next').NextConfig} */
const nextConfig = {
  output: "standalone",
  // 防止浏览器缓存 HTML 页面，确保始终获取最新版本
  // 注意：_next/static/ 下的 JS/CSS 由 Next.js 用内容哈希管理，不受此影响
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "Cache-Control", value: "no-cache, no-store, must-revalidate" },
          { key: "Pragma", value: "no-cache" },
          { key: "Expires", value: "0" },
        ],
      },
    ];
  },
  // 配置 webpack 忽略仅服务端可用的 Node.js 模块（pdfjs-dist 相关）
  webpack: (config) => {
    config.resolve.fallback = {
      ...config.resolve.fallback,
      fs: false,
      canvas: false,
    };
    return config;
  },
};

export default nextConfig;
