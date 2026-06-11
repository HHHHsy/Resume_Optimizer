import dynamic from "next/dynamic";

/**
 * 动态导入主页面内容组件，禁用 SSR
 * 原因：fileParser 依赖 pdfjs-dist，需要浏览器 API（self、Worker），
 * 不能在 Node.js 服务端环境中运行
 */
const HomeContent = dynamic(() => import("@/components/HomeContent"), {
  ssr: false,
  loading: () => (
    <main className="mx-auto flex min-h-screen max-w-7xl items-center justify-center px-4">
      <p className="text-gray-400">加载中…</p>
    </main>
  ),
});

/**
 * 主页面入口
 */
export default function Home() {
  return <HomeContent />;
}
