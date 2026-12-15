import React, { useState, useMemo } from 'react';
import {
  Bell,
  Check,
  CheckCheck,
  Clock,
  Droplets,
  Zap,
  Scissors,
  Sun,
  RefreshCw,
  CloudRain,
  Sparkles,
  Trash2,
  SlidersHorizontal,
  Plus,
  Search,
  CalendarClock,
  Pause,
  Play,
  ExternalLink,
  Mail,
  Pencil,
  AlertTriangle,
  XCircle
} from 'lucide-react';
import { CARE_ACTIVITY_TYPES } from '../data/plantCareEncyclopedia';
import { computeNextCustomScheduledAt, parseTimeInput } from '../utils/reminderCore';
import { resolvePlantImageUrl, handlePlantImageError } from '../utils/imageUtils';
import { playGentleTap, playWaterSound } from '../utils/audioUtils';

const iconMap = {
  water: Droplets,
  fertilize: Zap,
  prune: Scissors,
  mist: CloudRain,
  rotate: Sun,
  sunlight: Sun,
  repot: RefreshCw,
  clean: Sparkles,
  custom: Bell
};

export default function NotificationsCenter({
  notifications,
  schedules,
  plants,
  preferences,
  schedulerMeta,
  emailStatus = null,
  emailRemindersData = null,
  userEmail = '',
  onMarkRead,
  onMarkAllRead,
  onDeleteNotification,
  onClearAll,
  onCompleteFromNotification,
  onSnoozeTask,
  onOpenPlant,
  onOpenNotificationSettings,
  onToggleSchedule,
  onDeleteSchedule,
  onCreateCustomReminder,
  onCreateCustomEmailReminder,
  onEditCustomEmailReminder,
  onCancelEmailReminder,
  onDeleteEmailReminder,
  onToggleAutoDailyEmails,
  onRunSchedulerNow,
  onSendPendingEmail
}) {
  const [filterTab, setFilterTab] = useState('all'); // 'all' | 'unread' | 'watering' | 'fertilizer' | 'other'
  const [viewMode, setViewMode] = useState('history'); // 'history' | 'schedules' | 'emails'
  const [searchTerm, setSearchTerm] = useState('');
  const [snoozeOpenId, setSnoozeOpenId] = useState(null);
  const [isRunningCheck, setIsRunningCheck] = useState(false);
  const [isEmailingPending, setIsEmailingPending] = useState(false);
  const [emailFeedback, setEmailFeedback] = useState('');
  const [editingEmailId, setEditingEmailId] = useState(null);
  const [editingTimeText, setEditingTimeText] = useState('');
  const [editEmailError, setEditEmailError] = useState('');

  // Custom Reminder Creator state
  const [showCustomForm, setShowCustomForm] = useState(false);
  const [customPlantId, setCustomPlantId] = useState(() => plants[0]?.id || 'all');
  const [customLabel, setCustomLabel] = useState('');
  const [customCareType, setCustomCareType] = useState('custom');
  const [customDate, setCustomDate] = useState('');
  const [customTime, setCustomTime] = useState('6:10 AM');
  const [customFreq, setCustomFreq] = useState(0);
  const [customError, setCustomError] = useState('');

  const customTimePreview = useMemo(() => {
    return computeNextCustomScheduledAt({
      timeInput: customTime,
      dateInput: customDate || null,
      timezone: preferences?.timezone || 'Asia/Kolkata'
    });
  }, [customTime, customDate, preferences?.timezone]);

  const unreadCount = useMemo(
    () => notifications.filter((n) => !n.is_read).length,
    [notifications]
  );

  const filteredNotifications = useMemo(() => {
    return notifications.filter((n) => {
      if (filterTab === 'unread' && n.is_read) return false;
      if (filterTab === 'watering' && n.notification_type !== 'watering') return false;
      if (filterTab === 'fertilizer' && n.notification_type !== 'fertilizer') return false;
      if (filterTab === 'other' && (n.notification_type === 'watering' || n.notification_type === 'fertilizer')) {
        return false;
      }

      if (searchTerm.trim()) {
        const q = searchTerm.toLowerCase();
        const hit =
          n.title?.toLowerCase().includes(q) ||
          n.message?.toLowerCase().includes(q) ||
          n.plant_name?.toLowerCase().includes(q);
        if (!hit) return false;
      }
      return true;
    });
  }, [notifications, filterTab, searchTerm]);

  const formatInUserTimezone = (iso) => {
    if (!iso) return '—';
    try {
      return new Date(iso).toLocaleString(undefined, {
        timeZone: preferences?.timezone || undefined,
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
      });
    } catch {
      return new Date(iso).toLocaleString();
    }
  };

  const handleManualCheck = async () => {
    playWaterSound();
    setIsRunningCheck(true);
    try {
      await onRunSchedulerNow();
    } finally {
      setTimeout(() => setIsRunningCheck(false), 450);
    }
  };

  const handleCreateCustom = async (e) => {
    e.preventDefault();
    setCustomError('');
    const isAllPending = customPlantId === 'all';
    const targetPlant = isAllPending ? null : plants.find((p) => p.id === customPlantId) || plants[0];
    if (!isAllPending && !targetPlant) {
      setCustomError('Add at least one plant or choose All Pending Plants.');
      return;
    }
    if (!customLabel.trim()) {
      setCustomError('Please enter a short reminder label.');
      return;
    }

    const parsed = parseTimeInput(customTime);
    if (!parsed.valid) {
      setCustomError(parsed.error);
      return;
    }

    const scheduledPreview = computeNextCustomScheduledAt({
      timeInput: customTime,
      dateInput: customDate || null,
      timezone: preferences?.timezone || 'Asia/Kolkata'
    });
    if (!scheduledPreview.valid) {
      setCustomError(scheduledPreview.error);
      return;
    }

    try {
      // 1. Schedule future custom email reminder (NEVER sends immediately)
      if (onCreateCustomEmailReminder && (userEmail || preferences?.email_address)) {
        await onCreateCustomEmailReminder({
          plantId: targetPlant ? targetPlant.id : 'all',
          plantName: targetPlant ? targetPlant.name : 'All Pending Plants',
          careType: customCareType,
          customLabel: customLabel.trim(),
          timeInput: customTime.trim(),
          dateInput: customDate || null
        });
      }

      // 2. Keep in-app schedule synced at that same future timestamp
      if (targetPlant) {
        await onCreateCustomReminder({
          plantId: targetPlant.id,
          plantName: targetPlant.name,
          careType: customCareType,
          customLabel: customLabel.trim(),
          nextReminderAt: scheduledPreview.scheduledAt,
          frequency: Number(customFreq) || 0
        });
      }

      setEmailFeedback(
        `Scheduled "${customLabel.trim()}" for ${scheduledPreview.display12h} (${scheduledPreview.localDateKey} • ${scheduledPreview.timezone}). No email sent immediately.`
      );
      setTimeout(() => setEmailFeedback(''), 7000);
      setCustomLabel('');
      setCustomDate('');
      setShowCustomForm(false);
      setViewMode('emails');
    } catch (err) {
      setCustomError(err.message || 'Could not create custom reminder.');
    }
  };

  const countsByFilter = useMemo(() => {
    return {
      all: notifications.length,
      unread: notifications.filter((n) => !n.is_read).length,
      watering: notifications.filter((n) => n.notification_type === 'watering').length,
      fertilizer: notifications.filter((n) => n.notification_type === 'fertilizer').length,
      other: notifications.filter(
        (n) => n.notification_type !== 'watering' && n.notification_type !== 'fertilizer'
      ).length
    };
  }, [notifications]);

  return (
    <div className="space-y-6 font-sans">
      {/* Header Glass Banner */}
      <div className="p-5 sm:p-6 rounded-[28px] apple-glass flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full apple-glass-subtle text-[11px] font-medium text-[#2d5a3f] dark:text-[#74c69d] mb-2">
            <Bell className="w-3.5 h-3.5" />
            <span>Notification Center & Persistent Scheduler</span>
          </div>
          <h2 className="text-2xl sm:text-3xl font-serif font-bold text-[#1a3324] dark:text-[#faf8f5]">
            Plant Care Notifications
          </h2>
          <p className="text-xs text-[#6e675b] dark:text-[#9ea39a] mt-1">
            {unreadCount} unread • {schedules.filter((s) => s.is_active).length} active schedules • Timezone:{' '}
            <strong className="text-[#1a3324] dark:text-[#faf8f5]">{preferences?.timezone || 'UTC'}</strong>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={handleManualCheck}
            disabled={isRunningCheck}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-full apple-glass-subtle text-xs font-medium text-[#1f2421] dark:text-[#e8ede9] hover:scale-[1.02] cursor-pointer transition-all"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isRunningCheck ? 'animate-spin' : ''}`} />
            <span>{isRunningCheck ? 'Checking...' : 'Check Due Now'}</span>
          </button>

          {onSendPendingEmail && (
            <button
              onClick={async () => {
                playGentleTap();
                setIsEmailingPending(true);
                try {
                  const res = await onSendPendingEmail();
                  setEmailFeedback(res?.message || 'Checked pending tasks for email.');
                  setTimeout(() => setEmailFeedback(''), 7000);
                } finally {
                  setIsEmailingPending(false);
                }
              }}
              disabled={isEmailingPending}
              className="flex items-center gap-1.5 px-3.5 py-2 rounded-full apple-glass-subtle text-xs font-medium text-[#2d5a3f] dark:text-[#74c69d] hover:scale-[1.02] cursor-pointer transition-all"
            >
              <Mail className="w-3.5 h-3.5" />
              <span>{isEmailingPending ? 'Emailing...' : 'Email Pending'}</span>
            </button>
          )}

          <button
            onClick={() => {
              playGentleTap();
              setShowCustomForm((prev) => !prev);
            }}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-full apple-btn-primary text-xs font-semibold cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Custom Reminder</span>
          </button>

          <button
            onClick={() => {
              playGentleTap();
              onOpenNotificationSettings();
            }}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-full apple-glass-subtle text-xs font-semibold text-[#2d5a3f] dark:text-[#74c69d] hover:scale-[1.02] cursor-pointer transition-all"
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
            <span>Notification Settings</span>
          </button>
        </div>
      </div>

      {emailFeedback && (
        <div className="px-4 py-3 rounded-2xl apple-glass-subtle text-xs font-medium text-[#1a3324] dark:text-[#faf8f5] flex items-center justify-between gap-3">
          <span>
            {emailFeedback}
            {emailStatus?.recipientEmail && ` (Recipient: ${emailStatus.recipientEmail})`}
          </span>
          <button
            type="button"
            onClick={() => setEmailFeedback('')}
            className="text-[11px] text-[#736c5f] hover:text-[#1a3324] dark:hover:text-white cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Custom Reminder Creator */}
      {showCustomForm && (
        <form
          onSubmit={handleCreateCustom}
          className="p-5 sm:p-6 rounded-[26px] apple-glass-elevated space-y-4 animate-in fade-in duration-200"
        >
          <div className="flex items-center justify-between">
            <h3 className="font-serif text-lg font-bold text-[#1a3324] dark:text-[#faf8f5] flex items-center gap-2">
              <CalendarClock className="w-4 h-4 text-[#2d5a3f] dark:text-[#74c69d]" />
              Schedule Custom Care Reminder
            </h3>
            <button
              type="button"
              onClick={() => setShowCustomForm(false)}
              className="text-xs text-[#736c5f] hover:text-[#1a3324] dark:hover:text-white cursor-pointer"
            >
              Close
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 text-xs">
            <div>
              <label className="block font-semibold text-[#524c41] dark:text-[#b4baa7] mb-1">Plant</label>
              <select
                value={customPlantId}
                onChange={(e) => setCustomPlantId(e.target.value)}
                className="w-full p-2.5 rounded-xl apple-glass-subtle text-xs text-[#1f2421] dark:text-[#faf8f5]"
              >
                <option value="all">All Pending Plants</option>
                {plants.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} ({p.species})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block font-semibold text-[#524c41] dark:text-[#b4baa7] mb-1">Care Category</label>
              <select
                value={customCareType}
                onChange={(e) => setCustomCareType(e.target.value)}
                className="w-full p-2.5 rounded-xl apple-glass-subtle text-xs text-[#1f2421] dark:text-[#faf8f5]"
              >
                <option value="custom">General Maintenance</option>
                <option value="water">Watering</option>
                <option value="fertilize">Fertilizing</option>
                <option value="sunlight">Sunlight Adjustment</option>
                <option value="prune">Pruning</option>
                <option value="repot">Repotting</option>
              </select>
            </div>

            <div>
              <label className="block font-semibold text-[#524c41] dark:text-[#b4baa7] mb-1">Reminder Note *</label>
              <input
                type="text"
                required
                value={customLabel}
                onChange={(e) => setCustomLabel(e.target.value)}
                placeholder="e.g. Move to brighter sill"
                className="w-full p-2.5 rounded-xl apple-glass-subtle text-xs text-[#1f2421] dark:text-[#faf8f5]"
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block font-semibold text-[#524c41] dark:text-[#b4baa7] mb-1">Date (Optional)</label>
                <input
                  type="date"
                  value={customDate}
                  onChange={(e) => setCustomDate(e.target.value)}
                  className="w-full p-2 rounded-xl apple-glass-subtle text-xs text-[#1f2421] dark:text-[#faf8f5]"
                />
              </div>
              <div>
                <label className="block font-semibold text-[#524c41] dark:text-[#b4baa7] mb-1">Time (e.g. 6:10 AM / 18:10)</label>
                <input
                  type="text"
                  value={customTime}
                  onChange={(e) => setCustomTime(e.target.value)}
                  placeholder="6:10 AM or 18:10"
                  className="w-full p-2 rounded-xl apple-glass-subtle text-xs text-[#1f2421] dark:text-[#faf8f5]"
                />
              </div>
            </div>

            <div>
              <label className="block font-semibold text-[#524c41] dark:text-[#b4baa7] mb-1">Repeat (days, 0 = once)</label>
              <input
                type="number"
                min="0"
                max="365"
                value={customFreq}
                onChange={(e) => setCustomFreq(Number(e.target.value) || 0)}
                className="w-full p-2.5 rounded-xl apple-glass-subtle text-xs text-[#1f2421] dark:text-[#faf8f5]"
              />
            </div>
          </div>

          {customTimePreview.valid && (
            <p className="text-[11px] text-[#2d5a3f] dark:text-[#74c69d] bg-emerald-500/10 px-3 py-2 rounded-xl">
              Scheduled for <strong>{customTimePreview.display12h}</strong> on{' '}
              <strong>{customTimePreview.localDateKey}</strong> ({customTimePreview.timezone})
              {customTimePreview.rolledToNextDay ? ' — time passed today, automatically set for tomorrow' : ''}
              . Emails are never sent immediately when saving.
            </p>
          )}

          {customError && <p className="text-xs text-[#c2410c] font-medium">{customError}</p>}

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowCustomForm(false)}
              className="px-4 py-2 rounded-full apple-glass-subtle text-xs font-medium cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-5 py-2 rounded-full apple-btn-primary text-xs font-semibold cursor-pointer"
            >
              Save Custom Reminder
            </button>
          </div>
        </form>
      )}

      {/* View Switcher + Filter Toolbar */}
      <div className="p-4 rounded-[24px] apple-glass flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5 text-xs">
          {/* Sub-view switcher */}
          <div className="flex items-center p-1 rounded-full apple-glass-subtle mr-2">
            <button
              onClick={() => {
                playGentleTap();
                setViewMode('history');
              }}
              className={`px-3 py-1 rounded-full font-medium cursor-pointer transition-all ${
                viewMode === 'history' ? 'apple-btn-primary' : 'text-[#5b5549] dark:text-[#9ea39a]'
              }`}
            >
              History ({notifications.length})
            </button>
            <button
              onClick={() => {
                playGentleTap();
                setViewMode('schedules');
              }}
              className={`px-3 py-1 rounded-full font-medium cursor-pointer transition-all ${
                viewMode === 'schedules' ? 'apple-btn-primary' : 'text-[#5b5549] dark:text-[#9ea39a]'
              }`}
            >
              Schedules ({schedules.length})
            </button>
            <button
              onClick={() => {
                playGentleTap();
                setViewMode('emails');
              }}
              className={`px-3 py-1 rounded-full font-medium cursor-pointer transition-all ${
                viewMode === 'emails' ? 'apple-btn-primary' : 'text-[#5b5549] dark:text-[#9ea39a]'
              }`}
            >
              Email Reminders ({emailRemindersData?.upcoming?.length || 0})
            </button>
          </div>

          {viewMode === 'history' &&
            [
              { id: 'all', label: 'All' },
              { id: 'unread', label: 'Unread' },
              { id: 'watering', label: 'Watering' },
              { id: 'fertilizer', label: 'Fertilizing' },
              { id: 'other', label: 'Other' }
            ].map((pill) => (
              <button
                key={pill.id}
                onClick={() => {
                  playGentleTap();
                  setFilterTab(pill.id);
                }}
                className={`px-3 py-1.5 rounded-full font-medium transition-all cursor-pointer ${
                  filterTab === pill.id
                    ? 'bg-[#2d5a3f]/15 text-[#1a3324] dark:text-[#8bbfa0] border border-[#2d5a3f]/35 font-semibold'
                    : 'apple-glass-subtle text-[#5b5549] dark:text-[#9ea39a]'
                }`}
              >
                {pill.label} ({countsByFilter[pill.id]})
              </button>
            ))}
        </div>

        {/* Search & Bulk Actions */}
        <div className="flex items-center gap-2 flex-wrap">
          {viewMode === 'history' && (
            <>
              <div className="relative flex-1 sm:flex-initial">
                <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-[#878071]" />
                <input
                  type="text"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  placeholder="Filter notifications..."
                  className="pl-8 pr-3 py-1.5 rounded-full apple-glass-subtle text-xs w-full sm:w-44 focus:outline-none"
                />
              </div>

              {unreadCount > 0 && (
                <button
                  onClick={() => {
                    playGentleTap();
                    onMarkAllRead();
                  }}
                  className="px-3 py-1.5 rounded-full apple-glass-subtle text-xs font-semibold text-[#2d5a3f] dark:text-[#74c69d] flex items-center gap-1 cursor-pointer"
                >
                  <CheckCheck className="w-3.5 h-3.5" />
                  <span>Mark All Read</span>
                </button>
              )}

              {notifications.length > 0 && (
                <button
                  onClick={() => {
                    if (confirm('Clear all notifications from your history?')) {
                      onClearAll();
                    }
                  }}
                  className="px-3 py-1.5 rounded-full apple-glass-subtle text-xs font-medium text-rose-600 flex items-center gap-1 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Clear All</span>
                </button>
              )}
            </>
          )}
        </div>
      </div>

      {/* HISTORY VIEW */}
      {viewMode === 'history' && (
        <div className="space-y-3">
          {filteredNotifications.length === 0 ? (
            <div className="p-12 rounded-[26px] apple-glass text-center">
              <div className="w-12 h-12 rounded-full bg-[#2d5a3f]/10 text-[#2d5a3f] dark:text-[#74c69d] flex items-center justify-center mx-auto mb-3">
                <Bell className="w-6 h-6" />
              </div>
              <h3 className="font-serif text-xl font-bold text-[#1a3324] dark:text-[#faf8f5]">
                No matching notifications
              </h3>
              <p className="text-xs text-[#736c5f] dark:text-[#9ea39a] mt-1 max-w-md mx-auto">
                All caught up! New reminders will appear automatically when watering, fertilizing, or care schedules become due.
              </p>
            </div>
          ) : (
            filteredNotifications.map((notif) => {
              const Icon = iconMap[notif.care_activity] || Bell;
              const plant = plants.find((p) => p.id === notif.plant_id);
              const actInfo = CARE_ACTIVITY_TYPES[notif.care_activity] || {
                name: notif.care_activity || 'Care',
                verb: 'Done'
              };
              const isOverdue = notif.status === 'overdue';
              const isCompleted = notif.status === 'completed';

              return (
                <div
                  key={notif.id}
                  className={`p-4 rounded-[22px] transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-4 relative ${
                    !notif.is_read
                      ? 'apple-glass ring-1 ring-[#2d5a3f]/35'
                      : 'apple-glass-subtle opacity-90'
                  }`}
                >
                  {/* Clickable main body -> marks read & navigates to plant */}
                  <div
                    onClick={() => {
                      if (!notif.is_read) onMarkRead(notif.id, true);
                      if (notif.plant_id) onOpenPlant(notif.plant_id);
                    }}
                    className="flex items-start gap-3.5 flex-1 min-w-0 cursor-pointer group"
                  >
                    <div className="relative shrink-0">
                      <img
                        src={resolvePlantImageUrl(plant?.imageUrl)}
                        onError={handlePlantImageError}
                        alt={notif.plant_name || 'Plant'}
                        className="w-12 h-12 rounded-2xl object-cover border border-white/60 dark:border-white/15"
                      />
                      <span
                        className={`-bottom-1 -right-1 absolute w-5 h-5 rounded-full flex items-center justify-center shadow-xs ${
                          notif.notification_type === 'watering'
                            ? 'bg-sky-500 text-white'
                            : notif.notification_type === 'fertilizer'
                              ? 'bg-amber-500 text-white'
                              : 'bg-[#2d5a3f] text-white'
                        }`}
                      >
                        <Icon className="w-3 h-3" />
                      </span>
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        {!notif.is_read && (
                          <span className="w-2 h-2 rounded-full bg-[#2d5a3f] dark:bg-[#74c69d] shrink-0" title="Unread" />
                        )}
                        <h4 className="font-serif font-bold text-base text-[#1a3324] dark:text-[#faf8f5] group-hover:underline">
                          {notif.title}
                        </h4>
                        {isOverdue && (
                          <span className="px-2 py-0.5 rounded-full bg-[#c2410c]/15 text-[#c2410c] text-[10px] font-bold">
                            Overdue
                          </span>
                        )}
                        {isCompleted && (
                          <span className="px-2 py-0.5 rounded-full bg-[#2d5a3f]/15 text-[#2d5a3f] dark:text-[#74c69d] text-[10px] font-bold">
                            Completed
                          </span>
                        )}
                      </div>

                      <p className="text-xs text-[#524c41] dark:text-[#a8b3aa] mt-0.5 leading-relaxed">
                        {notif.message}
                      </p>

                      <div className="flex items-center gap-3 mt-1.5 text-[11px] text-[#787265] dark:text-[#8c968e] flex-wrap">
                        <span>🪴 {notif.plant_name || plant?.name || 'Plant'}</span>
                        <span>•</span>
                        <span>🕒 {formatInUserTimezone(notif.created_at)}</span>
                        {plant && (
                          <>
                            <span>•</span>
                            <span className="inline-flex items-center gap-1 text-[#2d5a3f] dark:text-[#74c69d] font-medium">
                              Open Plant <ExternalLink className="w-3 h-3" />
                            </span>
                          </>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Quick Actions */}
                  <div className="flex items-center gap-1.5 shrink-0 flex-wrap relative">
                    {!isCompleted && notif.plant_id && notif.care_activity && notif.care_activity !== 'custom' && (
                      <button
                        onClick={() => onCompleteFromNotification(notif)}
                        className="px-3 py-1.5 rounded-full apple-btn-primary text-xs font-semibold flex items-center gap-1 cursor-pointer"
                      >
                        <Check className="w-3.5 h-3.5" />
                        <span>{actInfo.verb || 'Complete'}</span>
                      </button>
                    )}

                    {!isCompleted && notif.plant_id && notif.care_activity && notif.care_activity !== 'custom' && (
                      <div className="relative">
                        <button
                          onClick={() => {
                            playGentleTap();
                            setSnoozeOpenId(snoozeOpenId === notif.id ? null : notif.id);
                          }}
                          className="p-2 rounded-full apple-glass-subtle text-[#5b5549] dark:text-[#a8b3aa] hover:text-[#2d5a3f] cursor-pointer"
                          title="Snooze reminder"
                        >
                          <Clock className="w-3.5 h-3.5" />
                        </button>

                        {snoozeOpenId === notif.id && (
                          <div className="absolute right-0 top-10 w-36 apple-glass-elevated rounded-2xl py-1.5 text-xs z-30">
                            <button
                              onClick={() => {
                                onSnoozeTask(notif.plant_id, notif.care_activity, 1, 'hours');
                                onMarkRead(notif.id, true);
                                setSnoozeOpenId(null);
                              }}
                              className="w-full text-left px-3 py-1.5 hover:bg-white/50 dark:hover:bg-white/10 cursor-pointer"
                            >
                              + 1 hour
                            </button>
                            <button
                              onClick={() => {
                                onSnoozeTask(notif.plant_id, notif.care_activity, 1, 'days');
                                onMarkRead(notif.id, true);
                                setSnoozeOpenId(null);
                              }}
                              className="w-full text-left px-3 py-1.5 hover:bg-white/50 dark:hover:bg-white/10 cursor-pointer"
                            >
                              Tomorrow
                            </button>
                            <button
                              onClick={() => {
                                onSnoozeTask(notif.plant_id, notif.care_activity, 3, 'days');
                                onMarkRead(notif.id, true);
                                setSnoozeOpenId(null);
                              }}
                              className="w-full text-left px-3 py-1.5 hover:bg-white/50 dark:hover:bg-white/10 cursor-pointer"
                            >
                              + 3 days
                            </button>
                          </div>
                        )}
                      </div>
                    )}

                    <button
                      onClick={() => {
                        playGentleTap();
                        onMarkRead(notif.id, !notif.is_read);
                      }}
                      className="px-2.5 py-1.5 rounded-full apple-glass-subtle text-[11px] font-medium text-[#5b5549] dark:text-[#a8b3aa] cursor-pointer"
                      title={notif.is_read ? 'Mark as unread' : 'Mark as read'}
                    >
                      {notif.is_read ? 'Unread' : 'Read'}
                    </button>

                    <button
                      onClick={() => {
                        playGentleTap();
                        onDeleteNotification(notif.id);
                      }}
                      className="p-2 rounded-full apple-glass-subtle text-[#878071] hover:text-rose-600 cursor-pointer"
                      title="Delete notification"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}

      {/* SCHEDULES VIEW */}
      {viewMode === 'schedules' && (
        <div className="space-y-3">
          {schedules.length === 0 ? (
            <div className="p-10 rounded-[26px] apple-glass text-center text-xs text-[#736c5f]">
              No reminder schedules found. Add a plant or create a custom reminder above.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
              {schedules.map((sched) => {
                const Icon = iconMap[sched.care_type] || Bell;
                const actName =
                  sched.custom_label ||
                  CARE_ACTIVITY_TYPES[sched.care_type]?.name ||
                  sched.care_type;

                return (
                  <div
                    key={sched.id}
                    className={`p-4 rounded-[22px] flex items-center justify-between gap-3 ${
                      sched.is_active ? 'apple-glass' : 'apple-glass-subtle opacity-65'
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="p-2.5 rounded-2xl bg-[#2d5a3f]/15 text-[#2d5a3f] dark:text-[#74c69d] shrink-0">
                        <Icon className="w-4 h-4" />
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <h4 className="font-serif font-bold text-sm text-[#1a3324] dark:text-[#faf8f5] truncate">
                            {sched.plant_name}
                          </h4>
                          {sched.is_custom && (
                            <span className="px-1.5 py-0.2 rounded-full bg-purple-500/15 text-purple-700 dark:text-purple-300 text-[10px] font-semibold">
                              Custom
                            </span>
                          )}
                        </div>
                        <p className="text-xs font-medium text-[#2d5a3f] dark:text-[#74c69d] truncate">
                          {actName} • {sched.frequency > 0 ? `Every ${sched.frequency} days` : 'One-time'}
                        </p>
                        <p className="text-[11px] text-[#787265] dark:text-[#9ea39a] mt-0.5">
                          Next: {formatInUserTimezone(sched.next_reminder_at)}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        onClick={() => {
                          playGentleTap();
                          onToggleSchedule(sched.id, !sched.is_active);
                        }}
                        className="p-2 rounded-full apple-glass-subtle text-xs cursor-pointer"
                        title={sched.is_active ? 'Pause schedule' : 'Resume schedule'}
                      >
                        {sched.is_active ? (
                          <Pause className="w-3.5 h-3.5 text-amber-600" />
                        ) : (
                          <Play className="w-3.5 h-3.5 text-[#2d5a3f]" />
                        )}
                      </button>
                      {sched.is_custom && (
                        <button
                          onClick={() => onDeleteSchedule(sched.id)}
                          className="p-2 rounded-full apple-glass-subtle text-rose-600 cursor-pointer"
                          title="Delete custom schedule"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {schedulerMeta?.lastRunAt && (
            <p className="text-[11px] text-center text-[#787265] dark:text-[#9ea39a] pt-2">
              Backend Persistent Scheduler last evaluated at {formatInUserTimezone(schedulerMeta.lastRunAt)} (
              {schedulerMeta.totalRuns} total background runs)
            </p>
          )}
        </div>
      )}

      {/* SCHEDULED EMAIL REMINDERS MANAGEMENT DASHBOARD */}
      {viewMode === 'emails' && (
        <div className="space-y-4">
          {/* Overview Metrics & Auto-Daily Toggle */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
            <div className="p-4 rounded-[22px] apple-glass space-y-1.5">
              <p className="text-[11px] uppercase tracking-wider font-semibold text-[#787265] dark:text-[#9ea39a]">
                Next Scheduled Email
              </p>
              <p className="font-serif font-bold text-base text-[#1a3324] dark:text-[#faf8f5]">
                {emailRemindersData?.nextScheduled
                  ? `${emailRemindersData.nextScheduled.display_time || emailRemindersData.nextScheduled.time_input} • ${emailRemindersData.nextScheduled.local_date_key}`
                  : 'No email queued'}
              </p>
              <p className="text-[11px] text-[#524c41] dark:text-[#9ea39a] truncate">
                {emailRemindersData?.nextScheduled
                  ? `${emailRemindersData.nextScheduled.kind === 'auto_daily' ? `${emailRemindersData.nextScheduled.slot_label} Auto Check` : emailRemindersData.nextScheduled.custom_label} → ${emailRemindersData.nextScheduled.recipient_email}`
                  : 'Add a custom reminder or enable automatic daily reminders.'}
              </p>
            </div>

            <div className="p-4 rounded-[22px] apple-glass flex items-center justify-between gap-3">
              <div>
                <p className="text-[11px] uppercase tracking-wider font-semibold text-[#787265] dark:text-[#9ea39a]">
                  Automatic Daily (3× / Day)
                </p>
                <p className="text-xs font-semibold text-[#1a3324] dark:text-[#faf8f5] mt-1">
                  {preferences?.auto_daily_emails_enabled !== false
                    ? 'Active (Morning, Afternoon & Evening)'
                    : 'Paused'}
                </p>
                <p className="text-[11px] text-[#787265] dark:text-[#9ea39a] mt-0.5">
                  3 random times inside {preferences?.waking_hours?.start || '07:00'}–{preferences?.waking_hours?.end || '22:00'}
                </p>
              </div>
              {onToggleAutoDailyEmails && (
                <button
                  type="button"
                  onClick={() => onToggleAutoDailyEmails(preferences?.auto_daily_emails_enabled === false)}
                  className={`px-3.5 py-1.5 rounded-full text-xs font-semibold cursor-pointer ${
                    preferences?.auto_daily_emails_enabled !== false ? 'apple-btn-primary' : 'apple-glass-subtle'
                  }`}
                >
                  {preferences?.auto_daily_emails_enabled !== false ? 'Enabled' : 'Enable'}
                </button>
              )}
            </div>

            <div className="p-4 rounded-[22px] apple-glass space-y-2">
              <p className="text-[11px] uppercase tracking-wider font-semibold text-[#787265] dark:text-[#9ea39a]">
                Delivery Status Summary
              </p>
              <div className="grid grid-cols-4 gap-1.5 text-center text-[11px]">
                <div className="p-1.5 rounded-xl bg-sky-500/10 text-sky-700 dark:text-sky-300 font-semibold">
                  <div>{emailRemindersData?.summary?.scheduled || 0}</div>
                  <div className="text-[10px] font-normal">Scheduled</div>
                </div>
                <div className="p-1.5 rounded-xl bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 font-semibold">
                  <div>{emailRemindersData?.summary?.sent || 0}</div>
                  <div className="text-[10px] font-normal">Sent</div>
                </div>
                <div className="p-1.5 rounded-xl bg-rose-500/10 text-rose-700 dark:text-rose-300 font-semibold">
                  <div>{emailRemindersData?.summary?.failed || 0}</div>
                  <div className="text-[10px] font-normal">Failed</div>
                </div>
                <div className="p-1.5 rounded-xl bg-stone-500/10 text-stone-700 dark:text-stone-300 font-semibold">
                  <div>{emailRemindersData?.summary?.cancelled || 0}</div>
                  <div className="text-[10px] font-normal">Cancelled</div>
                </div>
              </div>
            </div>
          </div>

          {/* Upcoming Scheduled Reminders */}
          <div className="p-5 rounded-[26px] apple-glass space-y-3">
            <div className="flex items-center justify-between flex-wrap gap-2">
              <h3 className="font-serif font-bold text-base text-[#1a3324] dark:text-[#faf8f5]">
                Upcoming Scheduled Email Reminders ({emailRemindersData?.upcoming?.length || 0})
              </h3>
              <button
                type="button"
                onClick={() => setShowCustomForm(true)}
                className="px-3 py-1.5 rounded-full apple-btn-primary text-xs font-semibold flex items-center gap-1 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Custom Time</span>
              </button>
            </div>

            {(!emailRemindersData?.upcoming || emailRemindersData.upcoming.length === 0) ? (
              <p className="text-xs text-[#736c5f] dark:text-[#9ea39a] py-4 text-center">
                No upcoming email reminders scheduled. Add a custom time reminder or enable Automatic Daily Reminders.
              </p>
            ) : (
              <div className="space-y-2.5">
                {emailRemindersData.upcoming.map((job) => {
                  const isEditing = editingEmailId === job.id;
                  return (
                    <div key={job.id} className="p-3.5 rounded-2xl apple-glass-subtle flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="min-w-0 space-y-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="px-2 py-0.5 rounded-full bg-sky-500/15 text-sky-700 dark:text-sky-300 text-[10px] font-semibold">
                            Scheduled
                          </span>
                          <span className="px-2 py-0.5 rounded-full bg-[#2d5a3f]/15 text-[#2d5a3f] dark:text-[#74c69d] text-[10px] font-semibold">
                            {job.kind === 'auto_daily' ? `Auto Daily • ${job.slot_label}` : 'Custom Time'}
                          </span>
                          <span className="text-xs font-bold text-[#1a3324] dark:text-[#faf8f5]">
                            {job.custom_label}
                          </span>
                        </div>
                        <p className="text-[11px] text-[#524c41] dark:text-[#b4baa7]">
                          {job.plant_name} • Sends at{' '}
                          <strong>{job.display_time || job.time_input}</strong> ({job.local_date_key} • {job.timezone}) → {job.recipient_email}
                        </p>

                        {isEditing && (
                          <div className="flex flex-wrap items-center gap-2 pt-1.5">
                            <input
                              type="text"
                              value={editingTimeText}
                              onChange={(e) => setEditingTimeText(e.target.value)}
                              placeholder="6:10 AM or 18:10"
                              className="px-2.5 py-1.5 rounded-xl apple-glass text-xs w-40"
                            />
                            <button
                              type="button"
                              onClick={async () => {
                                setEditEmailError('');
                                try {
                                  await onEditCustomEmailReminder(job.id, { timeInput: editingTimeText });
                                  setEditingEmailId(null);
                                  setEmailFeedback(`Updated reminder time to ${editingTimeText} (will NOT send until scheduled time).`);
                                  setTimeout(() => setEmailFeedback(''), 6000);
                                } catch (err) {
                                  setEditEmailError(err.message);
                                }
                              }}
                              className="px-3 py-1 rounded-full apple-btn-primary text-[11px] font-semibold cursor-pointer"
                            >
                              Save Time
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setEditingEmailId(null);
                                setEditEmailError('');
                              }}
                              className="px-2.5 py-1 rounded-full apple-glass-subtle text-[11px] cursor-pointer"
                            >
                              Cancel
                            </button>
                            {editEmailError && <span className="text-[11px] text-rose-600">{editEmailError}</span>}
                          </div>
                        )}
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        {job.kind === 'custom' && onEditCustomEmailReminder && !isEditing && (
                          <button
                            type="button"
                            onClick={() => {
                              setEditingEmailId(job.id);
                              setEditingTimeText(job.time_input || job.normalized_time);
                              setEditEmailError('');
                            }}
                            className="p-2 rounded-full apple-glass text-[#2d5a3f] dark:text-[#74c69d] cursor-pointer"
                            title="Edit reminder time"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                        )}
                        {onCancelEmailReminder && (
                          <button
                            type="button"
                            onClick={() => onCancelEmailReminder(job.id)}
                            className="p-2 rounded-full apple-glass text-amber-700 dark:text-amber-300 cursor-pointer"
                            title="Cancel scheduled reminder"
                          >
                            <XCircle className="w-3.5 h-3.5" />
                          </button>
                        )}
                        {onDeleteEmailReminder && (
                          <button
                            type="button"
                            onClick={() => onDeleteEmailReminder(job.id)}
                            className="p-2 rounded-full apple-glass text-rose-600 cursor-pointer"
                            title="Delete reminder"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Failed & Sent Email History */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="p-5 rounded-[26px] apple-glass space-y-2.5">
              <h4 className="font-serif font-bold text-sm text-[#1a3324] dark:text-[#faf8f5] flex items-center gap-1.5">
                <AlertTriangle className="w-4 h-4 text-rose-600" />
                <span>Failed Delivery Attempts ({emailRemindersData?.failed?.length || 0})</span>
              </h4>
              {(!emailRemindersData?.failed || emailRemindersData.failed.length === 0) ? (
                <p className="text-xs text-[#787265] dark:text-[#9ea39a]">No failed email attempts.</p>
              ) : (
                emailRemindersData.failed.map((job) => (
                  <div key={job.id} className="p-3 rounded-2xl bg-rose-500/10 space-y-1 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-rose-800 dark:text-rose-200">{job.custom_label}</span>
                      <span className="px-2 py-0.5 rounded-full bg-rose-600/20 text-rose-800 dark:text-rose-200 text-[10px] font-semibold">
                        Failed ({job.attempts}/{job.max_attempts})
                      </span>
                    </div>
                    <p className="text-[11px] text-rose-700 dark:text-rose-300">{job.last_error || 'Delivery rejected'}</p>
                  </div>
                ))
              )}
            </div>

            <div className="p-5 rounded-[26px] apple-glass space-y-2.5">
              <h4 className="font-serif font-bold text-sm text-[#1a3324] dark:text-[#faf8f5] flex items-center gap-1.5">
                <Mail className="w-4 h-4 text-[#2d5a3f] dark:text-[#74c69d]" />
                <span>Sent &amp; Cancelled History ({emailRemindersData?.history?.length || 0})</span>
              </h4>
              {(!emailRemindersData?.history || emailRemindersData.history.length === 0) ? (
                <p className="text-xs text-[#787265] dark:text-[#9ea39a]">No sent or cancelled email reminders yet.</p>
              ) : (
                emailRemindersData.history.slice(0, 10).map((job) => (
                  <div key={job.id} className="p-3 rounded-2xl apple-glass-subtle flex items-center justify-between gap-2 text-xs">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                            job.status === 'sent'
                              ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                              : 'bg-stone-500/15 text-stone-700 dark:text-stone-300'
                          }`}
                        >
                          {job.status === 'sent' ? 'Sent' : 'Cancelled'}
                        </span>
                        <span className="font-semibold truncate">{job.custom_label}</span>
                      </div>
                      <p className="text-[11px] text-[#787265] dark:text-[#9ea39a] truncate mt-0.5">
                        {job.plant_name} • {job.status === 'sent' ? `Sent ${formatInUserTimezone(job.sent_at)}` : job.last_error}
                      </p>
                    </div>
                    {onDeleteEmailReminder && (
                      <button
                        type="button"
                        onClick={() => onDeleteEmailReminder(job.id)}
                        className="p-1.5 rounded-full text-[#878071] hover:text-rose-600 cursor-pointer"
                        title="Remove from history"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
