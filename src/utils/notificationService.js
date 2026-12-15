// Client Notification, Schedule, Preferences & Offline Sync Service
// Coordinates Backend API + Supabase Realtime/Tables + Offline Local-First Evaluation

import {
  normalizeUserId,
  getBrowserTimezone,
  createDefaultPreferences,
  computeNextReminderAt,
  evaluateSchedulesDue
} from './reminderCore';
import { getSupabaseClient } from './cloudSync';

const NOTIF_STORAGE_PREFIX = 'chene_notifications_cache_';
const SCHED_STORAGE_PREFIX = 'chene_schedules_cache_';
const PREFS_STORAGE_PREFIX = 'chene_preferences_cache_';
const OFFLINE_QUEUE_PREFIX = 'chene_offline_notif_queue_';

function readJson(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function writeJson(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch (err) {
    console.warn('[NotificationService] Storage write failed:', err);
  }
}

export function getCachedNotifications(userId) {
  const uid = normalizeUserId(userId);
  return readJson(`${NOTIF_STORAGE_PREFIX}${uid}`, []);
}

export function setCachedNotifications(userId, items) {
  const uid = normalizeUserId(userId);
  writeJson(`${NOTIF_STORAGE_PREFIX}${uid}`, Array.isArray(items) ? items : []);
}

export function getCachedSchedules(userId) {
  const uid = normalizeUserId(userId);
  return readJson(`${SCHED_STORAGE_PREFIX}${uid}`, []);
}

export function setCachedSchedules(userId, items) {
  const uid = normalizeUserId(userId);
  writeJson(`${SCHED_STORAGE_PREFIX}${uid}`, Array.isArray(items) ? items : []);
}

export function getCachedPreferences(userId, userEmail = '') {
  const uid = normalizeUserId(userId);
  const stored = readJson(`${PREFS_STORAGE_PREFIX}${uid}`, null);
  const resolvedEmail = userEmail && userEmail.includes('@') ? userEmail : (uid.includes('@') && !uid.startsWith('guest') ? uid : '');
  if (!stored) {
    return createDefaultPreferences(resolvedEmail || uid, getBrowserTimezone());
  }
  if (!stored.email_address && resolvedEmail) {
    return {
      ...stored,
      email_address: resolvedEmail,
      email_enabled: stored.email_user_toggled ? stored.email_enabled : true
    };
  }
  return stored;
}

export function setCachedPreferences(userId, prefs) {
  const uid = normalizeUserId(userId);
  writeJson(`${PREFS_STORAGE_PREFIX}${uid}`, prefs);
}

function enqueueOfflineAction(userId, action) {
  const uid = normalizeUserId(userId);
  const key = `${OFFLINE_QUEUE_PREFIX}${uid}`;
  const queue = readJson(key, []);
  queue.push({ ...action, queuedAt: new Date().toISOString() });
  writeJson(key, queue);
}

async function apiRequest(url, options = {}) {
  const res = await fetch(url, {
    headers: { 'Content-Type': 'application/json', ...(options.headers || {}) },
    ...options
  });
  const contentType = res.headers.get('content-type') || '';
  if (!contentType.includes('application/json')) {
    throw new Error('Backend API unavailable (non-JSON response)');
  }
  const json = await res.json();
  if (!res.ok || json.success === false) {
    throw new Error(json.error || `Request failed (${res.status})`);
  }
  return json;
}

/**
 * Builds local reminder schedules cleanly for offline fallback mode.
 */
function buildLocalSchedulesForPlants(userId, plants, prefs, isWinterMode = false) {
  const uid = normalizeUserId(userId);
  const existing = getCachedSchedules(uid);
  const plantIds = new Set((plants || []).map((p) => String(p.id)));
  const retainedCustom = existing.filter((s) => s.is_custom && plantIds.has(s.plant_id));
  const careActivities = ['water', 'fertilize', 'prune', 'mist', 'rotate', 'repot'];
  const next = [];

  for (const plant of plants || []) {
    if (!plant?.id) continue;
    const pid = String(plant.id);
    for (const act of careActivities) {
      const freq = Number(plant.intervals?.[act]);
      if (!freq || freq <= 0) continue;
      const sid = `sched-${uid}-${pid}-${act}`;
      const prev = existing.find((s) => s.id === sid);
      const lastCompleted = plant.lastCare?.[act] || prev?.last_completed_at || null;
      const snoozedUntil = plant.snoozedUntil?.[act] || null;
      next.push({
        id: sid,
        user_id: uid,
        plant_id: pid,
        plant_name: plant.name || 'Plant',
        care_type: act,
        custom_label: null,
        frequency: freq,
        preferred_time: prefs.preferred_time,
        next_reminder_at: computeNextReminderAt({
          lastCompletedAt: lastCompleted,
          frequencyDays: freq,
          careType: act,
          preferredTime: prefs.preferred_time,
          timezone: prefs.timezone,
          isWinterMode,
          snoozedUntil
        }),
        last_completed_at: lastCompleted,
        is_active: prev ? prev.is_active : true,
        is_custom: false,
        updated_at: new Date().toISOString()
      });
    }
  }

  return [...retainedCustom, ...next];
}

/**
 * Runs offline catch-up evaluation on cached schedules so reminders still trigger when offline.
 */
export function runLocalOfflineScheduler(userId, plants, isWinterMode = false) {
  const uid = normalizeUserId(userId);
  const prefs = getCachedPreferences(uid);
  const schedules = plants
    ? buildLocalSchedulesForPlants(uid, plants, prefs, isWinterMode)
    : getCachedSchedules(uid);

  const notifications = getCachedNotifications(uid);
  const { created } = evaluateSchedulesDue({
    schedules,
    existingNotifications: notifications,
    preferences: prefs,
    now: new Date()
  });

  const mergedNotifications = created.length > 0 ? [...created, ...notifications] : notifications;
  setCachedSchedules(uid, schedules);
  if (created.length > 0) {
    setCachedNotifications(uid, mergedNotifications);
  }

  return {
    notifications: mergedNotifications,
    schedules,
    preferences: prefs,
    newlyCreated: created
  };
}

export async function flushOfflineQueue(userId) {
  const uid = normalizeUserId(userId);
  const key = `${OFFLINE_QUEUE_PREFIX}${uid}`;
  const queue = readJson(key, []);
  if (!queue.length) return { flushed: 0 };

  const remaining = [];
  let flushed = 0;

  for (const item of queue) {
    try {
      await apiRequest(item.url, {
        method: item.method,
        body: item.body ? JSON.stringify(item.body) : undefined
      });
      flushed++;
    } catch {
      remaining.push(item);
    }
  }

  writeJson(key, remaining);
  return { flushed, remaining: remaining.length };
}

export async function fetchNotificationCenterData(userId, plants = null, isWinterMode = false, userEmail = '') {
  const uid = normalizeUserId(userId);
  const browserTz = getBrowserTimezone();

  try {
    await flushOfflineQueue(uid);

    const emailQuery = userEmail ? `&email=${encodeURIComponent(userEmail)}` : '';
    const [notifRes, schedRes, prefRes, emailRemRes] = await Promise.all([
      apiRequest(`/api/notifications?userId=${encodeURIComponent(uid)}`),
      apiRequest(`/api/schedules?userId=${encodeURIComponent(uid)}`),
      apiRequest(`/api/preferences?userId=${encodeURIComponent(uid)}&timezone=${encodeURIComponent(browserTz)}${emailQuery}`),
      apiRequest(`/api/email-reminders?userId=${encodeURIComponent(uid)}&timezone=${encodeURIComponent(browserTz)}${emailQuery}`).catch(() => null)
    ]);

    setCachedNotifications(uid, notifRes.notifications || []);
    setCachedSchedules(uid, schedRes.schedules || []);
    setCachedPreferences(uid, prefRes.preferences || getCachedPreferences(uid, userEmail));

    return {
      notifications: notifRes.notifications || [],
      unreadCount: notifRes.unreadCount || 0,
      schedules: schedRes.schedules || [],
      preferences: prefRes.preferences,
      schedulerMeta: notifRes.schedulerMeta || null,
      emailStatus: emailRemRes?.emailStatus || notifRes.emailStatus || prefRes.emailStatus || null,
      emailRemindersData: emailRemRes || null,
      source: 'backend'
    };
  } catch {
    // Try Supabase tables directly (e.g. static Vercel deployment) before offline cache
    const supabase = getSupabaseClient();
    if (supabase && (typeof navigator === 'undefined' || navigator.onLine !== false)) {
      try {
        const [{ data: notifs, error: nErr }, { data: scheds, error: sErr }, { data: pref, error: pErr }] =
          await Promise.all([
            supabase.from('notifications').select('*').eq('user_id', uid).order('created_at', { ascending: false }),
            supabase.from('reminder_schedules').select('*').eq('user_id', uid),
            supabase.from('notification_preferences').select('*').eq('user_id', uid).maybeSingle()
          ]);

        if (!nErr && !sErr && !pErr && Array.isArray(notifs)) {
          const prefs = pref || getCachedPreferences(uid);
          const mergedNotifs = notifs;
          const activeSchedules = scheds?.length ? scheds : buildLocalSchedulesForPlants(uid, plants, prefs, isWinterMode);

          setCachedNotifications(uid, mergedNotifs);
          setCachedSchedules(uid, activeSchedules);
          setCachedPreferences(uid, prefs);

          return {
            notifications: mergedNotifs,
            unreadCount: mergedNotifs.filter((n) => !n.is_read).length,
            schedules: activeSchedules,
            preferences: prefs,
            schedulerMeta: null,
            source: 'supabase'
          };
        }
      } catch {
        // Fall through to offline local engine
      }
    }

    const offline = runLocalOfflineScheduler(uid, plants, isWinterMode);
    return {
      notifications: offline.notifications,
      unreadCount: offline.notifications.filter((n) => !n.is_read).length,
      schedules: offline.schedules,
      preferences: offline.preferences,
      schedulerMeta: null,
      source: 'offline',
      newlyCreated: offline.newlyCreated
    };
  }
}

export async function syncSchedulesWithBackend(userId, plants, isWinterMode = false, userEmail = '') {
  const uid = normalizeUserId(userId);
  const timezone = getBrowserTimezone();

  try {
    const res = await apiRequest('/api/notifications/sync-schedules', {
      method: 'POST',
      body: JSON.stringify({ userId: uid, plants, isWinterMode, timezone, userEmail })
    });
    if (res.schedules) setCachedSchedules(uid, res.schedules);
    if (res.generatedNotifications?.length > 0) {
      const existing = getCachedNotifications(uid);
      const deduped = [
        ...res.generatedNotifications,
        ...existing.filter((e) => !res.generatedNotifications.some((g) => g.id === e.id))
      ];
      setCachedNotifications(uid, deduped);
    }
    return { ok: true, ...res };
  } catch {
    const offline = runLocalOfflineScheduler(uid, plants, isWinterMode);
    return { ok: true, offline: true, schedules: offline.schedules, generatedNotifications: offline.newlyCreated };
  }
}

export async function markNotificationRead(userId, notificationId, isRead = true) {
  const uid = normalizeUserId(userId);
  const updated = getCachedNotifications(uid).map((n) =>
    n.id === notificationId ? { ...n, is_read: isRead } : n
  );
  setCachedNotifications(uid, updated);

  const url = `/api/notifications/${encodeURIComponent(notificationId)}`;
  const body = { userId: uid, is_read: isRead };

  try {
    await apiRequest(url, { method: 'PATCH', body: JSON.stringify(body) });
  } catch {
    const supabase = getSupabaseClient();
    if (supabase) {
      await supabase.from('notifications').update({ is_read: isRead }).eq('id', notificationId).eq('user_id', uid).catch(() => {});
    } else {
      enqueueOfflineAction(uid, { url, method: 'PATCH', body });
    }
  }
  return updated;
}

export async function markAllNotificationsRead(userId) {
  const uid = normalizeUserId(userId);
  const updated = getCachedNotifications(uid).map((n) => ({ ...n, is_read: true }));
  setCachedNotifications(uid, updated);

  const url = '/api/notifications/mark-all-read';
  const body = { userId: uid };
  try {
    await apiRequest(url, { method: 'POST', body: JSON.stringify(body) });
  } catch {
    const supabase = getSupabaseClient();
    if (supabase) {
      await supabase.from('notifications').update({ is_read: true }).eq('user_id', uid).catch(() => {});
    } else {
      enqueueOfflineAction(uid, { url, method: 'POST', body });
    }
  }
  return updated;
}

export async function deleteNotificationById(userId, notificationId) {
  const uid = normalizeUserId(userId);
  const updated = getCachedNotifications(uid).filter((n) => n.id !== notificationId);
  setCachedNotifications(uid, updated);

  const url = `/api/notifications/${encodeURIComponent(notificationId)}?userId=${encodeURIComponent(uid)}`;
  try {
    await apiRequest(url, { method: 'DELETE' });
  } catch {
    const supabase = getSupabaseClient();
    if (supabase) {
      await supabase.from('notifications').delete().eq('id', notificationId).eq('user_id', uid).catch(() => {});
    } else {
      enqueueOfflineAction(uid, { url, method: 'DELETE' });
    }
  }
  return updated;
}

export async function clearAllNotifications(userId) {
  const uid = normalizeUserId(userId);
  setCachedNotifications(uid, []);

  const url = `/api/notifications?userId=${encodeURIComponent(uid)}`;
  try {
    await apiRequest(url, { method: 'DELETE' });
  } catch {
    const supabase = getSupabaseClient();
    if (supabase) {
      await supabase.from('notifications').delete().eq('user_id', uid).catch(() => {});
    } else {
      enqueueOfflineAction(uid, { url, method: 'DELETE' });
    }
  }
  return [];
}

export async function saveUserPreferences(userId, preferences) {
  const uid = normalizeUserId(userId);
  const merged = {
    ...getCachedPreferences(uid),
    ...preferences,
    user_id: uid,
    id: uid,
    updated_at: new Date().toISOString()
  };
  setCachedPreferences(uid, merged);

  const url = '/api/preferences';
  const body = { userId: uid, preferences: merged };
  try {
    const res = await apiRequest(url, { method: 'PUT', body: JSON.stringify(body) });
    if (res.preferences) {
      setCachedPreferences(uid, res.preferences);
      return res.preferences;
    }
  } catch {
    const supabase = getSupabaseClient();
    if (supabase) {
      await supabase.from('notification_preferences').upsert(merged).catch(() => {});
    } else {
      enqueueOfflineAction(uid, { url, method: 'PUT', body });
    }
  }
  return merged;
}

export async function createCustomReminderForPlant(userId, payload) {
  const uid = normalizeUserId(userId);
  try {
    const res = await apiRequest('/api/schedules/custom', {
      method: 'POST',
      body: JSON.stringify({ userId: uid, ...payload })
    });
    const current = getCachedSchedules(uid);
    if (res.schedule) {
      setCachedSchedules(uid, [res.schedule, ...current]);
    }
    return res;
  } catch {
    // Offline fallback
    const localSched = {
      id: `custom-${uid}-${Date.now()}`,
      user_id: uid,
      plant_id: payload.plantId,
      plant_name: payload.plantName || 'Plant',
      care_type: payload.careType || 'custom',
      custom_label: payload.customLabel,
      frequency: Number(payload.frequency) || 0,
      preferred_time: null,
      next_reminder_at: new Date(payload.nextReminderAt).toISOString(),
      last_completed_at: null,
      is_active: true,
      is_custom: true,
      updated_at: new Date().toISOString()
    };
    const current = getCachedSchedules(uid);
    const next = [localSched, ...current];
    setCachedSchedules(uid, next);
    enqueueOfflineAction(uid, {
      url: '/api/schedules/custom',
      method: 'POST',
      body: { userId: uid, ...payload }
    });
    return { success: true, schedule: localSched, offline: true };
  }
}

export async function toggleScheduleStatus(userId, scheduleId, isActive) {
  const uid = normalizeUserId(userId);
  const updated = getCachedSchedules(uid).map((s) =>
    s.id === scheduleId ? { ...s, is_active: isActive } : s
  );
  setCachedSchedules(uid, updated);

  const url = `/api/schedules/${encodeURIComponent(scheduleId)}`;
  const body = { userId: uid, is_active: isActive };
  try {
    await apiRequest(url, { method: 'PATCH', body: JSON.stringify(body) });
  } catch {
    enqueueOfflineAction(uid, { url, method: 'PATCH', body });
  }
  return updated;
}

export async function deleteCustomSchedule(userId, scheduleId) {
  const uid = normalizeUserId(userId);
  const updated = getCachedSchedules(uid).filter((s) => s.id !== scheduleId);
  setCachedSchedules(uid, updated);

  const url = `/api/schedules/${encodeURIComponent(scheduleId)}?userId=${encodeURIComponent(uid)}`;
  try {
    await apiRequest(url, { method: 'DELETE' });
  } catch {
    enqueueOfflineAction(uid, { url, method: 'DELETE' });
  }
  return updated;
}

export async function recordCareCompletion(userId, plantId, careType, isWinterMode = false) {
  const uid = normalizeUserId(userId);
  const completedAt = new Date().toISOString();
  const prefs = getCachedPreferences(uid);

  const notifs = getCachedNotifications(uid).map((n) =>
    n.plant_id === plantId && n.care_activity === careType && n.status !== 'completed'
      ? { ...n, status: 'completed', is_read: true }
      : n
  );
  setCachedNotifications(uid, notifs);

  const schedules = getCachedSchedules(uid).map((s) => {
    if (s.plant_id === plantId && s.care_type === careType) {
      return {
        ...s,
        last_completed_at: completedAt,
        next_reminder_at: computeNextReminderAt({
          lastCompletedAt: completedAt,
          frequencyDays: s.frequency,
          careType,
          preferredTime: prefs.preferred_time,
          timezone: prefs.timezone,
          isWinterMode
        }),
        updated_at: completedAt
      };
    }
    return s;
  });
  setCachedSchedules(uid, schedules);

  const body = { userId: uid, plantId, careType, completedAt, isWinterMode };
  try {
    await apiRequest('/api/notifications/complete-care', {
      method: 'POST',
      body: JSON.stringify(body)
    });
  } catch {
    enqueueOfflineAction(uid, {
      url: '/api/notifications/complete-care',
      method: 'POST',
      body
    });
  }

  return { notifications: notifs, schedules };
}

export async function runSchedulerCheckNow(userId, bypassQuietHours = false) {
  const uid = normalizeUserId(userId);
  try {
    return await apiRequest('/api/scheduler/run', {
      method: 'POST',
      body: JSON.stringify({ userId: uid, bypassQuietHours })
    });
  } catch {
    const offline = runLocalOfflineScheduler(uid);
    return { success: true, created: offline.newlyCreated, offline: true };
  }
}

export async function sendTestEmailReminder(userId, email) {
  const uid = normalizeUserId(userId);
  try {
    const res = await fetch('/api/notifications/test-email', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ userId: uid, email })
    });
    return await res.json();
  } catch (err) {
    return { success: false, configured: false, message: err.message };
  }
}

