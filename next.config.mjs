/** @type {import('next').NextConfig} */
const nextConfig = {
  output: "standalone",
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
