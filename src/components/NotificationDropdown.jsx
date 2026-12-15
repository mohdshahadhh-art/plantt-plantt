import React, { useState, useMemo } from 'react';
import {
  Bell,
  Check,
  Clock,
  CheckCheck,
  Droplets,
  Zap,
  Scissors,
  CloudRain,
  Sun,
  RefreshCw,
  Sparkles,
  Trash2,
  SlidersHorizontal,
  ArrowRight
} from 'lucide-react';
import { CARE_ACTIVITY_TYPES } from '../data/plantCareEncyclopedia';
import { getNotificationPermission, requestNotificationPermission, sendTestNotification } from '../utils/notificationManager';
import { playWaterSound, playGentleTap } from '../utils/audioUtils';
import { resolvePlantImageUrl, handlePlantImageError } from '../utils/imageUtils';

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

export default function NotificationDropdown({
  notifications = [],
  plants = [],
  preferences,
  onClose,
  onMarkRead,
  onMarkAllRead,
  onDeleteNotification,
  onClearAll,
  onCompleteFromNotification,
  onSnoozeTask,
  onOpenPlant,
  onOpenFullHistory,
  onOpenNotificationSettings
}) {
  const [permission, setPermission] = useState(getNotificationPermission());
  const [testResult, setTestResult] = useState(null);
  const [snoozeMenuOpenFor, setSnoozeMenuOpenFor] = useState(null);
  const [activeFilter, setActiveFilter] = useState('all'); // 'all' | 'unread' | 'watering' | 'fertilizer' | 'other'

  const unreadCount = useMemo(
    () => notifications.filter((n) => !n.is_read).length,
    [notifications]
  );

  const filtered = useMemo(() => {
    return notifications
      .filter((n) => {
        if (activeFilter === 'unread') return !n.is_read;
        if (activeFilter === 'watering') return n.notification_type === 'watering';
        if (activeFilter === 'fertilizer') return n.notification_type === 'fertilizer';
        if (activeFilter === 'other') {
          return n.notification_type !== 'watering' && n.notification_type !== 'fertilizer';
        }
        return true;
      })
      .slice(0, 12);
  }, [notifications, activeFilter]);

  const handleRequestPermission = async () => {
    playGentleTap();
    const res = await requestNotificationPermission();
    setPermission(res);
  };

  const handleTestAlert = async () => {
    playWaterSound();
    const res = await sendTestNotification();
    setTestResult(res.reason);
    setTimeout(() => setTestResult(null), 4000);
  };

  const formatShortTime = (iso) => {
    if (!iso) return '';
    try {
      return new Date(iso).toLocaleString(undefined, {
        timeZone: preferences?.timezone || undefined,
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
      });
    } catch {
      return '';
    }
  };

  return (
    <div className="fixed inset-x-3 top-18 sm:absolute sm:inset-auto sm:right-0 sm:top-full sm:mt-2 sm:w-[410px] max-w-[calc(100vw-1.5rem)] apple-glass-modal rounded-[26px] z-50 overflow-hidden text-[#1f2421] dark:text-[#faf8f5] font-sans">
      {/* Header */}
      <div className="p-4 border-b border-black/5 dark:border-white/10 apple-glass-subtle flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-8 h-8 rounded-full bg-[#2d5a3f]/15 text-[#2d5a3f] dark:text-[#74c69d] flex items-center justify-center shrink-0">
            <Bell className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <h3 className="font-serif font-bold text-base text-[#1a3324] dark:text-[#faf8f5] leading-tight">
              Care Notifications
            </h3>
            <p className="text-xs text-[#6e675b] dark:text-[#9ea39a] truncate">
              {unreadCount === 0 ? 'All caught up' : `${unreadCount} unread reminder${unreadCount === 1 ? '' : 's'}`}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {unreadCount > 0 && onMarkAllRead && (
            <button
              onClick={() => {
                playGentleTap();
                onMarkAllRead();
              }}
              className="flex items-center gap-1 px-2.5 py-1 apple-btn-primary text-[11px] font-semibold rounded-full cursor-pointer"
              title="Mark all notifications as read"
            >
              <CheckCheck className="w-3 h-3" />
              <span>Read All</span>
            </button>
          )}

          {onOpenNotificationSettings && (
            <button
              onClick={() => {
                playGentleTap();
                onClose();
                onOpenNotificationSettings();
              }}
              className="p-1.5 rounded-full apple-glass-subtle text-[#5b5549] dark:text-[#a8b3aa] hover:text-[#2d5a3f] cursor-pointer"
              title="Notification Settings"
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Filter Pills */}
      <div className="px-3 py-2 border-b border-black/5 dark:border-white/10 flex items-center gap-1 overflow-x-auto text-[11px]">
        {[
          { id: 'all', label: 'All' },
          { id: 'unread', label: `Unread (${unreadCount})` },
          { id: 'watering', label: 'Watering' },
          { id: 'fertilizer', label: 'Fertilizing' },
          { id: 'other', label: 'Other' }
        ].map((tab) => (
          <button
            key={tab.id}
            onClick={() => {
              playGentleTap();
              setActiveFilter(tab.id);
            }}
            className={`px-2.5 py-1 rounded-full shrink-0 font-medium cursor-pointer transition-all ${
              activeFilter === tab.id
                ? 'apple-btn-primary'
                : 'apple-glass-subtle text-[#5b5549] dark:text-[#9ea39a]'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Browser Push Status Banner */}
      <div className="px-4 py-2 border-b border-black/5 dark:border-white/10 flex items-center justify-between text-[11px] bg-[#2d5a3f]/5">
        <div className="flex items-center gap-1.5">
          <span className={`w-2 h-2 rounded-full ${permission === 'granted' ? 'bg-[#2d5a3f]' : 'bg-amber-500'}`}></span>
          <span className="text-[#635d51] dark:text-[#9ea39a]">Push:</span>
          <strong className="text-[#1a3324] dark:text-[#74c69d] capitalize font-semibold">
            {permission === 'ios-requires-homescreen' ? 'Home Screen Req.' : permission}
          </strong>
        </div>

        {permission !== 'granted' && permission !== 'ios-requires-homescreen' ? (
          <button
            onClick={handleRequestPermission}
            className="px-2.5 py-0.5 apple-btn-primary font-medium text-[11px] rounded-full cursor-pointer"
          >
            Enable Push
          </button>
        ) : (
          <button
            onClick={handleTestAlert}
            className="px-2.5 py-0.5 apple-glass-subtle text-[11px] font-medium text-[#524c41] dark:text-[#9ea39a] rounded-full cursor-pointer"
          >
            Send Test
          </button>
        )}
      </div>

      {testResult && (
        <div className="px-4 py-1.5 bg-[#2d5a3f]/10 text-[#2d5a3f] dark:text-[#74c69d] text-xs font-medium border-b border-[#2d5a3f]/20">
          ✓ {testResult}
        </div>
      )}

      {/* List of Notifications */}
      <div className="max-h-80 overflow-y-auto divide-y divide-black/5 dark:divide-white/10">
        {filtered.length === 0 ? (
          <div className="p-8 text-center text-[#736c5f]">
            <div className="w-10 h-10 rounded-full bg-[#2d5a3f]/10 text-[#2d5a3f] dark:text-[#74c69d] flex items-center justify-center mx-auto mb-2 font-serif text-lg font-bold">
              ✓
            </div>
            <p className="text-sm font-serif font-bold text-[#1a3324] dark:text-[#faf8f5]">
              No notifications here
            </p>
            <p className="text-xs text-[#878071] mt-0.5">
              Your plants are happy and schedules are monitored.
            </p>
          </div>
        ) : (
          filtered.map((notif) => {
            const Icon = iconMap[notif.care_activity] || Bell;
            const plant = plants.find((p) => p.id === notif.plant_id);
            const actInfo = CARE_ACTIVITY_TYPES[notif.care_activity] || {
              name: notif.care_activity || 'Care',
              verb: 'Done'
            };
            const isOverdue = notif.status === 'overdue';
            const isCompleted = notif.status === 'completed';
            const isSnoozing = snoozeMenuOpenFor === notif.id;

            return (
              <div
                key={notif.id}
                className={`p-3.5 flex items-start gap-3 transition-colors ${
                  !notif.is_read
                    ? isOverdue
                      ? 'bg-[#fff5ee]/70 dark:bg-[#2a1710]/60'
                      : 'bg-[#eef7f1]/55 dark:bg-[#18261d]/55'
                    : 'hover:bg-white/40 dark:hover:bg-white/5'
                }`}
              >
                <div
                  onClick={() => {
                    if (!notif.is_read && onMarkRead) onMarkRead(notif.id, true);
                    if (notif.plant_id && onOpenPlant) {
                      onClose();
                      onOpenPlant(notif.plant_id);
                    }
                  }}
                  className="relative shrink-0 cursor-pointer"
                >
                  <img
                    src={resolvePlantImageUrl(plant?.imageUrl)}
                    onError={handlePlantImageError}
                    alt={notif.plant_name || 'Plant'}
                    className="w-10 h-10 rounded-xl object-cover border border-white/60 dark:border-white/15"
                  />
                  <span className="absolute -bottom-1 -right-1 w-4 h-4 rounded-full bg-[#2d5a3f] text-white flex items-center justify-center">
                    <Icon className="w-2.5 h-2.5" />
                  </span>
                </div>

                <div
                  onClick={() => {
                    if (!notif.is_read && onMarkRead) onMarkRead(notif.id, true);
                    if (notif.plant_id && onOpenPlant) {
                      onClose();
                      onOpenPlant(notif.plant_id);
                    }
                  }}
                  className="flex-1 min-w-0 cursor-pointer"
                >
                  <div className="flex items-center gap-1.5">
                    {!notif.is_read && (
                      <span className="w-2 h-2 rounded-full bg-[#2d5a3f] dark:bg-[#74c69d] shrink-0" />
                    )}
                    <p className="font-serif font-bold text-sm text-[#1a3324] dark:text-[#faf8f5] truncate">
                      {notif.title}
                    </p>
                  </div>

                  <p className="text-[11px] text-[#524c41] dark:text-[#9ea39a] line-clamp-2 mt-0.5">
                    {notif.message}
                  </p>

                  <div className="flex items-center gap-2 mt-1 text-[10px] text-[#787265] dark:text-[#8c968e]">
                    <span>{formatShortTime(notif.created_at)}</span>
                    {isCompleted && (
                      <span className="text-[#2d5a3f] dark:text-[#74c69d] font-semibold">• Done</span>
                    )}
                    {isOverdue && !isCompleted && (
                      <span className="text-[#c2410c] font-semibold">• Overdue</span>
                    )}
                  </div>
                </div>

                {/* Quick Actions */}
                <div className="flex items-center gap-1 shrink-0 relative">
                  {!isCompleted && notif.plant_id && notif.care_activity && notif.care_activity !== 'custom' && (
                    <button
                      onClick={() => onCompleteFromNotification(notif)}
                      className="p-1.5 rounded-full apple-btn-primary cursor-pointer"
                      title={`Mark ${actInfo.name} done`}
                    >
                      <Check className="w-3 h-3" />
                    </button>
                  )}

                  {!isCompleted && notif.plant_id && notif.care_activity && notif.care_activity !== 'custom' && (
                    <button
                      onClick={() => {
                        playGentleTap();
                        setSnoozeMenuOpenFor(isSnoozing ? null : notif.id);
                      }}
                      className="p-1.5 rounded-full apple-glass-subtle text-[#736c5f] hover:text-[#2d5a3f] cursor-pointer"
                      title="Snooze"
                    >
                      <Clock className="w-3 h-3" />
                    </button>
                  )}

                  <button
                    onClick={() => {
                      playGentleTap();
                      onDeleteNotification(notif.id);
                    }}
                    className="p-1.5 rounded-full apple-glass-subtle text-[#878071] hover:text-rose-600 cursor-pointer"
                    title="Delete"
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>

                  {isSnoozing && (
                    <div className="absolute right-0 top-9 w-36 apple-glass-elevated rounded-2xl py-1 text-xs z-30">
                      <div className="px-3 py-1 text-[10px] font-semibold text-[#878071] border-b border-black/5 dark:border-white/10">
                        Snooze for:
                      </div>
                      <button
                        onClick={() => {
                          onSnoozeTask(notif.plant_id, notif.care_activity, 1, 'hours');
                          onMarkRead(notif.id, true);
                          setSnoozeMenuOpenFor(null);
                        }}
                        className="w-full text-left px-3 py-1.5 hover:bg-white/50 dark:hover:bg-white/10 cursor-pointer"
                      >
                        + 1 hour
                      </button>
                      <button
                        onClick={() => {
                          onSnoozeTask(notif.plant_id, notif.care_activity, 1, 'days');
                          onMarkRead(notif.id, true);
                          setSnoozeMenuOpenFor(null);
                        }}
                        className="w-full text-left px-3 py-1.5 hover:bg-white/50 dark:hover:bg-white/10 cursor-pointer"
                      >
                        Tomorrow
                      </button>
                      <button
                        onClick={() => {
                          onSnoozeTask(notif.plant_id, notif.care_activity, 3, 'days');
                          onMarkRead(notif.id, true);
                          setSnoozeMenuOpenFor(null);
                        }}
                        className="w-full text-left px-3 py-1.5 hover:bg-white/50 dark:hover:bg-white/10 cursor-pointer"
                      >
                        + 3 days
                      </button>
                    </div>
                  )}
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Footer */}
      <div className="p-3 apple-glass-subtle border-t border-black/5 dark:border-white/10 flex items-center justify-between gap-2 text-xs">
        {notifications.length > 0 && onClearAll ? (
          <button
            onClick={() => {
              playGentleTap();
              onClearAll();
            }}
            className="text-rose-600 hover:underline font-medium cursor-pointer"
          >
            Clear all
          </button>
        ) : (
          <span />
        )}

        <div className="flex items-center gap-3">
          {onOpenFullHistory && (
            <button
              onClick={() => {
                playGentleTap();
                onClose();
                onOpenFullHistory();
              }}
              className="text-[#2d5a3f] dark:text-[#74c69d] font-semibold hover:underline inline-flex items-center gap-1 cursor-pointer"
            >
              <span>Full Notification Center</span>
              <ArrowRight className="w-3 h-3" />
            </button>
          )}
          <button
            onClick={onClose}
            className="text-[#736c5f] hover:text-[#1a3324] dark:hover:text-white font-medium cursor-pointer"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
