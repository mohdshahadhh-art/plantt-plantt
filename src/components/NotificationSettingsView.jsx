import React, { useState, useEffect } from 'react';
import {
  Bell,
  Droplets,
  Zap,
  Scissors,
  Clock,
  Moon,
  Globe,
  Mail,
  Check,
  ArrowLeft,
  ShieldCheck,
  RefreshCw,
  Send
} from 'lucide-react';
import {
  getNotificationPermission,
  requestNotificationPermission,
  sendTestNotification,
  isIOS,
  isStandalone
} from '../utils/notificationManager';
import { sendTestEmailReminder } from '../utils/notificationService';
import { getBrowserTimezone } from '../utils/reminderCore';
import { playGentleTap, playSuccessSound, playWaterSound } from '../utils/audioUtils';

const COMMON_TIMEZONES = [
  'UTC',
  'Asia/Kolkata',
  'America/New_York',
  'America/Chicago',
  'America/Denver',
  'America/Los_Angeles',
  'Europe/London',
  'Europe/Paris',
  'Europe/Berlin',
  'Asia/Tokyo',
  'Asia/Singapore',
  'Asia/Dubai',
  'Australia/Sydney'
];

export default function NotificationSettingsView({
  preferences,
  userId,
  userEmail = '',
  emailStatus = null,
  onSavePreferences,
  onRunSchedulerNow,
  onSendPendingEmail,
  onBackToNotifications
}) {
  const [form, setForm] = useState(preferences);
  const [permission, setPermission] = useState(getNotificationPermission());
  const [saveMessage, setSaveMessage] = useState('');
  const [testPushMsg, setTestPushMsg] = useState('');
  const [testEmailMsg, setTestEmailMsg] = useState('');
  const [isSendingPendingEmail, setIsSendingPendingEmail] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    setForm(preferences);
  }, [preferences]);

  const detectedTz = getBrowserTimezone();
  const timezoneOptions = Array.from(new Set([detectedTz, form.timezone, ...COMMON_TIMEZONES].filter(Boolean)));

  const handleToggle = (key) => {
    playGentleTap();
    setForm((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setIsSaving(true);
    try {
      const saved = await onSavePreferences(form);
      setForm(saved);
      playSuccessSound();
      setSaveMessage('Notification preferences saved to database.');
      setTimeout(() => setSaveMessage(''), 4000);
    } finally {
      setIsSaving(false);
    }
  };

  const handleGrantPermission = async () => {
    playGentleTap();
    const res = await requestNotificationPermission();
    setPermission(res);
    if (res === 'granted') {
      const next = { ...form, browser_push_enabled: true };
      setForm(next);
      await onSavePreferences(next);
    }
  };

  const handleTestPush = async () => {
    playWaterSound();
    const res = await sendTestNotification('/');
    setTestPushMsg(res.reason);
    setTimeout(() => setTestPushMsg(''), 5000);
  };

  const handleTestEmail = async () => {
    playGentleTap();
    const res = await sendTestEmailReminder(userId, form.email_address || userEmail);
    setTestEmailMsg(res.message);
    setTimeout(() => setTestEmailMsg(''), 7000);
  };

  const handleSendPendingNow = async () => {
    if (!onSendPendingEmail) return;
    playGentleTap();
    setIsSendingPendingEmail(true);
    try {
      const res = await onSendPendingEmail(form.email_address || userEmail);
      setTestEmailMsg(res?.message || 'Pending task email request finished.');
      setTimeout(() => setTestEmailMsg(''), 7000);
    } finally {
      setIsSendingPendingEmail(false);
    }
  };

  const isIOSDevice = isIOS();
  const isInstalledPWA = isStandalone();

  return (
    <form onSubmit={handleSubmit} className="space-y-6 font-sans max-w-4xl mx-auto">
      {/* Header */}
      <div className="p-5 sm:p-6 rounded-[28px] apple-glass flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <button
            type="button"
            onClick={() => {
              playGentleTap();
              onBackToNotifications();
            }}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[#2d5a3f] dark:text-[#74c69d] hover:underline mb-2 cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to Notification Center</span>
          </button>
          <h2 className="text-2xl sm:text-3xl font-serif font-bold text-[#1a3324] dark:text-[#faf8f5]">
            Notification Settings
          </h2>
          <p className="text-xs text-[#6e675b] dark:text-[#9ea39a] mt-1">
            Control delivery channels, reminder categories, quiet hours, and timezone scheduling
          </p>
        </div>

        <button
          type="submit"
          disabled={isSaving}
          className="px-5 py-2.5 rounded-full apple-btn-primary text-xs font-semibold flex items-center gap-1.5 cursor-pointer self-start sm:self-auto"
        >
          {isSaving ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Check className="w-3.5 h-3.5" />}
          <span>{isSaving ? 'Saving...' : 'Save Preferences'}</span>
        </button>
      </div>

      {saveMessage && (
        <div className="p-3.5 rounded-2xl apple-glass text-xs font-semibold text-[#2d5a3f] dark:text-[#74c69d] flex items-center gap-2">
          <Check className="w-4 h-4" />
          <span>{saveMessage}</span>
        </div>
      )}

      {/* 1. Master Switch & Categories */}
      <div className="p-5 sm:p-6 rounded-[26px] apple-glass space-y-4">
        <div className="flex items-center justify-between pb-4 border-b border-black/5 dark:border-white/10">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-2xl bg-[#2d5a3f]/15 text-[#2d5a3f] dark:text-[#74c69d]">
              <Bell className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-serif text-lg font-bold text-[#1a3324] dark:text-[#faf8f5]">
                Enable Plant Care Notifications
              </h3>
              <p className="text-xs text-[#6e675b] dark:text-[#9ea39a]">
                Master switch for all automated and custom care reminders
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => handleToggle('notifications_enabled')}
            className={`px-4 py-1.5 rounded-full text-xs font-semibold transition-all cursor-pointer ${
              form.notifications_enabled
                ? 'apple-btn-primary'
                : 'apple-glass-subtle text-[#736c5f]'
            }`}
          >
            {form.notifications_enabled ? 'Enabled' : 'Paused'}
          </button>
        </div>

        <div className={`grid grid-cols-1 sm:grid-cols-2 gap-3 ${!form.notifications_enabled ? 'opacity-50 pointer-events-none' : ''}`}>
          <div className="p-3.5 rounded-2xl apple-glass-subtle flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <Droplets className="w-4 h-4 text-sky-600 dark:text-sky-400" />
              <div>
                <p className="text-xs font-semibold">Watering Reminders</p>
                <p className="text-[11px] text-[#736c5f] dark:text-[#9ea39a]">Due and scheduled hydration</p>
              </div>
            </div>
            <input
              type="checkbox"
              checked={Boolean(form.watering_enabled)}
              onChange={() => handleToggle('watering_enabled')}
              className="w-4 h-4 accent-[#2d5a3f] cursor-pointer"
            />
          </div>

          <div className="p-3.5 rounded-2xl apple-glass-subtle flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <Zap className="w-4 h-4 text-amber-600 dark:text-amber-400" />
              <div>
                <p className="text-xs font-semibold">Fertilizer Reminders</p>
                <p className="text-[11px] text-[#736c5f] dark:text-[#9ea39a]">Nutrient feeding cycles</p>
              </div>
            </div>
            <input
              type="checkbox"
              checked={Boolean(form.fertilizer_enabled)}
              onChange={() => handleToggle('fertilizer_enabled')}
              className="w-4 h-4 accent-[#2d5a3f] cursor-pointer"
            />
          </div>

          <div className="p-3.5 rounded-2xl apple-glass-subtle flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <Scissors className="w-4 h-4 text-[#2d5a3f] dark:text-[#74c69d]" />
              <div>
                <p className="text-xs font-semibold">Pruning, Sunlight & Repotting</p>
                <p className="text-[11px] text-[#736c5f] dark:text-[#9ea39a]">General & custom maintenance</p>
              </div>
            </div>
            <input
              type="checkbox"
              checked={Boolean(form.maintenance_enabled)}
              onChange={() => handleToggle('maintenance_enabled')}
              className="w-4 h-4 accent-[#2d5a3f] cursor-pointer"
            />
          </div>

          <div className="p-3.5 rounded-2xl apple-glass-subtle flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <ShieldCheck className="w-4 h-4 text-[#c2410c]" />
              <div>
                <p className="text-xs font-semibold">Overdue Task Reminders</p>
                <p className="text-[11px] text-[#736c5f] dark:text-[#9ea39a]">Catch-up alerts for missed tasks</p>
              </div>
            </div>
            <input
              type="checkbox"
              checked={Boolean(form.overdue_reminders_enabled)}
              onChange={() => handleToggle('overdue_reminders_enabled')}
              className="w-4 h-4 accent-[#2d5a3f] cursor-pointer"
            />
          </div>
        </div>
      </div>

      {/* 2. Timing, Frequency & Quiet Hours */}
      <div className="p-5 sm:p-6 rounded-[26px] apple-glass space-y-4">
        <h3 className="font-serif text-lg font-bold text-[#1a3324] dark:text-[#faf8f5] flex items-center gap-2">
          <Clock className="w-4 h-4 text-[#2d5a3f] dark:text-[#74c69d]" />
          Schedule Timing, Timezone & Quiet Hours
        </h3>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
          <div>
            <label className="block font-semibold text-[#524c41] dark:text-[#b4baa7] mb-1.5">
              Preferred Reminder Time
            </label>
            <input
              type="time"
              value={form.preferred_time || '09:00'}
              onChange={(e) => setForm((prev) => ({ ...prev, preferred_time: e.target.value }))}
              className="w-full p-2.5 rounded-xl apple-glass-subtle text-xs text-[#1f2421] dark:text-[#faf8f5]"
            />
          </div>

          <div>
            <label className="block font-semibold text-[#524c41] dark:text-[#b4baa7] mb-1.5">
              Reminder Frequency
            </label>
            <select
              value={form.reminder_frequency_mode || 'plant_schedule'}
              onChange={(e) => setForm((prev) => ({ ...prev, reminder_frequency_mode: e.target.value }))}
              className="w-full p-2.5 rounded-xl apple-glass-subtle text-xs text-[#1f2421] dark:text-[#faf8f5]"
            >
              <option value="plant_schedule">Per-Plant Custom Schedule</option>
              <option value="daily_digest">Once Daily at Preferred Time</option>
              <option value="every_12h">Twice Daily Check (12h)</option>
            </select>
          </div>

          <div>
            <label className="font-semibold text-[#524c41] dark:text-[#b4baa7] mb-1.5 flex items-center gap-1">
              <Globe className="w-3.5 h-3.5" />
              <span>Timezone (DST Auto)</span>
            </label>
            <select
              value={form.timezone || detectedTz}
              onChange={(e) => setForm((prev) => ({ ...prev, timezone: e.target.value }))}
              className="w-full p-2.5 rounded-xl apple-glass-subtle text-xs text-[#1f2421] dark:text-[#faf8f5]"
            >
              {timezoneOptions.map((tz) => (
                <option key={tz} value={tz}>
                  {tz}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Quiet Hours */}
        <div className="p-4 rounded-2xl apple-glass-subtle space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <Moon className="w-4 h-4 text-[#2d5a3f] dark:text-[#74c69d]" />
              <div>
                <p className="text-xs font-semibold">Quiet Hours (Do Not Disturb)</p>
                <p className="text-[11px] text-[#736c5f] dark:text-[#9ea39a]">
                  Suppresses notifications during sleeping hours
                </p>
              </div>
            </div>
            <input
              type="checkbox"
              checked={Boolean(form.quiet_hours?.enabled)}
              onChange={() =>
                setForm((prev) => ({
                  ...prev,
                  quiet_hours: { ...(prev.quiet_hours || { start: '22:00', end: '07:00' }), enabled: !prev.quiet_hours?.enabled }
                }))
              }
              className="w-4 h-4 accent-[#2d5a3f] cursor-pointer"
            />
          </div>

          {form.quiet_hours?.enabled && (
            <div className="grid grid-cols-2 gap-3 text-xs pt-2 border-t border-black/5 dark:border-white/10">
              <div>
                <label className="block text-[11px] font-medium mb-1">Start Quiet Hours</label>
                <input
                  type="time"
                  value={form.quiet_hours?.start || '22:00'}
                  onChange={(e) =>
                    setForm((prev) => ({
                      ...prev,
                      quiet_hours: { ...prev.quiet_hours, start: e.target.value }
                    }))
                  }
                  className="w-full p-2 rounded-xl apple-glass-subtle text-xs"
                />
              </div>
              <div>
                <label className="block text-[11px] font-medium mb-1">End Quiet Hours</label>
                <input
                  type="time"
                  value={form.quiet_hours?.end || '07:00'}
                  onChange={(e) =>
                    setForm((prev) => ({
                      ...prev,
                      quiet_hours: { ...prev.quiet_hours, end: e.target.value }
                    }))
                  }
                  className="w-full p-2 rounded-xl apple-glass-subtle text-xs"
                />
              </div>
            </div>
          )}
        </div>
      </div>

      {/* 3. Browser Push & Optional Email Delivery */}
      <div className="p-5 sm:p-6 rounded-[26px] apple-glass space-y-4">
        <h3 className="font-serif text-lg font-bold text-[#1a3324] dark:text-[#faf8f5]">
          Delivery Channels
        </h3>

        {/* Browser Push */}
        <div className="p-4 rounded-2xl apple-glass-subtle space-y-3">
          <div className="flex items-center justify-between flex-wrap gap-2">
            <div>
              <p className="text-xs font-semibold">Browser Push Notifications</p>
              <p className="text-[11px] text-[#736c5f] dark:text-[#9ea39a]">
                System permission status:{' '}
                <strong className="capitalize text-[#2d5a3f] dark:text-[#74c69d]">
                  {permission === 'ios-requires-homescreen' ? 'Add to Home Screen Required' : permission}
                </strong>
              </p>
            </div>

            <div className="flex items-center gap-2">
              <label className="flex items-center gap-1.5 text-xs cursor-pointer">
                <input
                  type="checkbox"
                  checked={Boolean(form.browser_push_enabled)}
                  onChange={() => handleToggle('browser_push_enabled')}
                  className="w-4 h-4 accent-[#2d5a3f] cursor-pointer"
                />
                <span>Allow Push</span>
              </label>

              {permission !== 'granted' && permission !== 'ios-requires-homescreen' && (
                <button
                  type="button"
                  onClick={handleGrantPermission}
                  className="px-3 py-1.5 rounded-full apple-btn-primary text-xs font-semibold cursor-pointer"
                >
                  Grant Permission
                </button>
              )}

              <button
                type="button"
                onClick={handleTestPush}
                className="px-3 py-1.5 rounded-full apple-glass-subtle text-xs font-medium cursor-pointer"
              >
                Send Test Push
              </button>
            </div>
          </div>

          {isIOSDevice && !isInstalledPWA && (
            <p className="text-[11px] text-amber-800 dark:text-amber-300 bg-amber-500/10 p-2.5 rounded-xl">
              On iPhone, tap Safari Share [↑] → Add to Home Screen first to enable Apple iOS Web Push notifications.
            </p>
          )}

          {testPushMsg && (
            <p className="text-xs text-[#2d5a3f] dark:text-[#74c69d] font-medium">✓ {testPushMsg}</p>
          )}
        </div>

        {/* Logged-in Email Reminders */}
        <div className="p-4 rounded-2xl apple-glass-subtle space-y-3">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <Mail className="w-4 h-4 text-[#2d5a3f] dark:text-[#74c69d]" />
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <p className="text-xs font-semibold">Email Reminders for Pending Tasks</p>
                  <span
                    className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                      emailStatus?.configured
                        ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                        : 'bg-amber-500/15 text-amber-800 dark:text-amber-300'
                    }`}
                  >
                    {emailStatus?.configured ? `Active (${emailStatus.provider})` : 'Transport Setup Needed'}
                  </span>
                </div>
                <p className="text-[11px] text-[#736c5f] dark:text-[#9ea39a]">
                  Automatically dispatches pending plant care tasks to your signed-in email
                  {userEmail ? ` (${userEmail})` : ''}.
                </p>
              </div>
            </div>
            <input
              type="checkbox"
              checked={Boolean(form.email_enabled)}
              onChange={() => {
                playGentleTap();
                setForm((prev) => ({
                  ...prev,
                  email_enabled: !prev.email_enabled,
                  email_user_toggled: true
                }));
              }}
              className="w-4 h-4 accent-[#2d5a3f] cursor-pointer"
            />
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 rounded-xl bg-black/[0.025] dark:bg-white/[0.03]">
            <div>
              <p className="text-xs font-semibold">Automatic Daily Reminders (3 Random Times/Day)</p>
              <p className="text-[11px] text-[#736c5f] dark:text-[#9ea39a]">
                Sends Morning, Afternoon &amp; Evening emails inside waking hours only when tasks are pending.
              </p>
            </div>
            <input
              type="checkbox"
              checked={form.auto_daily_emails_enabled !== false}
              onChange={() => handleToggle('auto_daily_emails_enabled')}
              className="w-4 h-4 accent-[#2d5a3f] cursor-pointer"
            />
          </div>

          <div className="grid grid-cols-2 gap-3 text-xs">
            <div>
              <label className="block text-[11px] font-medium mb-1">Waking Hours Start (for 3 daily slots)</label>
              <input
                type="time"
                value={form.waking_hours?.start || '07:00'}
                onChange={(e) =>
                  setForm((prev) => ({
                    ...prev,
                    waking_hours: { ...(prev.waking_hours || { start: '07:00', end: '22:00' }), start: e.target.value }
                  }))
                }
                className="w-full p-2 rounded-xl apple-glass-subtle text-xs"
              />
            </div>
            <div>
              <label className="block text-[11px] font-medium mb-1">Waking Hours End (for 3 daily slots)</label>
              <input
                type="time"
                value={form.waking_hours?.end || '22:00'}
                onChange={(e) =>
                  setForm((prev) => ({
                    ...prev,
                    waking_hours: { ...(prev.waking_hours || { start: '07:00', end: '22:00' }), end: e.target.value }
                  }))
                }
                className="w-full p-2 rounded-xl apple-glass-subtle text-xs"
              />
            </div>
          </div>

          <div className="flex flex-col sm:flex-row gap-2">
            <input
              type="email"
              value={form.email_address || userEmail || ''}
              onChange={(e) => setForm((prev) => ({ ...prev, email_address: e.target.value }))}
              placeholder={userEmail || 'curator@gmail.com'}
              className="flex-1 p-2.5 rounded-xl apple-glass-subtle text-xs text-[#1f2421] dark:text-[#faf8f5]"
            />
            <button
              type="button"
              onClick={handleSendPendingNow}
              disabled={isSendingPendingEmail}
              className="flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl apple-btn-primary text-xs font-semibold cursor-pointer"
            >
              <Send className="w-3.5 h-3.5" />
              <span>{isSendingPendingEmail ? 'Sending...' : 'Email Pending Now'}</span>
            </button>
            <button
              type="button"
              onClick={handleTestEmail}
              className="px-4 py-2 rounded-xl apple-glass-subtle text-xs font-semibold cursor-pointer"
            >
              Test Email Config
            </button>
          </div>

          {!emailStatus?.configured && (
            <p className="text-[11px] text-amber-800 dark:text-amber-300 bg-amber-500/10 p-2.5 rounded-xl">
              To send real emails to your inbox, add <code>GMAIL_USER</code> &amp; <code>GMAIL_APP_PASSWORD</code> (or <code>RESEND_API_KEY</code>) to your <code>.env</code> file and restart the dev server.
            </p>
          )}

          {testEmailMsg && (
            <p className="text-[11px] font-medium text-[#2d5a3f] dark:text-[#74c69d]">{testEmailMsg}</p>
          )}

          {Array.isArray(emailStatus?.logs) && emailStatus.logs.length > 0 && (
            <div className="pt-2 border-t border-black/5 dark:border-white/10 space-y-1">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-[#736c5f] dark:text-[#9ea39a]">
                Recent Email Dispatch Log
              </p>
              {emailStatus.logs.slice(0, 3).map((log, idx) => (
                <div key={`${log.id || log.created_at}-${idx}`} className="flex items-center justify-between gap-2 text-[11px] text-[#524c41] dark:text-[#c7ccc8]">
                  <span className="truncate">
                    {log.status === 'sent' ? '✓ Sent' : log.status === 'unconfigured' ? '⚠ Unconfigured' : '✕ Error'} → {log.to || 'no email'} ({log.subject})
                  </span>
                  <span className="shrink-0 text-[10px] text-[#736c5f] dark:text-[#9ea39a]">
                    {log.created_at ? new Date(log.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '—'}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="flex items-center justify-between pt-2">
          <span className="text-[11px] text-[#736c5f] dark:text-[#9ea39a]">
            Need to verify backend scheduling right away?
          </span>
          <button
            type="button"
            onClick={() => onRunSchedulerNow(true)}
            className="px-3.5 py-1.5 rounded-full apple-glass-subtle text-xs font-semibold text-[#2d5a3f] dark:text-[#74c69d] cursor-pointer"
          >
            Trigger Scheduler Check Now
          </button>
        </div>
      </div>
    </form>
  );
}
