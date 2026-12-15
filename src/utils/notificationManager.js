// Notification Engine: Web Push Notifications + Service Worker (iOS & Android) + In-App Toast System + Audio Alert

import { playNotificationSound } from './audioUtils';
import { collectGardenTasks } from './dateUtils';

function getNotifiedCacheKey(userId = null) {
  const safeId = userId ? String(userId).toLowerCase().trim().replace(/[^a-z0-9_.-]/g, '_') : 'guest';
  return `plant_notified_cache_${safeId}`;
}

// Read previously notified cache from localStorage
function getNotifiedCache(userId = null) {
  try {
    const raw = localStorage.getItem(getNotifiedCacheKey(userId));
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

function saveNotifiedCache(cache, userId = null) {
  try {
    localStorage.setItem(getNotifiedCacheKey(userId), JSON.stringify(cache));
  } catch (e) {
    console.debug('Failed to save notified cache', e);
  }
}

// Device & Environment Detection
export function isIOS() {
  return typeof window !== 'undefined' && (
    /iPad|iPhone|iPod/.test(navigator.userAgent) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
  );
}

export function isStandalone() {
  return typeof window !== 'undefined' && (
    Boolean(window.navigator.standalone) ||
    window.matchMedia('(display-mode: standalone)').matches
  );
}

// Check if browser notifications are supported
export function isNotificationSupported() {
  if (typeof window === 'undefined') return false;
  if ('Notification' in window) return true;
  // iOS 16.4+ in standalone PWA mode exposes Notification via Service Worker
  if (isIOS() && 'serviceWorker' in navigator) return true;
  return false;
}

// Get current permission status: 'default', 'granted', 'denied', 'unsupported', or 'ios-requires-homescreen'
export function getNotificationPermission() {
  if (isIOS() && !isStandalone()) {
    return 'ios-requires-homescreen';
  }
  if (!isNotificationSupported()) {
    return 'unsupported';
  }
  return Notification.permission;
}

// Request permission from the user
export async function requestNotificationPermission() {
  if (isIOS() && !isStandalone()) {
    return 'ios-requires-homescreen';
  }
  if (!isNotificationSupported()) {
    return 'unsupported';
  }

  try {
    const permission = await Notification.requestPermission();
    return permission;
  } catch (err) {
    console.error('Error requesting notification permission:', err);
    return 'denied';
  }
}

// Send a native OS / browser notification via Service Worker (supports iOS Safari 16.4+ & Android Chrome)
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
    ...options
  };

  // Primary Path for iOS & Android: Service Worker registration.showNotification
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

  // Fallback for Desktop Browsers
  if ('Notification' in window) {
    try {
      const notification = new Notification(title, defaultOptions);
      notification.onclick = () => {
        window.focus();
        notification.close();
      };
      setTimeout(() => {
        try { notification.close(); } catch (e) {}
      }, 8000);
      return true;
    } catch (notifErr) {
      console.warn('Desktop notification constructor failed:', notifErr);
    }
  }

  return false;
}

// Send an immediate test notification
export async function sendTestNotification() {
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
        reason: result === 'ios-requires-homescreen'
          ? 'On iPhone, tap Share [↑] -> "Add to Home Screen" first.'
          : 'Notification permission was not granted.'
      };
    }
  }

  playNotificationSound();
  const sent = await triggerNativeNotification('🌿 Chène Plant Care Alert', {
    body: 'Notifications are active! You will receive timely alerts for watering, fertilizing, and pruning.',
    tag: 'test-notification'
  });

  if (sent) {
    return { success: true, reason: 'Notification sent successfully to your device!' };
  } else {
    return { success: true, reason: 'Audio and in-app alerts are active.' };
  }
}

// Periodic Reminder Engine: Evaluates overdue & due-today tasks
export function checkAndNotifyDueTasks(plants, isWinterMode, addToast, userId = null) {
  const tasks = collectGardenTasks(plants, isWinterMode);
  const now = new Date();
  const todayStr = now.toISOString().slice(0, 10);
  const notifiedCache = getNotifiedCache(userId);

  let hasNotifiedAudio = false;

  tasks.forEach((task) => {
    if (task.status !== 'overdue' && task.status !== 'due-today') {
      return;
    }

    const taskKey = `${task.plantId}-${task.activity}-${todayStr}`;
    if (notifiedCache[taskKey]) {
      return;
    }

    // Mark as notified for today
    notifiedCache[taskKey] = new Date().toISOString();

    const isOverdue = task.status === 'overdue';
    const title = isOverdue
      ? `🚨 Overdue: ${task.plantName} needs ${task.activity}!`
      : `🌱 Due Today: Time to ${task.activity} ${task.plantName}`;

    const body = `${task.plantName} (${task.plantSpecies}) is scheduled for ${task.activity}. Topsoil: ${task.interval} day cycle.`;

    // 1. Play soothing acoustic bell chime once per check cycle
    if (!hasNotifiedAudio) {
      playNotificationSound();
      hasNotifiedAudio = true;
    }

    // 2. Trigger native OS / Phone notification (Service Worker)
    triggerNativeNotification(title, {
      body,
      tag: taskKey
    });

    // 3. Emit in-app toast notification
    if (addToast) {
      addToast({
        id: `toast-${taskKey}`,
        type: isOverdue ? 'warning' : 'info',
        title,
        message: body,
        plantId: task.plantId,
        activity: task.activity,
        timestamp: new Date().toISOString()
      });
    }
  });

  saveNotifiedCache(notifiedCache, userId);
}
