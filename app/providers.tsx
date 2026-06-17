"use client";

import { ThemeProvider } from "@/context/ThemeContext";
import { PaymentProvider } from "@/context/PaymentContext";

export default function Providers({ children }: { children: React.ReactNode }) {
  return (
    <ThemeProvider>
      <PaymentProvider>
        {children}
      </PaymentProvider>
    </ThemeProvider>
  );
}
