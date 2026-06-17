"use client";

import { useState } from "react";
import { usePayment } from "@/context/PaymentContext";
import { X, Crown, Check, Sparkles } from "lucide-react";

export default function PaymentModal() {
  const { showPaymentModal, closePaymentModal, unlockPremium, usageCount } = usePayment();
  const [isProcessing, setIsProcessing] = useState(false);

  if (!showPaymentModal) return null;

  const handlePay = async () => {
    setIsProcessing(true);
    // 模拟支付流程（实际项目可接入微信/支付宝支付SDK）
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
          <div className="rounded-xl bg-theme-accent-bg border border-theme-accent/20 p-4 mb-4">
            <div className="flex items-start gap-3">
              <Sparkles size={16} className="text-theme-accent mt-0.5 flex-shrink-0" />
              <div>
                <p className="text-sm font-medium text-theme-text">
                  免费额度已用完 ({usageCount}/{usageCount}+ 次)
                </p>
                <p className="text-xs text-theme-muted mt-1">
                  升级高级版，享受无限次 AI 简历优化服务
                </p>
              </div>
            </div>
          </div>

          {/* 功能列表 */}
          <div className="space-y-2.5 mb-4">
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

          {/* 价格 */}
          <div className="text-center mb-5">
            <div className="flex items-baseline justify-center gap-1">
              <span className="text-sm text-theme-muted">¥</span>
              <span className="text-3xl font-bold text-theme-text">29.9</span>
              <span className="text-sm text-theme-muted">/ 永久</span>
            </div>
            <p className="text-[11px] text-theme-dim mt-1">一次购买，永久使用，无额外费用</p>
          </div>
        </div>

        {/* 按钮 */}
        <div className="px-6 pb-6 space-y-2">
          <button
            onClick={handlePay}
            disabled={isProcessing}
            className="w-full rounded-xl bg-theme-accent py-3 text-sm font-semibold text-white transition hover:bg-theme-accent-hover disabled:opacity-60 disabled:cursor-not-allowed"
          >
            {isProcessing ? (
              <span className="flex items-center justify-center gap-2">
                <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/30 border-t-white" />
                处理中…
              </span>
            ) : (
              "立即支付 ¥29.9"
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
