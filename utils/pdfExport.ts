import html2pdf from "html2pdf.js";

/**
 * 将 HTML 元素导出为 PDF 文件
 *
 * @param element  - 要导出的 HTML 元素
 * @param filename - 导出的 PDF 文件名，默认为 "简历.pdf"
 * @returns Promise<void>
 */
export async function exportToPdf(
  element: HTMLElement,
  filename: string = "简历.pdf"
): Promise<void> {
  // 校验：预览区必须存在内容，否则抛出明确的中文错误
  if (!element) {
    throw new Error("预览区无内容，请先生成简历");
  }

  // 配置 html2pdf 选项
  const opt = {
    // 页边距：上、右、下、左，单位毫米（mm）
    margin: [10, 10, 10, 10] as [number, number, number, number],

    // 输出文件名
    filename: filename,

    // 图片设置：使用 JPEG 格式，质量 0.98 保证清晰度
    image: { type: "jpeg" as const, quality: 0.98 },

    // html2canvas 渲染配置
    html2canvas: {
      scale: 2, // 2 倍缩放，确保导出文字清晰锐利
      useCORS: true, // 允许加载跨域资源（如网络图片）
      letterRendering: true, // 优化字母渲染精度
    },

    // jsPDF 文档设置
    jsPDF: {
      unit: "mm" as const, // 单位：毫米
      format: "a4" as const, // 纸张大小：A4
      orientation: "portrait" as const, // 纸张方向：纵向
    },

    // 分页控制：避免在元素中间断页，同时支持 CSS 分页规则
    pagebreak: { mode: ["avoid-all", "css", "legacy"] as const },
  };

  // 执行导出流程：设置选项 → 指定源元素 → 保存为 PDF
  return html2pdf().set(opt).from(element).save();
}
