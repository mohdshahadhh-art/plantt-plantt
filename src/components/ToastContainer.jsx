import React from 'react';
import { AlertTriangle, CheckCircle, Droplets, X } from 'lucide-react';

export default function ToastContainer({ toasts, onDismiss, onAction }) {
  if (!toasts || toasts.length === 0) return null;

  return (
    <aside
      aria-label="Notifications"
      className="fixed bottom-6 right-6 z-50 flex flex-col gap-3 max-w-md w-full pointer-events-none px-4 sm:px-0 font-sans"
    >
      {toasts.map((toast) => {
        const isWarning = toast.type === 'warning';
        return (
          <div
            key={toast.id}
            role="status"
            className={`pointer-events-auto flex items-start gap-3.5 p-4 rounded-2xl border shadow-xl backdrop-blur-md transition-all duration-300 animate-in slide-in-from-bottom-5 ${
              isWarning
                ? 'bg-[#fffaf5] text-[#242622] border-[#c2410c]/30 shadow-[#c2410c]/5'
                : 'bg-white dark:bg-[#1a221c] text-[#242622] dark:text-[#faf8f5] border-[#2d5a3f]/30 shadow-[#2d5a3f]/10'
            }`}
          >
            <div className={`p-2 rounded-full shrink-0 ${
              isWarning ? 'bg-[#c2410c]/10 text-[#c2410c]' : 'bg-[#2d5a3f]/10 text-[#2d5a3f] dark:text-[#74c69d]'
            }`}>
              {isWarning ? <AlertTriangle className="w-4 h-4" /> : <Droplets className="w-4 h-4" />}
            </div>

            <div className="flex-1 min-w-0">
              <h4 className="text-sm font-semibold tracking-tight">{toast.title}</h4>
              <p className="text-xs text-[#736c5f] dark:text-[#9ea39a] mt-0.5 line-clamp-2">{toast.message}</p>

              {toast.plantId && toast.activity && onAction && (
                <div className="mt-2.5 flex items-center gap-2">
                  <button
                    onClick={() => {
                      onAction(toast.plantId, toast.activity);
                      onDismiss(toast.id);
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-1 text-xs font-semibold rounded-full bg-[#2d5a3f] text-[#faf8f5] hover:bg-[#234731] transition-colors cursor-pointer"
                  >
                    <CheckCircle className="w-3.5 h-3.5" />
                    <span className="capitalize">Mark {toast.activity} Done</span>
                  </button>
                </div>
              )}
            </div>

            <button
              onClick={() => onDismiss(toast.id)}
              className="text-[#9a9488] hover:text-[#242622] dark:hover:text-white p-1 transition-colors cursor-pointer"
              title="Dismiss"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        );
      })}
    </aside>
  );
}
