import React, { createContext, useCallback, useContext, useState } from 'react';
import { CheckCircle2, AlertCircle, Info, X } from 'lucide-react';

type ToastType = 'success' | 'error' | 'info';

interface ToastItem {
  id: string;
  message: string;
  type: ToastType;
}

interface ToastContextValue {
  showToast: (message: string, type?: ToastType) => void;
}

const ToastContext = createContext<ToastContextValue | null>(null);

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const removeToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const showToast = useCallback(
    (message: string, type: ToastType = 'success') => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      setToasts((prev) => [...prev.slice(-3), { id, message, type }]);
      setTimeout(() => removeToast(id), 4000);
    },
    [removeToast]
  );

  return (
    <ToastContext.Provider value={{ showToast }}>
      {children}
      <div
        aria-live="polite"
        className="fixed bottom-5 right-5 z-50 flex flex-col gap-2.5 max-w-sm w-full pointer-events-none px-4 sm:px-0"
      >
        {toasts.map((t) => (
          <div
            key={t.id}
            className={`pointer-events-auto flex items-start gap-3 px-4 py-3.5 rounded-lg border shadow-lg transition-all duration-200 ${
              t.type === 'error'
                ? 'bg-[#FDF2F0] border-[#D98276] text-[#7A2319]'
                : t.type === 'info'
                ? 'bg-[#FAF8F5] border-[#D6CFC5] text-[#1C1917]'
                : 'bg-[#1C1917] border-[#292524] text-[#FAF8F5]'
            }`}
          >
            {t.type === 'error' ? (
              <AlertCircle className="w-4 h-4 mt-0.5 shrink-0 text-[#B43C2A]" />
            ) : t.type === 'info' ? (
              <Info className="w-4 h-4 mt-0.5 shrink-0 text-[#B4532A]" />
            ) : (
              <CheckCircle2 className="w-4 h-4 mt-0.5 shrink-0 text-[#C59B27]" />
            )}
            <p className="text-sm leading-snug flex-1">{t.message}</p>
            <button
              type="button"
              onClick={() => removeToast(t.id)}
              className="opacity-70 hover:opacity-100 transition-opacity p-0.5"
              aria-label="Dismiss notification"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error('useToast must be used within ToastProvider');
  return ctx;
}
