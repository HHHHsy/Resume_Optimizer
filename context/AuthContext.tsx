"use client";

import React, { createContext, useContext, useState, useCallback, useEffect, useRef } from "react";
import {
  login as apiLogin,
  register as apiRegister,
  sendOtp,
  restoreLoginState,
  clearLoginState,
  type AuthUser,
} from "@/utils/authService";

interface AuthContextValue {
  isLoggedIn: boolean;
  user: AuthUser | null;
  isPremium: boolean;
  showLoginModal: boolean;
  openLoginModal: () => void;
  closeLoginModal: () => void;
  login: (email: string, password: string) => Promise<void>;
  register: (email: string, password: string, otp: string) => Promise<void>;
  sendOtp: (email: string) => Promise<void>;
  logout: () => void;
  /** 登录成功后回调 */
  onLoginSuccessRef: React.MutableRefObject<(() => void) | null>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [user, setUser] = useState<AuthUser | null>(null);
  const [isPremium, setIsPremium] = useState(() => {
    if (typeof window === 'undefined') return false
    try {
      const raw = localStorage.getItem('ro_payment')
      return raw ? !!JSON.parse(raw).isPremium : false
    } catch { return false }
  });
  const [showLoginModal, setShowLoginModal] = useState(false);
  const onLoginSuccessRef = useRef<(() => void) | null>(null);

  // 初始化时恢复登录态
  useEffect(() => {
    const state = restoreLoginState();
    if (state) {
      setIsLoggedIn(true);
      setUser(state.user);
    }
  }, []);

  // isPremium 变化时同步到 localStorage
  useEffect(() => {
    if (typeof window === 'undefined') return
    if (isPremium) {
      localStorage.setItem('ro_payment', JSON.stringify({ isPremium: true }))
    }
  }, [isPremium])

  const login = useCallback(async (email: string, password: string) => {
    const result = await apiLogin(email, password);
    setIsLoggedIn(true);
    setUser(result.user);
    setIsPremium(result.isPremium);
    setShowLoginModal(false);
    onLoginSuccessRef.current?.();
  }, []);

  const register = useCallback(async (email: string, password: string, otp: string) => {
    await apiRegister(email, password, email.split('@')[0], otp);
  }, []);

  const handleSendOtp = useCallback(async (email: string) => {
    await sendOtp(email);
  }, []);

  const logout = useCallback(() => {
    clearLoginState();
    setIsLoggedIn(false);
    setUser(null);
    setIsPremium(false);
  }, []);

  const openLoginModal = useCallback(() => {
    setShowLoginModal(true);
  }, []);

  const closeLoginModal = useCallback(() => {
    setShowLoginModal(false);
    onLoginSuccessRef.current = null;
  }, []);

  return (
    <AuthContext.Provider
      value={{
        isLoggedIn,
        user,
        isPremium,
        showLoginModal,
        openLoginModal,
        closeLoginModal,
        login,
        register,
        sendOtp: handleSendOtp,
        logout,
        onLoginSuccessRef,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth 必须在 AuthProvider 内部使用");
  }
  return context;
}
