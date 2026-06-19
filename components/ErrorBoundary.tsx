"use client";

import React from "react";
import { AlertTriangle } from "lucide-react";

interface ErrorBoundaryProps {
  children: React.ReactNode;
  /** 自定义降级 UI */
  fallback?: React.ReactNode;
  /** 捕获错误时的回调 */
  onError?: (error: Error, errorInfo: React.ErrorInfo) => void;
}

interface ErrorBoundaryState {
  hasError: boolean;
  error: Error | null;
}

/** 错误边界组件：捕获子组件渲染错误，展示友好的降级界面 */
class ErrorBoundary extends React.Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, errorInfo: React.ErrorInfo) {
    this.props.onError?.(error, errorInfo);
  }

  /** 重置错误状态，重新渲染子组件 */
  handleReset = () => {
    this.setState({ hasError: false, error: null });
  };

  render() {
    if (this.state.hasError) {
      // 如果提供了自定义降级 UI，则优先使用
      if (this.props.fallback) {
        return this.props.fallback;
      }

      return (
        <div className="flex h-full w-full items-center justify-center bg-app-surface p-6">
          <div className="flex flex-col items-center gap-3 rounded-lg border border-theme-border bg-theme-accent-bg px-8 py-6 text-center">
            <AlertTriangle size={32} className="text-theme-accent" />
            <p className="text-sm font-medium text-theme-text">此区域出现了问题</p>
            <p className="text-xs text-theme-dim">请尝试重试，或刷新页面</p>
            <button
              onClick={this.handleReset}
              className="mt-1 rounded-md border border-theme-border bg-app-surface px-4 py-1.5 text-xs font-medium text-theme-accent transition-colors hover:bg-theme-accent-bg"
            >
              重试
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}

export default ErrorBoundary;
