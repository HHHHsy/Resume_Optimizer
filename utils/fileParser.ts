import mammoth from "mammoth";
import * as pdfjsLib from "pdfjs-dist";

// 设置 pdf.js worker 路径（使用 CDN 版本，浏览器端可用）
pdfjsLib.GlobalWorkerOptions.workerSrc = `https://cdnjs.cloudflare.com/ajax/libs/pdf.js/${pdfjsLib.version}/pdf.worker.min.mjs`;

/**
 * 根据文件扩展名判断文件类型，调用对应的解析器提取文本内容
 *
 * @param file - 用户上传的 File 对象（.docx 或 .pdf）
 * @returns 提取出的纯文本字符串
 * @throws 文件类型不支持、文件为空或解析失败时抛出中文错误信息
 */
export async function parseFile(file: File): Promise<string> {
  // 基础校验：文件必须存在且有内容
  if (!file) {
    throw new Error("未检测到文件，请重新上传");
  }

  // 获取文件扩展名（统一转为小写，便于比较）
  const fileName = file.name.toLowerCase();
  const isDocx = fileName.endsWith(".docx");
  const isPdf = fileName.endsWith(".pdf");

  // 不支持的文件类型
  if (!isDocx && !isPdf) {
    throw new Error("不支持的文件格式，请上传 .docx 或 .pdf 文件");
  }

  // 将 File 对象读取为 ArrayBuffer，供后续解析器使用
  let arrayBuffer: ArrayBuffer;
  try {
    arrayBuffer = await file.arrayBuffer();
  } catch {
    throw new Error("文件读取失败，请重试");
  }

  // 文件内容为空
  if (arrayBuffer.byteLength === 0) {
    throw new Error("文件内容为空，请上传有效的文件");
  }

  // 根据文件类型分发到对应的解析器
  if (isDocx) {
    return parseDocx(arrayBuffer);
  } else {
    return parsePdf(arrayBuffer);
  }
}

/**
 * 使用 mammoth.js 解析 .docx 文件，提取原始文本
 *
 * @param arrayBuffer - 文件的 ArrayBuffer 数据
 * @returns 提取出的纯文本字符串
 */
async function parseDocx(arrayBuffer: ArrayBuffer): Promise<string> {
  try {
    const result = await mammoth.extractRawText({ arrayBuffer });
    return result.value;
  } catch {
    // mammoth 解析失败时，返回友好的中文提示
    throw new Error("文件解析失败，请检查文件格式");
  }
}

/**
 * 使用 pdfjs-dist（PDF.js）在浏览器端解析 .pdf 文件，提取文本内容
 *
 * pdfjs-dist 原生支持浏览器环境，无需 Node.js 依赖。
 * 逐页提取文本后拼接返回。
 *
 * @param arrayBuffer - 文件的 ArrayBuffer 数据
 * @returns 提取出的纯文本字符串
 */
async function parsePdf(arrayBuffer: ArrayBuffer): Promise<string> {
  try {
    // 使用 pdfjs-dist 加载 PDF 文档
    const pdf = await pdfjsLib.getDocument({ data: arrayBuffer }).promise;

    const textParts: string[] = [];

    // 逐页提取文本内容
    for (let i = 1; i <= pdf.numPages; i++) {
      const page = await pdf.getPage(i);
      const content = await page.getTextContent();
      const pageText = content.items
        .map((item) => {
          // pdfjs-dist 的 TextItem 类型包含 str 属性（文本内容）
          if ("str" in item) {
            return (item as { str: string }).str;
          }
          return "";
        })
        .join(" ");
      textParts.push(pageText);
    }

    return textParts.join("\n");
  } catch {
    // PDF 解析失败时，可能的原因包括文件损坏、加密、或纯图片扫描件
    throw new Error("文件解析失败，请检查文件格式");
  }
}