export async function sendPendingTasksEmail(userId, email = '') {
  const uid = normalizeUserId(userId);
  try {
    const res = await fetch('/api/notifications/send-pending-email', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ userId: uid, email })
    });
    return await res.json();
  } catch (err) {
    return { success: false, configured: false, message: err.message };
  }
}

export async function createCustomEmailReminder(userId, payload) {
  const uid = normalizeUserId(userId);
  return await apiRequest('/api/email-reminders', {
    method: 'POST',
    body: JSON.stringify({ userId: uid, ...payload })
  });
}

export async function updateCustomEmailReminder(userId, reminderId, payload) {
  const uid = normalizeUserId(userId);
  return await apiRequest(`/api/email-reminders/${encodeURIComponent(reminderId)}`, {
    method: 'PATCH',
    body: JSON.stringify({ userId: uid, ...payload })
  });
}

export async function cancelEmailReminderById(userId, reminderId, reason = 'Cancelled by user.') {
  const uid = normalizeUserId(userId);
  return await apiRequest(`/api/email-reminders/${encodeURIComponent(reminderId)}`, {
    method: 'PATCH',
    body: JSON.stringify({ userId: uid, action: 'cancel', reason })
  });
}

export async function deleteEmailReminderById(userId, reminderId) {
  const uid = normalizeUserId(userId);
  return await apiRequest(`/api/email-reminders/${encodeURIComponent(reminderId)}?userId=${encodeURIComponent(uid)}`, {
    method: 'DELETE'
  });
}
