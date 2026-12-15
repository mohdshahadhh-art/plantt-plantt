import React, { useState } from 'react';
import { 
  X, 
  Bell, 
  Volume2, 
  VolumeX, 
  Snowflake, 
  Download, 
  Upload, 
  RotateCcw, 
  Check, 
  Play,
  Globe,
  RefreshCw,
  LogOut,
  Smartphone
} from 'lucide-react';
import { 
  getNotificationPermission, 
  requestNotificationPermission, 
  sendTestNotification,
  isIOS,
  isStandalone
} from '../utils/notificationManager';
import { playWaterSound, playNotificationSound, playSuccessSound, playGentleTap } from '../utils/audioUtils';
import { exportUserData, importUserData, resetToDemoData } from '../utils/storage';
import { signInWithGoogle } from '../utils/googleAuth';

export default function SettingsModal({
  isOpen,
  onClose,
  settings,
  onUpdateSettings,
  onRestoreData,
  currentOperator,
  onUserUpdate,
  onLogout,
  cloudSyncStatus = 'synced',
  onTriggerSync,
  onOpenNotificationSettings
}) {
  const [permission, setPermission] = useState(getNotificationPermission());
  const [testStatus, setTestStatus] = useState(null);
  const [importStatus, setImportStatus] = useState(null);
  const [isSyncingManual, setIsSyncingManual] = useState(false);

  if (!isOpen) return null;

  const handleRequestPermission = async () => {
    playGentleTap();
    const res = await requestNotificationPermission();
    setPermission(res);
  };

  const handleSendTestNotification = async () => {
    playWaterSound();
    setTestStatus('Sending test notification...');
    const result = await sendTestNotification();
    setTestStatus(result.reason);
    setTimeout(() => setTestStatus(null), 5000);
  };

  const handleManualSync = async () => {
    playWaterSound();
    setIsSyncingManual(true);
    if (onTriggerSync) {
      await onTriggerSync();
    }
    setTimeout(() => {
      setIsSyncingManual(false);
      playSuccessSound();
    }, 600);
  };

  const handleGoogleConnect = async () => {
    playWaterSound();
    try {
      const user = await signInWithGoogle(currentOperator?.email);
      playSuccessSound();
      if (onUserUpdate) onUserUpdate(user);
    } catch (err) {
      console.warn('Google connect failed:', err);
    }
  };

  const handleFileUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const currentUserId = currentOperator?.email || currentOperator?.id;
    const reader = new FileReader();
    reader.onload = (event) => {
      const content = event.target?.result;
      if (typeof content === 'string') {
        const res = importUserData(content, currentUserId);
        if (res.success) {
          setImportStatus(`Successfully restored ${res.count} plants.`);
          if (onRestoreData) onRestoreData();
        } else {
          setImportStatus(`Import error: ${res.error}`);
        }
      }
    };
    reader.readAsText(file);
  };

  const handleResetData = () => {
    if (confirm('Are you sure you want to restore default botanical demo plants? Your custom entries will be replaced.')) {
      playGentleTap();
      const currentUserId = currentOperator?.email || currentOperator?.id;
      resetToDemoData(currentUserId);
      if (onRestoreData) onRestoreData();
      onClose();
    }
  };

  const isIOSDevice = isIOS();
  const isInstalledPWA = isStandalone();

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/45 backdrop-blur-md font-sans animate-in fade-in duration-200">
      <div 
        className="apple-glass-modal rounded-[28px] w-full max-w-xl max-h-[90vh] overflow-y-auto text-[#1f2421] dark:text-[#faf8f5] flex flex-col relative"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="p-4 sm:p-6 border-b border-black/5 dark:border-white/10 flex items-center justify-between sticky top-0 apple-glass-elevated z-10 rounded-t-[28px]">
          <div>
            <h2 className="text-xl sm:text-2xl font-serif font-bold text-[#1a3324] dark:text-[#faf8f5]">
              Settings & Cloud Preferences
            </h2>
            <p className="text-xs text-[#736c5f] dark:text-[#9ea39a] mt-0.5">
              Manage Google account, device synchronization, and notification channels
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-full border border-[#ded8cc] dark:border-[#2a342d] hover:border-[#2d5a3f] text-[#736c5f] hover:text-[#1a3324] transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-4 sm:p-6 space-y-5 flex-1 text-xs">
          
          {/* SECTION 1: Google Account & Cloud Sync Status */}
          <div className="p-4 rounded-2xl border border-[#2d5a3f]/20 bg-[#f4f8f5] dark:bg-[#141b16] space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <img
                  src={currentOperator?.picture || '/default-avatar.jpg'}
                  onError={(e) => { e.currentTarget.src = '/default-avatar.jpg'; }}
                  alt="Profile"
                  className="w-10 h-10 rounded-full border border-[#2d5a3f]/30 object-cover shadow-xs"
                />
                <div>
                  <div className="flex items-center gap-1.5">
                    <h4 className="font-semibold text-sm text-[#1a3324] dark:text-[#faf8f5]">
                      {currentOperator?.name || 'Curator'}
                    </h4>
                    {currentOperator?.authProvider === 'google' && (
                      <span className="px-1.5 py-0.2 rounded-full bg-blue-100 dark:bg-blue-950 text-blue-700 dark:text-blue-300 text-[10px] font-bold">
                        Google Verified
                      </span>
                    )}
                  </div>
                  <p className="text-[#635d51] dark:text-[#9ea39a] text-xs">
                    {currentOperator?.email || 'guest@chene.com'}
                  </p>
                </div>
              </div>

              {onLogout && (
                <button
                  onClick={() => {
                    playGentleTap();
                    onLogout();
                    onClose();
                  }}
                  className="px-3 py-1.5 rounded-full border border-[#ded8cc] dark:border-[#2a342d] hover:border-rose-400 text-rose-600 font-medium text-xs flex items-center gap-1 cursor-pointer transition-colors"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span>Sign Out</span>
                </button>
              )}
            </div>

            {/* Cloud Sync State */}
            <div className="p-3 rounded-xl bg-white dark:bg-[#18201a] border border-[#e8e4dc] dark:border-[#2a342d] flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className={`w-2.5 h-2.5 rounded-full ${
                  cloudSyncStatus === 'synced' ? 'bg-[#2d5a3f] dark:bg-[#74c69d]' :
                  cloudSyncStatus === 'syncing' ? 'bg-amber-500 animate-ping' :
                  'bg-zinc-400'
                }`}></span>
                <div>
                  <span className="font-semibold text-xs block text-[#1a3324] dark:text-[#faf8f5]">
                    {cloudSyncStatus === 'synced' ? 'Real-Time Cloud Sync: Active' : 
                     cloudSyncStatus === 'syncing' ? 'Syncing with other devices...' : 'Offline Mode'}
                  </span>
                  <span className="text-[11px] text-[#736c5f] dark:text-[#9ea39a] block">
                    Changes sync live between your phone and laptop
                  </span>
                </div>
              </div>

              <button
                onClick={handleManualSync}
                disabled={isSyncingManual}
                className="px-3 py-1.5 rounded-full bg-[#2d5a3f]/10 hover:bg-[#2d5a3f]/20 text-[#2d5a3f] dark:text-[#74c69d] font-semibold text-xs flex items-center gap-1 cursor-pointer transition-colors"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${isSyncingManual ? 'animate-spin' : ''}`} />
                <span>Sync Now</span>
              </button>
            </div>

            {currentOperator?.authProvider !== 'google' && (
              <button
                onClick={handleGoogleConnect}
                className="w-full py-2.5 rounded-xl border border-[#ded8cc] dark:border-[#2a342d] bg-white dark:bg-[#18201a] hover:bg-[#faf8f5] text-[#242622] dark:text-white font-medium text-xs flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24">
                  <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
                  <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
                  <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z" />
                  <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z" />
                </svg>
                <span>Connect with Google Account</span>
              </button>
            )}
          </div>

          {/* SECTION 2: Notifications Engine (iOS & Desktop) */}
          <div className="p-4 rounded-2xl border border-[#eee9df] dark:border-[#263128] bg-[#faf8f5] dark:bg-[#141816] space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="p-2 rounded-full bg-[#2d5a3f]/10 text-[#2d5a3f] dark:text-[#74c69d]">
                  <Bell className="w-4 h-4" />
                </div>
                <div>
                  <h4 className="font-semibold text-xs text-[#1a3324] dark:text-[#faf8f5]">
                    Push Notifications {isIOSDevice ? '(iOS Safari)' : '(Desktop & Android)'}
                  </h4>
                  <p className="text-[#736c5f] dark:text-[#9ea39a] text-[11px]">
                    Timely watering, feeding, and pruning notifications
                  </p>
                </div>
              </div>

              <span className={`px-2.5 py-1 rounded-full text-xs font-semibold capitalize ${
                permission === 'granted' 
                  ? 'bg-[#2d5a3f]/10 text-[#2d5a3f] dark:text-[#74c69d]' 
                  : permission === 'ios-requires-homescreen'
                    ? 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300'
                    : 'bg-[#ded8cc] dark:bg-[#2a342d] text-[#635d51]'
              }`}>
                {permission === 'ios-requires-homescreen' ? 'Add to Home Screen Required' : permission}
              </span>
            </div>

            {/* iOS Specific Guidance */}
            {isIOSDevice && !isInstalledPWA && (
              <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900/40 text-[11px] text-amber-900 dark:text-amber-200 space-y-1">
                <strong>🍎 Apple iOS Requirement:</strong>
                <p>
                  To receive push alerts on your iPhone, Apple requires you to add this web app to your Home Screen:
                  Tap the Safari <strong>Share</strong> button [↑] at the bottom, then scroll down and tap <strong>"Add to Home Screen"</strong>.
                </p>
              </div>
            )}

            <div className="flex items-center justify-between pt-2 border-t border-[#eee9df] dark:border-[#232a25]">
              {permission !== 'granted' && permission !== 'ios-requires-homescreen' ? (
                <button
                  onClick={handleRequestPermission}
                  className="px-3.5 py-1.5 bg-[#2d5a3f] text-white font-medium text-xs rounded-full hover:bg-[#234731] transition-colors cursor-pointer"
                >
                  Enable Notifications
                </button>
              ) : permission === 'granted' ? (
                <div className="flex items-center gap-1.5 text-[#2d5a3f] dark:text-[#74c69d] font-medium text-xs">
                  <Check className="w-4 h-4" />
                  <span>Push alerts active</span>
                </div>
              ) : (
                <span className="text-[11px] text-[#736c5f]">Follow iPhone guide above</span>
              )}

              <button
                onClick={handleSendTestNotification}
                className="px-3 py-1.5 rounded-full border border-[#ded8cc] dark:border-[#2a342d] hover:border-[#2d5a3f] font-medium text-xs transition-colors cursor-pointer"
              >
                Send Test Alert
              </button>
            </div>

            {testStatus && (
              <div className="p-2 rounded-xl bg-[#2d5a3f]/10 text-[#2d5a3f] dark:text-[#74c69d] font-medium text-xs">
                ✓ {testStatus}
              </div>
            )}

            {onOpenNotificationSettings && (
              <button
                type="button"
                onClick={() => {
                  playGentleTap();
                  onClose();
                  onOpenNotificationSettings();
                }}
                className="w-full py-2 px-3 rounded-xl apple-glass-subtle text-[#2d5a3f] dark:text-[#74c69d] font-semibold text-xs hover:scale-[1.01] transition-all cursor-pointer"
              >
                Open Full Notification Settings (Quiet Hours, Timezone & Email) →
              </button>
            )}
          </div>

          {/* SECTION 3: Audio Chimes */}
          <div className="p-4 rounded-2xl border border-[#eee9df] dark:border-[#263128] bg-[#faf8f5] dark:bg-[#141816] space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="p-2 rounded-full bg-[#2d5a3f]/10 text-[#2d5a3f] dark:text-[#74c69d]">
                  {settings.soundEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
                </div>
                <div>
                  <h4 className="font-semibold text-xs text-[#1a3324] dark:text-[#faf8f5]">Gentle Sound Feedback</h4>
                  <p className="text-[#736c5f] dark:text-[#9ea39a] text-[11px]">
                    Calming water droplets and soft bell reminders for care actions
                  </p>
                </div>
              </div>

              <button
                onClick={() => onUpdateSettings({ ...settings, soundEnabled: !settings.soundEnabled })}
                className={`px-3 py-1 rounded-full font-medium text-xs border transition-colors cursor-pointer ${
                  settings.soundEnabled ? 'bg-[#2d5a3f] text-white border-[#2d5a3f]' : 'border-[#ded8cc] text-[#736c5f]'
                }`}
              >
                {settings.soundEnabled ? 'Enabled' : 'Muted'}
              </button>
            </div>

            <div className="flex items-center gap-2 pt-2 border-t border-[#eee9df] dark:border-[#232a25] flex-wrap">
              <span className="text-[11px] text-[#736c5f]">Preview sounds:</span>
              <button
                onClick={playWaterSound}
                className="px-2.5 py-1 rounded-lg border border-[#ded8cc] dark:border-[#2a342d] hover:border-[#2d5a3f] text-[11px] flex items-center gap-1 cursor-pointer transition-colors"
              >
                <Play className="w-3 h-3" /> Water Drop
              </button>
              <button
                onClick={playNotificationSound}
                className="px-2.5 py-1 rounded-lg border border-[#ded8cc] dark:border-[#2a342d] hover:border-[#2d5a3f] text-[11px] flex items-center gap-1 cursor-pointer transition-colors"
              >
                <Play className="w-3 h-3" /> Soft Bell
              </button>
              <button
                onClick={playSuccessSound}
                className="px-2.5 py-1 rounded-lg border border-[#ded8cc] dark:border-[#2a342d] hover:border-[#2d5a3f] text-[11px] flex items-center gap-1 cursor-pointer transition-colors"
              >
                <Play className="w-3 h-3" /> Complete
              </button>
            </div>
          </div>

          {/* SECTION 4: Winter Mode */}
          <div className="p-4 rounded-2xl border border-[#eee9df] dark:border-[#263128] bg-[#faf8f5] dark:bg-[#141816] space-y-2">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="p-2 rounded-full bg-sky-50 dark:bg-sky-950 text-sky-600 dark:text-sky-400">
                  <Snowflake className="w-4 h-4" />
                </div>
                <div>
                  <h4 className="font-semibold text-xs text-[#1a3324] dark:text-[#faf8f5]">Winter Dormancy Mode</h4>
                  <p className="text-[#736c5f] dark:text-[#9ea39a] text-[11px]">
                    Extends watering intervals by 40% & pauses fertilizer during winter months
                  </p>
                </div>
              </div>

              <button
                onClick={() => onUpdateSettings({ ...settings, winterMode: !settings.winterMode })}
                className={`px-3 py-1 rounded-full font-medium text-xs border transition-colors cursor-pointer ${
                  settings.winterMode ? 'bg-[#2d5a3f] text-white border-[#2d5a3f]' : 'border-[#ded8cc] text-[#736c5f]'
                }`}
              >
                {settings.winterMode ? 'Active' : 'Off'}
              </button>
            </div>
          </div>

          {/* SECTION 5: Backup & Reset */}
          <div className="p-4 rounded-2xl border border-[#eee9df] dark:border-[#263128] bg-[#faf8f5] dark:bg-[#141816] space-y-3">
            <h4 className="font-semibold text-xs text-[#1a3324] dark:text-[#faf8f5]">Backup & Export</h4>
            <p className="text-[#736c5f] dark:text-[#9ea39a] text-[11px]">
              Export your plant collection and care history as a JSON file or restore from a backup.
            </p>

            <div className="flex items-center gap-2 flex-wrap">
              <button
                onClick={() => exportUserData(currentOperator?.email || currentOperator?.id)}
                className="flex items-center gap-1.5 px-3 py-1.5 bg-[#2d5a3f] text-white text-xs font-medium rounded-full hover:bg-[#234731] transition-colors cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Export Backup (JSON)</span>
              </button>

              <label className="flex items-center gap-1.5 px-3 py-1.5 border border-[#ded8cc] dark:border-[#2a342d] hover:border-[#2d5a3f] text-xs font-medium rounded-full cursor-pointer transition-colors">
                <Upload className="w-3.5 h-3.5" />
                <span>Import Backup</span>
                <input
                  type="file"
                  accept=".json,application/json"
                  onChange={handleFileUpload}
                  className="hidden"
                />
              </label>

              <button
                onClick={handleResetData}
                className="flex items-center gap-1.5 px-3 py-1.5 border border-rose-300 dark:border-rose-900 text-rose-600 text-xs font-medium rounded-full hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Reset Demo Data</span>
              </button>
            </div>

            {importStatus && (
              <div className="p-2 rounded-xl bg-[#2d5a3f]/10 text-[#2d5a3f] font-medium text-xs">
                {importStatus}
              </div>
            )}
          </div>

        </div>

      </div>
    </div>
  );
}
