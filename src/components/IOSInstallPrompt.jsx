import React, { useState, useEffect } from 'react';
import { Share, PlusSquare, X, Bell } from 'lucide-react';
import { isIOS, isStandalone } from '../utils/notificationManager';
import { playGentleTap } from '../utils/audioUtils';

export default function IOSInstallPrompt({ isDarkMode }) {
  const [showPrompt, setShowPrompt] = useState(false);

  useEffect(() => {
    // Only show on iOS devices when NOT yet added to Home Screen
    const dismissed = localStorage.getItem('chene_ios_prompt_dismissed');
    if (isIOS() && !isStandalone() && !dismissed) {
      // Delay showing by 2 seconds so page loads smoothly
      const timer = setTimeout(() => setShowPrompt(true), 2000);
      return () => clearTimeout(timer);
    }
  }, []);

  const handleDismiss = () => {
    playGentleTap();
    setShowPrompt(false);
    localStorage.setItem('chene_ios_prompt_dismissed', 'true');
  };

  if (!showPrompt) return null;

  return (
    <div className="fixed bottom-24 sm:bottom-6 inset-x-3 sm:inset-x-auto sm:right-6 sm:max-w-md z-50 animate-in slide-in-from-bottom-4 duration-300 font-sans">
      <div className={`p-4 rounded-[24px] apple-glass-modal relative ${
        isDarkMode 
          ? 'text-[#faf8f5]' 
          : 'text-[#1f2421]'
      }`}>
        <button
          onClick={handleDismiss}
          className="absolute top-3 right-3 p-1 rounded-full text-[#736c5f] hover:text-[#1a3324] dark:hover:text-white cursor-pointer"
          title="Dismiss"
        >
          <X className="w-4 h-4" />
        </button>

        <div className="flex items-start gap-3 pr-6">
          <div className="p-2 rounded-xl bg-[#2d5a3f]/10 text-[#2d5a3f] dark:text-[#74c69d] shrink-0">
            <Bell className="w-5 h-5" />
          </div>

          <div className="space-y-1.5 text-xs">
            <h4 className="font-serif font-bold text-sm text-[#1a3324] dark:text-[#faf8f5]">
              Enable iPhone Watering Reminders
            </h4>
            <p className="text-[#635d51] dark:text-[#9ea39a] leading-relaxed">
              To receive push alerts on iOS, Apple requires adding Chène to your Home Screen:
            </p>

            <div className="pt-1 flex flex-col gap-1 text-[11px] font-medium text-[#2d5a3f] dark:text-[#74c69d]">
              <span className="flex items-center gap-1.5">
                1. Tap the Safari Share button <Share className="w-3.5 h-3.5 inline" />
              </span>
              <span className="flex items-center gap-1.5">
                2. Tap <PlusSquare className="w-3.5 h-3.5 inline" /> <strong>"Add to Home Screen"</strong>
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
