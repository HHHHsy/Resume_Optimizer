"use client";

import React, { createContext, useContext, useState, useCallback, useEffect, useRef } from "react";
import { useAuth } from "./AuthContext";
import { bindOrder } from "@/utils/authService";

// ── 支付状态 ──
const LS_PAYMENT = "ro_payment";
const LS_USAGE = "ro_usage";
const FREE_LIMIT = 5; // 免费使用次数

interface PaymentState {
  isPremium: boolean;
  usageCount: number;
  showPaymentModal: boolean;
}

interface PaymentContextValue extends PaymentState {
  incrementUsage: () => boolean;
  unlockPremium: () => void;
  openPaymentModal: () => void;
  closePaymentModal: () => void;
  resetUsage: () => void;
  onLimitReachedRef: React.MutableRefObject<(() => void) | null>;
  /** 绑定支付订单到已登录用户 */
  bindOrderToUser: (orderId: string) => Promise<void>;
}

const PaymentContext = createContext<PaymentContextValue | null>(null);

function loadPayment(): { isPremium: boolean; usageCount: number } {
  if (typeof window === "undefined") return { isPremium: false, usageCount: 0 };
  try {
    const raw = localStorage.getItem(LS_PAYMENT);
    const parsed = raw ? JSON.parse(raw) : {};
    const rawUsage = localStorage.getItem(LS_USAGE);
    const usageCount = rawUsage ? parseInt(rawUsage, 10) || 0 : 0;
    return {
      isPremium: !!parsed.isPremium,
      usageCount,
    };
  } catch {
    return { isPremium: false, usageCount: 0 };
  }
}

function savePayment(isPremium: boolean) {
  if (typeof window === "undefined") return;
  localStorage.setItem(LS_PAYMENT, JSON.stringify({ isPremium }));
}

function saveUsage(count: number) {
  if (typeof window === "undefined") return;
  localStorage.setItem(LS_USAGE, String(count));
}

export function PaymentProvider({ children }: { children: React.ReactNode }) {
  const { isLoggedIn, isPremium: authIsPremium } = useAuth();

  const [isPremium, setIsPremium] = useState(() => {
    const data = loadPayment();
    return data.isPremium;
  });
  const [usageCount, setUsageCount] = useState(() => {
    const data = loadPayment();
    return data.usageCount;
  });
  const [showPaymentModal, setShowPaymentModal] = useState(false);
  const onLimitReachedRef = useRef<(() => void) | null>(null);

  // 登录后从 Auth 同步 isPremium
  useEffect(() => {
    if (isLoggedIn && authIsPremium && !isPremium) {
      setIsPremium(true);
      savePayment(true);
    }
  }, [isLoggedIn, authIsPremium, isPremium]);

  // 检查是否超出免费额度
  const checkAndShowPayment = useCallback(() => {
    if (!isPremium && usageCount >= FREE_LIMIT) {
      setShowPaymentModal(true);
    }
  }, [isPremium, usageCount]);

  useEffect(() => {
    checkAndShowPayment();
  }, [checkAndShowPayment]);

  /** 增加使用次数 */
  const incrementUsage = useCallback((): boolean => {
    if (isPremium) return true;
    const newCount = usageCount + 1;
    setUsageCount(newCount);
    saveUsage(newCount);
    if (newCount >= FREE_LIMIT) {
      setShowPaymentModal(true);
      onLimitReachedRef.current?.();
      return false;
    }
    return true;
  }, [isPremium, usageCount]);

  const unlockPremium = useCallback(() => {
    setIsPremium(true);
    savePayment(true);
    setShowPaymentModal(false);
  }, []);

  /** 将支付订单绑定到当前登录用户 */
  const bindOrderToUser = useCallback(async (orderId: string) => {
    const result = await bindOrder(orderId);
    if (result.isPremium) {
      setIsPremium(true);
      savePayment(true);
      setShowPaymentModal(false);
    }
  }, []);

  const openPaymentModal = useCallback(() => {
    setShowPaymentModal(true);
  }, []);

  const closePaymentModal = useCallback(() => {
    setShowPaymentModal(false);
  }, []);

  const resetUsage = useCallback(() => {
    setUsageCount(0);
    saveUsage(0);
  }, []);

  return (
    <PaymentContext.Provider
      value={{
        isPremium,
        usageCount,
        showPaymentModal,
        incrementUsage,
        unlockPremium,
        openPaymentModal,
        closePaymentModal,
        resetUsage,
        onLimitReachedRef,
        bindOrderToUser,
      }}
    >
      {children}
    </PaymentContext.Provider>
  );
}

export function usePayment() {
  const context = useContext(PaymentContext);
  if (!context) {
    throw new Error("usePayment 必须在 PaymentProvider 内部使用");
  }
  return context;
}
