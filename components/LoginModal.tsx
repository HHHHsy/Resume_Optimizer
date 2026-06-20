"use client";

import { useState, useRef } from "react";
import { useAuth } from "@/context/AuthContext";
import { X, Mail, Lock, LogIn, UserPlus } from "lucide-react";

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

type TabMode = "login" | "register";

export default function LoginModal() {
  const { showLoginModal, closeLoginModal, login, register, sendOtp } = useAuth();

  const [mode, setMode] = useState<TabMode>("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [otp, setOtp] = useState("");
  const [error, setError] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [otpCountdown, setOtpCountdown] = useState(0);
  const [otpSending, setOtpSending] = useState(false);
  const otpTimerRef = useRef<ReturnType<typeof setInterval>>();

  if (!showLoginModal) return null;

  const validateLogin = (): string | null => {
    if (!email.trim()) return "请输入邮箱";
    if (!EMAIL_REGEX.test(email.trim())) return "邮箱格式不正确";
    if (!password) return "请输入密码";
    if (password.length < 6 || password.length > 20) return "密码长度为 6-20 位";
    return null;
  };

  const validateRegister = (): string | null => {
    if (!email.trim()) return "请输入邮箱";
    if (!EMAIL_REGEX.test(email.trim())) return "邮箱格式不正确";
    if (!otp.trim()) return "请输入验证码";
    if (!password) return "请输入密码";
    if (password.length < 6 || password.length > 20) return "密码长度为 6-20 位";
    return null;
  };

  const handleSendOtp = async () => {
    if (otpCountdown > 0 || otpSending) return;
    if (!email.trim()) { setError("请先输入邮箱"); return; }
    if (!EMAIL_REGEX.test(email.trim())) { setError("邮箱格式不正确"); return; }
    setError("");
    setOtpSending(true);
    try {
      await sendOtp(email.trim());
      setOtpCountdown(60);
      otpTimerRef.current = setInterval(() => {
        setOtpCountdown((c) => {
          if (c <= 1) {
            clearInterval(otpTimerRef.current);
            return 0;
          }
          return c - 1;
        });
      }, 1000);
    } catch (err) {
      setError(err instanceof Error ? err.message : "验证码发送失败");
    } finally {
      setOtpSending(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setIsLoading(true);
    try {
      if (mode === "login") {
        const err = validateLogin();
        if (err) { setError(err); setIsLoading(false); return; }
        await login(email.trim(), password);
      } else {
        const err = validateRegister();
        if (err) { setError(err); setIsLoading(false); return; }
        await register(email.trim(), password, otp.trim());
        // 注册成功后自动登录
        await login(email.trim(), password);
      }
      setEmail("");
      setPassword("");
      setOtp("");
      setError("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "操作失败");
    } finally {
      setIsLoading(false);
    }
  };

  const handleClose = () => {
    setError("");
    setMode("login");
    setOtp("");
    if (otpTimerRef.current) clearInterval(otpTimerRef.current);
    setOtpCountdown(0);
    closeLoginModal();
  };

  const switchMode = (m: TabMode) => {
    setMode(m);
    setError("");
    setOtp("");
    if (otpTimerRef.current) clearInterval(otpTimerRef.current);
    setOtpCountdown(0);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center">
      <div
        className="absolute inset-0 bg-black/60 backdrop-blur-sm"
        onClick={handleClose}
      />

      <div className="relative z-10 w-full max-w-sm mx-4 bg-app-surface rounded-2xl border border-theme-border shadow-2xl animate-fade-slide-in">
        {/* 头部 */}
        <div className="flex items-center justify-between px-6 pt-6 pb-4">
          <div className="flex items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-theme-accent/20">
              {mode === "login" ? <LogIn size={16} className="text-theme-accent" /> : <UserPlus size={16} className="text-theme-accent" />}
            </div>
            <span className="text-lg font-semibold text-theme-text">
              {mode === "login" ? "登录账号" : "注册账号"}
            </span>
          </div>
          <button
            onClick={handleClose}
            className="rounded-lg p-1.5 text-theme-muted hover:bg-app-surface-alt hover:text-theme-text transition"
          >
            <X size={18} />
          </button>
        </div>

        {/* Tab 切换 */}
        <div className="px-6 mb-3">
          <div className="flex rounded-lg bg-app-surface-alt p-0.5">
            <button
              onClick={() => switchMode("login")}
              className={`flex-1 py-2 text-xs font-medium rounded-md transition ${
                mode === "login" ? "bg-app-surface text-theme-text shadow-sm" : "text-theme-muted"
              }`}
            >
              登录
            </button>
            <button
              onClick={() => switchMode("register")}
              className={`flex-1 py-2 text-xs font-medium rounded-md transition ${
                mode === "register" ? "bg-app-surface text-theme-text shadow-sm" : "text-theme-muted"
              }`}
            >
              注册
            </button>
          </div>
        </div>

        {/* 表单 */}
        <form onSubmit={handleSubmit} className="px-6 pb-6">
          <p className="text-xs text-theme-muted mb-4">
            {mode === "login"
              ? "登录后可使用支付功能，支付状态将与账号绑定"
              : "注册后可直接扫码支付，付费状态永久绑定账号"}
          </p>

          {/* 邮箱 */}
          <div className="mb-3">
            <label className="flex items-center gap-1.5 text-xs font-medium text-theme-text-secondary mb-1.5">
              <Mail size={12} />
              邮箱
            </label>
            <input
              type="email"
              value={email}
              onChange={(e) => { setEmail(e.target.value); setError(""); }}
              placeholder="请输入邮箱地址"
              autoComplete="email"
              className="w-full rounded-xl border border-theme-border bg-app-surface-alt px-3 py-2.5 text-sm text-theme-text placeholder:text-theme-dim outline-none transition focus:border-theme-accent focus:ring-1 focus:ring-theme-accent/30"
            />
          </div>

          {/* 验证码（仅注册） */}
          {mode === "register" && (
            <div className="mb-3">
              <label className="flex items-center gap-1.5 text-xs font-medium text-theme-text-secondary mb-1.5">
                验证码
              </label>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={otp}
                  onChange={(e) => { setOtp(e.target.value); setError(""); }}
                  placeholder="请输入验证码"
                  maxLength={6}
                  className="flex-1 rounded-xl border border-theme-border bg-app-surface-alt px-3 py-2.5 text-sm text-theme-text placeholder:text-theme-dim outline-none transition focus:border-theme-accent focus:ring-1 focus:ring-theme-accent/30"
                />
                <button
                  type="button"
                  onClick={handleSendOtp}
                  disabled={otpCountdown > 0 || otpSending}
                  className="rounded-xl bg-theme-accent/10 px-3 py-2.5 text-xs font-medium text-theme-accent hover:bg-theme-accent/20 transition disabled:opacity-50 disabled:cursor-not-allowed whitespace-nowrap"
                >
                  {otpSending ? "发送中…" : otpCountdown > 0 ? `${otpCountdown}s` : "获取验证码"}
                </button>
              </div>
            </div>
          )}

          {/* 密码 */}
          <div className="mb-4">
            <label className="flex items-center gap-1.5 text-xs font-medium text-theme-text-secondary mb-1.5">
              <Lock size={12} />
              {mode === "register" ? "设置密码" : "密码"}
            </label>
            <input
              type="password"
              value={password}
              onChange={(e) => { setPassword(e.target.value); setError(""); }}
              placeholder={mode === "register" ? "请设置密码（6-20位）" : "请输入密码"}
              autoComplete={mode === "login" ? "current-password" : "new-password"}
              className="w-full rounded-xl border border-theme-border bg-app-surface-alt px-3 py-2.5 text-sm text-theme-text placeholder:text-theme-dim outline-none transition focus:border-theme-accent focus:ring-1 focus:ring-theme-accent/30"
            />
          </div>

          {/* 错误提示 */}
          {error && (
            <div className="mb-3 rounded-lg bg-red-500/10 border border-red-500/20 px-3 py-2 text-xs text-red-500">
              {error}
            </div>
          )}

          {/* 提交按钮 */}
          <button
            type="submit"
            disabled={isLoading}
            className="w-full rounded-xl bg-theme-accent py-3 text-sm font-semibold text-white transition hover:opacity-90 disabled:opacity-60 disabled:cursor-not-allowed"
          >
            {isLoading ? (
              <span className="flex items-center justify-center gap-2">
                <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/30 border-t-white" />
                {mode === "login" ? "登录中…" : "注册中…"}
              </span>
            ) : mode === "login" ? (
              "登 录"
            ) : (
              "注 册"
            )}
          </button>
        </form>
      </div>
    </div>
  );
}
