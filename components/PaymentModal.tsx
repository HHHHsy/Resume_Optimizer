"use client";

import { useState, useMemo } from "react";
import { usePayment } from "@/context/PaymentContext";
import { X, Crown, Check, Sparkles, ScanLine } from "lucide-react";

/** 模拟 QR 码 — 含标准定位图案 + 伪随机数据区 */
function MockQRCode() {
  const size = 25;
  const cells = useMemo(() => {
    const grid: boolean[] = [];
    for (let i = 0; i < size; i++) {
      for (let j = 0; j < size; j++) {
        const isTopLeft = i < 7 && j < 7;
        const isTopRight = i < 7 && j >= size - 7;
        const isBottomLeft = i >= size - 7 && j < 7;

        if (isTopLeft || isTopRight || isBottomLeft) {
          const fi = isBottomLeft ? i - (size - 7) : i;
          const fj = isTopRight ? j - (size - 7) : j;
          const isOuter = fi === 0 || fi === 6 || fj === 0 || fj === 6;
          const isInner = fi >= 2 && fi <= 4 && fj >= 2 && fj <= 4;
          grid.push(isOuter || isInner);
        } else {
          grid.push(((i * 7 + j * 13 + i * j * 3) % 5) < 2);
        }
      }
    }
    return grid;
  }, []);

  const cellSize = 5;

  return (
    <div className="inline-flex bg-white p-3 rounded-lg shadow-inner">
      <svg width={size * cellSize} height={size * cellSize}>
        {cells.map((filled, idx) => {
          if (!filled) return null;
          const x = (idx % size) * cellSize;
          const y = Math.floor(idx / size) * cellSize;
          return <rect key={idx} x={x} y={y} width={cellSize} height={cellSize} fill="#111" />;
        })}
      </svg>
    </div>
  );
}

