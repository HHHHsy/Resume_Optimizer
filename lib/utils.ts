import { type ClassValue, clsx } from "clsx";
import { twMerge } from "tailwind-merge";

/**
 * 合并 Tailwind CSS 类名，自动处理冲突
 * 用于 shadcn/ui 组件样式合并
 */
export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}
