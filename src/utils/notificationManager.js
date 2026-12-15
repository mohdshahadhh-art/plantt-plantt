// Notification Engine: Web Push Notifications + Service Worker (iOS & Android) + In-App Toast System + Audio Alert

import { playNotificationSound } from './audioUtils';
import { isWithinQuietHours, normalizeUserId } from './reminderCore';
import { getCachedPreferences } from './notificationService';

function getDispatchedCacheKey(userId = null) {
  const safeId = normalizeUserId(userId);
  return `plant_notified_cache_${safeId}`;
}

function getDispatchedCache(userId = null) {
  try {
    const raw = localStorage.getItem(getDispatchedCacheKey(userId));
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

function saveDispatchedCache(cache, userId = null) {
  try {
    localStorage.setItem(getDispatchedCacheKey(userId), JSON.stringify(cache));
  } catch (e) {
    console.debug('Failed to save notified cache', e);
  }
}

// Device & Environment Detection
export function isIOS() {
  return (
    typeof window !== 'undefined' &&
    (/iPad|iPhone|iPod/.test(navigator.userAgent) ||
      (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1))
  );
}

export function isStandalone() {
  return (
    typeof window !== 'undefined' &&
    (Boolean(window.navigator.standalone) || window.matchMedia('(display-mode: standalone)').matches)
  );
}

export function isNotificationSupported() {
  if (typeof window === 'undefined') return false;
  if ('Notification' in window) return true;
  if (isIOS() && 'serviceWorker' in navigator) return true;
  return false;
}

export function getNotificationPermission() {
  if (isIOS() && !isStandalone()) {
    return 'ios-requires-homescreen';
  }
  if (!isNotificationSupported()) {
    return 'unsupported';
  }
  return Notification.permission;
}

export async function requestNotificationPermission() {
  if (isIOS() && !isStandalone()) {
    return 'ios-requires-homescreen';
  }
  if (!isNotificationSupported()) {
    return 'unsupported';
  }

  try {
    return await Notification.requestPermission();
  } catch (err) {
    console.error('Error requesting notification permission:', err);
    return 'denied';
  }
}

export async function triggerNativeNotification(title, options = {}) {
  const perm = getNotificationPermission();
  if (perm !== 'granted') {
    return false;
  }

  const defaultOptions = {
    icon: '/favicon.svg',
    badge: '/favicon.svg',
    tag: options.tag || 'plant-care',
    silent: false,
    requireInteraction: false,
    data: {
      actionUrl: options.actionUrl || '/'
    },
    ...options
  };

  if ('serviceWorker' in navigator) {
    try {
      const reg = await navigator.serviceWorker.ready;
      if (reg && typeof reg.showNotification === 'function') {
        await reg.showNotification(title, defaultOptions);
        return true;
      }
    } catch (swErr) {
      console.warn('Service worker notification fallback:', swErr);
    }
  }

  if ('Notification' in window) {
    try {
      const notification = new Notification(title, defaultOptions);
      notification.onclick = () => {
        window.focus();
        if (options.onClick) options.onClick();
        notification.close();
      };
      setTimeout(() => {
        try {
          notification.close();
        } catch {}
      }, 8000);
      return true;
    } catch (notifErr) {
      console.warn('Desktop notification constructor failed:', notifErr);
    }
  }

  return false;
}

export async function sendTestNotification(actionUrl = '/') {
  const perm = getNotificationPermission();

  if (perm === 'ios-requires-homescreen') {
    return {
      success: false,
      reason: 'On iPhone, tap Share [↑] -> "Add to Home Screen" first to enable notifications.'
    };
  }

  if (perm !== 'granted') {
    const result = await requestNotificationPermission();
    if (result !== 'granted') {
      return {
        success: false,
        reason:
          result === 'ios-requires-homescreen'
            ? 'On iPhone, tap Share [↑] -> "Add to Home Screen" first.'
            : 'Notification permission was not granted.'
      };
    }
  }

  playNotificationSound();
  const sent = await triggerNativeNotification('🌿 Chène Botanical Alert', {
    body: 'Notifications are active! You will receive timely reminders for watering, fertilizing, and care tasks.',
    tag: 'test-notification',
    actionUrl
  });

  if (sent) {
    return { success: true, reason: 'Notification sent successfully to your device!' };
  }
  return { success: true, reason: 'Audio and in-app alerts are active.' };
}

/**
 * Dispatches newly generated persistent notifications to browser push + toast + sound,
 * strictly respecting user preferences, quiet hours, and deduplication cache.
 */
export function dispatchGeneratedNotifications(notifications, userId, addToast, onOpenPlant = null) {
  if (!Array.isArray(notifications) || notifications.length === 0) return;

  const prefs = getCachedPreferences(userId);
  if (!prefs.notifications_enabled) return;
  if (isWithinQuietHours(new Date(), prefs.quiet_hours, prefs.timezone)) return;

  const dispatched = getDispatchedCache(userId);
  let playedAudio = false;
  let dirty = false;

  for (const notif of notifications) {
    if (notif.is_read || notif.status === 'completed' || notif.status === 'dismissed') {
      continue;
    }
    const cacheKey = notif.dedupe_key || notif.id;
    if (dispatched[cacheKey]) continue;

    dispatched[cacheKey] = new Date().toISOString();
    dirty = true;

    if (!playedAudio) {
      playNotificationSound();
      playedAudio = true;
    }

    if (prefs.browser_push_enabled) {
      triggerNativeNotification(notif.title, {
        body: notif.message,
        tag: cacheKey,
        actionUrl: notif.action_url || '/',
        onClick: () => {
          if (onOpenPlant && notif.plant_id) onOpenPlant(notif.plant_id);
        }
      });
    }

    if (addToast) {
      addToast({
        id: `toast-${notif.id}`,
        type: notif.status === 'overdue' ? 'warning' : 'info',
        title: notif.title,
        message: notif.message,
        plantId: notif.plant_id,
        activity: notif.care_activity,
        timestamp: notif.created_at
      });
    }
  }

  if (dirty) {
    saveDispatchedCache(dispatched, userId);
  }
}