export default function PaymentModal() {
  const { showPaymentModal, closePaymentModal, unlockPremium, usageCount } = usePayment();
  const [isProcessing, setIsProcessing] = useState(false);

  if (!showPaymentModal) return null;

  const handlePay = async () => {
    setIsProcessing(true);
    // 模拟支付流程（实际项目接入微信支付 SDK 后替换）
    await new Promise((resolve) => setTimeout(resolve, 1500));
    unlockPremium();
    setIsProcessing(false);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center">
      {/* 遮罩 */}
      <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={closePaymentModal} />

      {/* 弹窗 */}
      <div className="relative z-10 w-full max-w-md mx-4 bg-app-surface rounded-2xl border border-theme-border shadow-2xl animate-fade-slide-in">
        {/* 头部 */}
        <div className="flex items-center justify-between px-6 pt-6 pb-4">
          <div className="flex items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-theme-accent/20">
              <Crown size={16} className="text-theme-accent" />
            </div>
            <span className="text-lg font-semibold text-theme-text">升级高级版</span>
          </div>
          <button
            onClick={closePaymentModal}
            className="rounded-lg p-1.5 text-theme-muted hover:bg-app-surface-alt hover:text-theme-text transition"
          >
            <X size={18} />
          </button>
        </div>

        {/* 内容 */}
        <div className="px-6 pb-2">
          {/* 额度提示 */}
          <div className="rounded-xl bg-theme-accent-bg border border-theme-accent/20 p-4 mb-4">
            <div className="flex items-start gap-3">
              <Sparkles size={16} className="text-theme-accent mt-0.5 flex-shrink-0" />
              <div>
                <p className="text-sm font-medium text-theme-text">
                  免费额度已用完 ({usageCount}/5 次)
                </p>
                <p className="text-xs text-theme-muted mt-1">
                  升级高级版，享受无限次 AI 简历优化服务
                </p>
              </div>
            </div>
          </div>

          {/* 微信支付二维码区域 */}
          <div className="flex flex-col items-center py-4 mb-3 rounded-xl bg-gradient-to-b from-[#07C160]/5 to-transparent border border-[#07C160]/15">
            <div className="flex items-center gap-1.5 mb-3">
              <svg viewBox="0 0 24 24" width="18" height="18" fill="#07C160">
                <path d="M8.691 2.188C3.891 2.188 0 5.476 0 9.53c0 2.212 1.17 4.203 3.002 5.55a.59.59 0 0 1 .213.665l-.39 1.48c-.019.07-.048.141-.048.213 0 .163.13.295.29.295a.326.326 0 0 0 .167-.054l1.903-1.114a.864.864 0 0 1 .717-.098 10.16 10.16 0 0 0 2.837.403c.276 0 .543-.027.811-.05a6.093 6.093 0 0 1-.253-1.726c0-3.573 3.388-6.494 7.593-6.494.192 0 .38.014.567.026C16.708 4.88 13.095 2.188 8.691 2.188zm-2.79 3.91a1.07 1.07 0 1 1 0 2.14 1.07 1.07 0 0 1 0-2.14zm5.618 0a1.07 1.07 0 1 1 0 2.14 1.07 1.07 0 0 1 0-2.14zM24 14.375c0-3.313-3.2-6.01-7.154-6.01-3.953 0-7.153 2.697-7.153 6.01 0 3.312 3.2 6.01 7.153 6.01.752 0 1.488-.096 2.18-.275a.713.713 0 0 1 .586.082l1.542.903a.254.254 0 0 0 .135.043.235.235 0 0 0 .236-.237c0-.058-.023-.115-.039-.172l-.315-1.2a.486.486 0 0 1 .174-.543C23.03 17.968 24 16.27 24 14.375zm-9.63-1.53a.88.88 0 1 1 0-1.758.88.88 0 0 1 0 1.759zm4.953 0a.88.88 0 1 1 0-1.758.88.88 0 0 1 0 1.759z" />
              </svg>
              <span className="text-sm font-semibold text-[#07C160]">微信支付</span>
            </div>
            <MockQRCode />
            <div className="flex items-center gap-1.5 mt-3 text-xs text-theme-muted">
              <ScanLine size={13} className="text-[#07C160]" />
              请使用微信扫描二维码完成支付
            </div>
            <div className="flex items-baseline gap-1 mt-2">
              <span className="text-sm text-theme-muted">¥</span>
              <span className="text-2xl font-bold text-theme-text">29.9</span>
              <span className="text-xs text-theme-muted">/ 永久</span>
            </div>
          </div>

          {/* 功能列表 */}
          <div className="space-y-2 mb-3">
            {[
              "无限次 AI 简历优化对话",
              "Word / PDF 文件解析上传",
              "简历 Diff 对比与逐条确认",
              "多版本简历管理与导出",
              "优先技术支持",
            ].map((feature) => (
              <div key={feature} className="flex items-center gap-2.5">
                <Check size={14} className="text-theme-success flex-shrink-0" />
                <span className="text-xs text-theme-text-secondary">{feature}</span>
              </div>
            ))}
          </div>
        </div>

        {/* 底部按钮 */}
        <div className="px-6 pb-6 space-y-2">
          <button
            onClick={handlePay}
            disabled={isProcessing}
            className="w-full rounded-xl bg-[#07C160] py-3 text-sm font-semibold text-white transition hover:bg-[#06AD56] disabled:opacity-60 disabled:cursor-not-allowed"
          >
            {isProcessing ? (
              <span className="flex items-center justify-center gap-2">
                <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/30 border-t-white" />
                验证支付中…
              </span>
            ) : (
              "我已完成支付"
            )}
          </button>
          <button
            onClick={closePaymentModal}
            className="w-full rounded-xl border border-theme-border py-2.5 text-xs font-medium text-theme-muted transition hover:bg-app-surface-alt"
          >
            稍后再说
          </button>
        </div>
      </div>
    </div>
  );
}
