"use client";

import { useState, useEffect } from "react";

/** 检测是否为移动端屏幕（基于 matchMedia） */
export function useIsMobile(breakpoint = 768) {
  // SSR 安全：初始值为 false，仅在客户端 useEffect 中更新
  const [isMobile, setIsMobile] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia(`(max-width: ${breakpoint - 1}px)`);
    setIsMobile(mq.matches);
    const handler = (e: MediaQueryListEvent) => setIsMobile(e.matches);
    mq.addEventListener("change", handler);
    return () => mq.removeEventListener("change", handler);
  }, [breakpoint]);

  return isMobile;
}
