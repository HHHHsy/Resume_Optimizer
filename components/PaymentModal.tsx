"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import { usePayment } from "@/context/PaymentContext";
import { useAuth } from "@/context/AuthContext";
import { X, Crown, Check, Sparkles, ScanLine, RefreshCw, LogIn } from "lucide-react";
import { QRCodeSVG } from "qrcode.react";
import {
  createOrder,
  getPayCode,
  queryOrderStatus,
  PREMIUM_SERVICE,
} from "@/utils/payService";

type PayStep = "idle" | "needs_login" | "creating" | "ready" | "success" | "success_no_auth" | "error";

const POLL_INTERVAL = 2000; // 轮询间隔 2 秒

export default function PaymentModal() {
  const { showPaymentModal, closePaymentModal, unlockPremium, usageCount, bindOrderToUser } =
    usePayment();
  const { isLoggedIn, openLoginModal, onLoginSuccessRef } = useAuth();

  const [step, setStep] = useState<PayStep>("idle");
  const [codeUrl, setCodeUrl] = useState("");
  const [errorMsg, setErrorMsg] = useState("");
  const [isChecking, setIsChecking] = useState(false);
  const [isBinding, setIsBinding] = useState(false);

  const orderIdRef = useRef("");
  const pollingRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const mountedRef = useRef(true);

  // 组件卸载时清理
  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      stopPolling();
    };
  }, []);

  const stopPolling = () => {
    if (pollingRef.current) {
      clearInterval(pollingRef.current);
      pollingRef.current = null;
    }
  };

  // 轮询支付状态
  const handlePaymentSuccess = useCallback(async () => {
    if (isLoggedIn) {
      // 已登录：自动绑定订单
      setIsBinding(true);
      try {
        if (orderIdRef.current) {
          await bindOrderToUser(orderIdRef.current);
        }
      } catch {
        // 绑定失败降级为本地解锁
        unlockPremium();
      } finally {
        if (mountedRef.current) setIsBinding(false);
      }
    } else {
      // 未登录：提示登录以绑定
      setStep("success_no_auth");
    }
  }, [isLoggedIn, bindOrderToUser, unlockPremium]);

  const startPolling = useCallback(
    (oid: string) => {
      stopPolling();
      pollingRef.current = setInterval(async () => {
        try {
          const detail = await queryOrderStatus(oid);
          if (detail.status === "success" && mountedRef.current) {
            stopPolling();
            setStep("success");
            handlePaymentSuccess();
          }
        } catch {
          // 静默重试
        }
      }, POLL_INTERVAL);
    },
    [handlePaymentSuccess]
  );

  // 初始化支付流程：创建订单 → 获取二维码 → 开始轮询
  const initPayment = useCallback(async () => {
    setStep("creating");
    setErrorMsg("");
    setCodeUrl("");
    try {
      // 1. 创建订单
      const order = await createOrder({
        serviceId: PREMIUM_SERVICE.serviceId,
        serviceName: PREMIUM_SERVICE.serviceName,
        price: PREMIUM_SERVICE.price,
      });
      if (!mountedRef.current) return;
      orderIdRef.current = order.orderId;

      // 2. 获取支付二维码
      const payResult = await getPayCode(order.orderId);
      if (!mountedRef.current) return;
      setCodeUrl(payResult.codeUrl);
      setStep("ready");

      // 3. 开始轮询支付状态
      startPolling(order.orderId);
    } catch (err) {
      if (!mountedRef.current) return;
      setErrorMsg(err instanceof Error ? err.message : "支付初始化失败");
      setStep("error");
    }
  }, [startPolling]);

  // 弹窗打开时检查登录状态，未登录先引导登录，已登录自动初始化支付
  useEffect(() => {
    if (showPaymentModal && step === "idle") {
      if (!isLoggedIn) {
        // 未登录：引导用户登录
        setStep("needs_login");
        onLoginSuccessRef.current = () => {
          if (mountedRef.current) {
            initPayment();
          }
        };
        openLoginModal();
        return;
      }
      initPayment();
    }
    if (!showPaymentModal && step !== "idle") {
      // 弹窗关闭时重置状态
      stopPolling();
      setStep("idle");
      setCodeUrl("");
      setErrorMsg("");
      orderIdRef.current = "";
    }
  }, [showPaymentModal, step, initPayment, isLoggedIn, openLoginModal, onLoginSuccessRef]);

  // 手动检查支付状态
  const handleManualCheck = async () => {
    if (!orderIdRef.current || isChecking) return;
    setIsChecking(true);
    try {
      const detail = await queryOrderStatus(orderIdRef.current);
      if (detail.status === "success") {
        stopPolling();
        setStep("success");
        handlePaymentSuccess();
      }
    } catch {
      // ignore
    } finally {
      if (mountedRef.current) setIsChecking(false);
    }
  };

  const handleRetry = () => {
    stopPolling();
    setStep("idle");
    setTimeout(() => initPayment(), 0);
  };

  const handleClose = () => {
    stopPolling();
    closePaymentModal();
  };

  if (!showPaymentModal) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center">
      {/* 遮罩 */}
      <div
        className="absolute inset-0 bg-black/60 backdrop-blur-sm"
        onClick={handleClose}
      />

      {/* 弹窗 */}
      <div className="relative z-10 w-full max-w-md mx-4 bg-app-surface rounded-2xl border border-theme-border shadow-2xl animate-fade-slide-in">
        {/* 头部 */}
        <div className="flex items-center justify-between px-6 pt-6 pb-4">
          <div className="flex items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-theme-accent/20">
              <Crown size={16} className="text-theme-accent" />
            </div>
            <span className="text-lg font-semibold text-theme-text">
              升级高级版
            </span>
          </div>
          <button
            onClick={handleClose}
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
              <Sparkles
                size={16}
                className="text-theme-accent mt-0.5 flex-shrink-0"
              />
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
              <span className="text-sm font-semibold text-[#07C160]">
                微信支付
              </span>
            </div>

            {/* 二维码状态区域 */}
            {step === "idle" && (
              <div className="flex flex-col items-center justify-center w-[131px] h-[131px]">
                <span className="h-6 w-6 animate-spin rounded-full border-2 border-[#07C160]/30 border-t-[#07C160]" />
                <span className="text-xs text-theme-muted mt-2">
                  初始化中…
                </span>
              </div>
            )}

            {step === "needs_login" && (
              <div className="flex flex-col items-center justify-center w-[220px] py-3">
                <div className="flex h-9 w-9 items-center justify-center rounded-full bg-theme-accent/20 mb-2">
                  <LogIn size={18} className="text-theme-accent" />
                </div>
                <p className="text-sm font-medium text-theme-text mb-1">
                  请先登录
                </p>
                <p className="text-xs text-theme-muted mb-3 text-center">
                  支付前需要先登录账号
                </p>
                <button
                  onClick={() => {
                    onLoginSuccessRef.current = () => {
                      if (mountedRef.current) {
                        initPayment();
                      }
                    };
                    openLoginModal();
                  }}
                  className="flex items-center gap-1.5 rounded-lg bg-theme-accent px-4 py-2 text-xs font-semibold text-white hover:opacity-90 transition"
                >
                  <LogIn size={13} />
                  登录 / 注册
                </button>
              </div>
            )}

            {step === "creating" && (
              <div className="flex flex-col items-center justify-center w-[131px] h-[131px]">
                <span className="h-6 w-6 animate-spin rounded-full border-2 border-[#07C160]/30 border-t-[#07C160]" />
                <span className="text-xs text-theme-muted mt-2">
                  正在生成支付码…
                </span>
              </div>
            )}

            {step === "error" && (
              <div className="flex flex-col items-center justify-center w-[131px] h-[131px]">
                <span className="text-xs text-red-500 mb-2 text-center px-2">
                  {errorMsg}
                </span>
                <button
                  onClick={handleRetry}
                  className="flex items-center gap-1 text-xs text-[#07C160] hover:underline"
                >
                  <RefreshCw size={12} />
                  重新获取
                </button>
              </div>
            )}

            {step === "ready" && codeUrl && (
              <div className="inline-flex bg-white p-3 rounded-lg shadow-inner">
                <QRCodeSVG value={codeUrl} size={107} level="M" />
              </div>
            )}

            {step === "success" && (
              <div className="flex flex-col items-center justify-center w-[131px] h-[131px]">
                <Check size={36} className="text-[#07C160]" />
                <span className="text-sm font-medium text-[#07C160] mt-2">
                  支付成功
                </span>
              </div>
            )}

            {step === "success_no_auth" && (
              <div className="flex flex-col items-center justify-center w-[180px] py-2">
                <Check size={36} className="text-[#07C160] mb-2" />
                <span className="text-sm font-medium text-[#07C160] mb-1">
                  支付成功！
                </span>
                <p className="text-xs text-theme-muted mb-3 text-center">
                  登录账号以永久绑定高级版状态
                </p>
                <button
                  onClick={openLoginModal}
                  className="flex items-center gap-1.5 rounded-lg bg-theme-accent px-4 py-2 text-xs font-semibold text-white hover:opacity-90 transition"
                >
                  <LogIn size={13} />
                  登录 / 注册
                </button>
              </div>
            )}

            {(step !== "idle" && step !== "needs_login") && (
              <div className="flex items-center gap-1.5 mt-3 text-xs text-theme-muted">
                <ScanLine size={13} className="text-[#07C160]" />
                请使用微信扫描二维码完成支付
              </div>
            )}
            {(step !== "idle" && step !== "needs_login") && (
              <div className="flex items-baseline gap-1 mt-2">
                <span className="text-sm text-theme-muted">¥</span>
                <span className="text-2xl font-bold text-theme-text">{PREMIUM_SERVICE.price}</span>
                <span className="text-xs text-theme-muted">/月</span>
              </div>
            )}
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
                <Check
                  size={14}
                  className="text-theme-success flex-shrink-0"
                />
                <span className="text-xs text-theme-text-secondary">
                  {feature}
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* 底部按钮 */}
        <div className="px-6 pb-6 space-y-2">
          {(step === "success" || step === "success_no_auth") && isBinding && (
            <div className="w-full rounded-xl bg-[#07C160]/10 py-3 text-center">
              <span className="flex items-center justify-center gap-2 text-sm text-[#07C160]">
                <span className="h-4 w-4 animate-spin rounded-full border-2 border-[#07C160]/30 border-t-[#07C160]" />
                绑定订单中…
              </span>
            </div>
          )}
          {step === "ready" && (
            <button
              onClick={handleManualCheck}
              disabled={isChecking}
              className="w-full rounded-xl bg-[#07C160] py-3 text-sm font-semibold text-white transition hover:bg-[#06AD56] disabled:opacity-60 disabled:cursor-not-allowed"
            >
              {isChecking ? (
                <span className="flex items-center justify-center gap-2">
                  <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/30 border-t-white" />
                  查询支付结果…
                </span>
              ) : (
                "我已完成支付"
              )}
            </button>
          )}
          <button
            onClick={handleClose}
            className="w-full rounded-xl border border-theme-border py-2.5 text-xs font-medium text-theme-muted transition hover:bg-app-surface-alt"
          >
            稍后再说
          </button>
        </div>
      </div>
    </div>
  );
}
