// Shared Pure Reminder, Timezone, Quiet-Hours, Copy & Validation Logic
// Used identically by both the persistent Node/Server scheduler and the offline-capable frontend client.

export const VALID_CARE_TYPES = new Set([
  'water',
  'fertilize',
  'prune',
  'mist',
  'rotate',
  'repot',
  'sunlight',
  'clean',
  'custom'
]);

export function normalizeUserId(rawUserId) {
  if (!rawUserId || typeof rawUserId !== 'string') return 'guest';
  const trimmed = rawUserId.toLowerCase().trim();
  if (!trimmed) return 'guest';
  return trimmed.replace(/[^a-z0-9_@.-]/g, '_');
}

export function isValidTimezone(tz) {
  if (!tz || typeof tz !== 'string') return false;
  try {
    Intl.DateTimeFormat(undefined, { timeZone: tz });
    return true;
  } catch {
    return false;
  }
}

export function getBrowserTimezone() {
  try {
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
    return isValidTimezone(tz) ? tz : 'Asia/Kolkata';
  } catch {
    return 'Asia/Kolkata';
  }
}

export function isValidTimeString(timeStr) {
  if (typeof timeStr !== 'string') return false;
  return /^([01]\d|2[0-3]):([0-5]\d)$/.test(timeStr.trim());
}

/**
 * Formats 24h HH:MM into user-friendly 12h string (e.g. "6:10 AM").
 */
export function formatTime12h(hour, minute) {
  const period = hour >= 12 ? 'PM' : 'AM';
  const h12 = hour % 12 === 0 ? 12 : hour % 12;
  return `${h12}:${String(minute).padStart(2, '0')} ${period}`;
}

/**
 * Parses flexible user time inputs:
 * - "6:10 AM", "10:30 am", "6:10 PM", "12:00 PM", "12:00 AM"
 * - "06:10", "6:10", "18:10"
 * - "6;10", "6;10 pm" (semicolon typo normalized safely)
 */
export function parseTimeInput(rawInput) {
  if (rawInput === null || rawInput === undefined) {
    return { valid: false, error: 'Time input is required.' };
  }
  const cleaned = String(rawInput)
    .trim()
    .replace(/;/g, ':')
    .replace(/\s+/g, ' ');

  if (!cleaned) {
    return { valid: false, error: 'Time input cannot be empty.' };
  }

  // Match optional minutes + optional AM/PM (supports "6 PM", "6:10 AM", "06:10", "18:10")
  const match = cleaned.match(/^(\d{1,2})(?::(\d{1,2}))?\s*(am|pm)?$/i);
  if (!match) {
    return { valid: false, error: 'Enter a valid time such as 6:10 AM, 6:10 PM, or 18:10.' };
  }

  let hour = Number(match[1]);
  const minute = match[2] !== undefined ? Number(match[2]) : 0;
  const meridiem = match[3] ? match[3].toLowerCase() : null;

  if (Number.isNaN(hour) || Number.isNaN(minute) || minute < 0 || minute > 59) {
    return { valid: false, error: 'Minutes must be between 00 and 59.' };
  }

  if (meridiem) {
    if (hour < 1 || hour > 12) {
      return { valid: false, error: '12-hour format hour must be between 1 and 12.' };
    }
    if (meridiem === 'am') {
      hour = hour === 12 ? 0 : hour;
    } else {
      hour = hour === 12 ? 12 : hour + 12;
    }
  } else {
    if (hour < 0 || hour > 23) {
      return { valid: false, error: '24-hour format hour must be between 0 and 23.' };
    }
  }

  const normalized = `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`;
  return {
    valid: true,
    hour,
    minute,
    normalized,
    display12h: formatTime12h(hour, minute)
  };
}

export function addDaysToDateKey(dateKey, days) {
  const [y, m, d] = String(dateKey).split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + days));
  return `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, '0')}-${String(dt.getUTCDate()).padStart(2, '0')}`;
}

export function createDefaultPreferences(userId, timezone = 'Asia/Kolkata') {
  const safeTz = isValidTimezone(timezone) ? timezone : 'Asia/Kolkata';
  const hasRealEmail =
    typeof userId === 'string' &&
    userId.includes('@') &&
    !userId.startsWith('guest');

  return {
    id: userId,
    user_id: userId,
    notifications_enabled: true,
    watering_enabled: true,
    fertilizer_enabled: true,
    maintenance_enabled: true,
    browser_push_enabled: true,
    email_enabled: hasRealEmail,
    auto_daily_emails_enabled: hasRealEmail,
    email_address: hasRealEmail ? userId : '',
    preferred_time: '09:00',
    reminder_frequency_mode: 'plant_schedule',
    overdue_reminders_enabled: true,
    waking_hours: {
      start: '07:00',
      end: '22:00'
    },
    quiet_hours: {
      enabled: false,
      start: '22:00',
      end: '07:00'
    },
    timezone: safeTz,
    updated_at: new Date().toISOString()
  };
}

/**
 * Extracts calendar components in a specific IANA timezone (DST-safe).
 */
export function getLocalPartsInTimezone(dateInput, timezone = 'UTC') {
  const date = dateInput instanceof Date ? dateInput : new Date(dateInput);
  const safeTz = isValidTimezone(timezone) ? timezone : 'UTC';
  const fmt = new Intl.DateTimeFormat('en-CA', {
    timeZone: safeTz,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false
  });

  const parts = fmt.formatToParts(date);
  const map = {};
  for (const p of parts) {
    if (p.type !== 'literal') map[p.type] = p.value;
  }

  return {
    year: Number(map.year),
    month: Number(map.month),
    day: Number(map.day),
    hour: Number(map.hour === '24' ? '0' : map.hour),
    minute: Number(map.minute),
    dateKey: `${map.year}-${map.month}-${map.day}`
  };
}

/**
 * Converts a local calendar date + HH:MM in an IANA timezone to a UTC Date,
 * accounting for DST transitions.
 */
export function zonedDateTimeToUtc({ year, month, day, hour, minute }, timezone = 'UTC') {
  const safeTz = isValidTimezone(timezone) ? timezone : 'UTC';
  const utcGuess = new Date(Date.UTC(year, month - 1, day, hour, minute, 0, 0));
  const tzParts = getLocalPartsInTimezone(utcGuess, safeTz);
  const tzAsUtc = Date.UTC(tzParts.year, tzParts.month - 1, tzParts.day, tzParts.hour, tzParts.minute, 0, 0);
  const offsetMs = tzAsUtc - utcGuess.getTime();
  return new Date(utcGuess.getTime() - offsetMs);
}

/**
 * Checks whether the current local time in the user's timezone falls inside quiet hours.
 */
export function isWithinQuietHours(dateInput, quietHours, timezone = 'UTC') {
  if (!quietHours || !quietHours.enabled) return false;
  if (!isValidTimeString(quietHours.start) || !isValidTimeString(quietHours.end)) return false;

  const local = getLocalPartsInTimezone(dateInput, timezone);
  const currentMinutes = local.hour * 60 + local.minute;

  const [sh, sm] = quietHours.start.split(':').map(Number);
  const [eh, em] = quietHours.end.split(':').map(Number);
  const startMinutes = sh * 60 + sm;
  const endMinutes = eh * 60 + em;

  if (startMinutes === endMinutes) return false;
  if (startMinutes < endMinutes) {
    return currentMinutes >= startMinutes && currentMinutes < endMinutes;
  }
  return currentMinutes >= startMinutes || currentMinutes < endMinutes;
}

export function mapCareTypeToCategory(careType) {
  if (careType === 'water') return 'watering';
  if (careType === 'fertilize') return 'fertilizer';
  return 'maintenance';
}

export function computeNextReminderAt({
  lastCompletedAt,
  frequencyDays,
  careType = 'water',
  preferredTime = '09:00',
  timezone = 'UTC',
  isWinterMode = false,
  snoozedUntil = null
}) {
  if (snoozedUntil) {
    const snoozeDate = new Date(snoozedUntil);
    if (!Number.isNaN(snoozeDate.getTime()) && snoozeDate.getTime() > Date.now()) {
      return snoozeDate.toISOString();
    }
  }

  let effectiveDays = Number(frequencyDays) || 7;
  if (isWinterMode) {
    if (careType === 'water') effectiveDays = Math.round(effectiveDays * 1.4);
    if (careType === 'fertilize') effectiveDays = Math.round(effectiveDays * 2.0);
  }

  const base = lastCompletedAt ? new Date(lastCompletedAt) : new Date();
  const baseSafe = Number.isNaN(base.getTime()) ? new Date() : base;
  const localBase = getLocalPartsInTimezone(baseSafe, timezone);

  const nextCal = new Date(Date.UTC(localBase.year, localBase.month - 1, localBase.day + effectiveDays));
  const [ph, pm] = isValidTimeString(preferredTime) ? preferredTime.split(':').map(Number) : [9, 0];

  const utcDate = zonedDateTimeToUtc(
    {
      year: nextCal.getUTCFullYear(),
      month: nextCal.getUTCMonth() + 1,
      day: nextCal.getUTCDate(),
      hour: ph,
      minute: pm
    },
    timezone
  );

  return utcDate.toISOString();
}

export function buildNotificationCopy({ plantName, careType, customLabel, isOverdue, daysOverdue = 0 }) {
  const name = plantName || 'your plant';

  if (careType === 'water') {
    return {
      title: isOverdue ? `Overdue watering for ${name}!` : `Time to water your ${name}!`,
      message: isOverdue
        ? `Your ${name} is ${daysOverdue === 1 ? '1 day' : `${daysOverdue} days`} overdue for watering. Check topsoil moisture and hydrate thoroughly.`
        : `Your ${name} is due for watering today. Give soil a slow, even soak.`
    };
  }

  if (careType === 'fertilize') {
    return {
      title: isOverdue ? `${name} needs fertilizer (overdue)` : `Your ${name} needs fertilizer.`,
      message: isOverdue
        ? `Your ${name} missed its scheduled feeding by ${daysOverdue} day(s). Apply diluted organic plant feed.`
        : `Scheduled nutrient boost for ${name}. Dilute balanced fertilizer with water.`
    };
  }

  if (careType === 'prune') {
    return {
      title: `Time to prune your ${name}`,
      message: isOverdue
        ? `Your ${name} has an overdue pruning task. Trim yellowing leaves and shape growth.`
        : `Check ${name} for spent leaves or leggy stems and trim cleanly.`
    };
  }

  if (careType === 'rotate' || careType === 'sunlight') {
    return {
      title: `Adjust sunlight for ${name}`,
      message: `Rotate your ${name} 90° or verify light exposure for balanced canopy growth.`
    };
  }

  if (careType === 'repot') {
    return {
      title: `Repotting check for ${name}`,
      message: `Inspect ${name}'s roots and potting medium—refresh soil or step up pot size if root-bound.`
    };
  }

  if (careType === 'mist') {
    return {
      title: `Mist foliage on ${name}`,
      message: `Your ${name} enjoys boosted ambient humidity today.`
    };
  }

  const label = customLabel || 'Care check';
  return {
    title: isOverdue ? `Overdue: ${label} (${name})` : `${label} — ${name}`,
    message: `Reminder scheduled for ${name}: ${label}.`
  };
}

export function validatePreferencesPayload(payload) {
  if (!payload || typeof payload !== 'object') {
    return { valid: false, error: 'Preferences payload must be a JSON object.' };
  }

  const out = {};

  for (const key of [
    'notifications_enabled',
    'watering_enabled',
    'fertilizer_enabled',
    'maintenance_enabled',
    'browser_push_enabled',
    'email_enabled',
    'auto_daily_emails_enabled',
    'overdue_reminders_enabled'
  ]) {
    if (payload[key] !== undefined) {
      if (typeof payload[key] !== 'boolean') {
        return { valid: false, error: `${key} must be a boolean.` };
      }
      out[key] = payload[key];
    }
  }

  if (payload.preferred_time !== undefined) {
    if (!isValidTimeString(payload.preferred_time)) {
      return { valid: false, error: 'preferred_time must be in HH:MM (24-hour) format.' };
    }
    out.preferred_time = payload.preferred_time.trim();
  }

  if (payload.timezone !== undefined) {
    if (!isValidTimezone(payload.timezone)) {
      return { valid: false, error: `Invalid IANA timezone: ${payload.timezone}` };
    }
    out.timezone = payload.timezone;
  }

  if (payload.email_address !== undefined) {
    const email = String(payload.email_address).trim();
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return { valid: false, error: 'Invalid email_address format.' };
    }
    out.email_address = email;
  }

  if (payload.reminder_frequency_mode !== undefined) {
    if (!['plant_schedule', 'daily_digest', 'every_12h'].includes(payload.reminder_frequency_mode)) {
      return { valid: false, error: 'Invalid reminder_frequency_mode.' };
    }
    out.reminder_frequency_mode = payload.reminder_frequency_mode;
  }

  if (payload.quiet_hours !== undefined) {
    if (typeof payload.quiet_hours !== 'object' || payload.quiet_hours === null) {
      return { valid: false, error: 'quiet_hours must be an object.' };
    }
    const { enabled, start, end } = payload.quiet_hours;
    if (enabled !== undefined && typeof enabled !== 'boolean') {
      return { valid: false, error: 'quiet_hours.enabled must be a boolean.' };
    }
    if (start !== undefined && !isValidTimeString(start)) {
      return { valid: false, error: 'quiet_hours.start must be HH:MM.' };
    }
    if (end !== undefined && !isValidTimeString(end)) {
      return { valid: false, error: 'quiet_hours.end must be HH:MM.' };
    }
    out.quiet_hours = {
      enabled: Boolean(enabled),
      start: start || '22:00',
      end: end || '07:00'
    };
  }

  if (payload.waking_hours !== undefined) {
    if (typeof payload.waking_hours !== 'object' || payload.waking_hours === null) {
      return { valid: false, error: 'waking_hours must be an object.' };
    }
    const { start, end } = payload.waking_hours;
    if (!isValidTimeString(start || '') || !isValidTimeString(end || '')) {
      return { valid: false, error: 'waking_hours.start and waking_hours.end must be HH:MM.' };
    }
    const [sh, sm] = start.split(':').map(Number);
    const [eh, em] = end.split(':').map(Number);
    if (eh * 60 + em - (sh * 60 + sm) < 180) {
      return { valid: false, error: 'waking_hours span must be at least 3 hours.' };
    }
    out.waking_hours = {
      start: start.trim(),
      end: end.trim()
    };
  }

  return { valid: true, value: out };
}

export function validateCustomReminderPayload(payload) {
  if (!payload || typeof payload !== 'object') {
    return { valid: false, error: 'Custom reminder payload must be an object.' };
  }
  const plantId = String(payload.plantId || '').trim();
  const plantName = String(payload.plantName || '').trim();
  const label = String(payload.customLabel || payload.label || '').trim();
  const careType = String(payload.careType || 'custom').trim();
  const nextReminderAt = payload.nextReminderAt;
  const frequency = payload.frequency !== undefined ? Number(payload.frequency) : 0;

  if (!plantId) return { valid: false, error: 'plantId is required.' };
  if (!label || label.length > 120) return { valid: false, error: 'customLabel is required (max 120 chars).' };
  if (!VALID_CARE_TYPES.has(careType)) return { valid: false, error: `Unsupported careType: ${careType}` };
  if (!nextReminderAt || Number.isNaN(new Date(nextReminderAt).getTime())) {
    return { valid: false, error: 'Valid nextReminderAt ISO date/time is required.' };
  }
  if (Number.isNaN(frequency) || frequency < 0 || frequency > 730) {
    return { valid: false, error: 'frequency must be between 0 and 730 days.' };
  }

  return {
    valid: true,
    value: {
      plantId,
      plantName: plantName || 'Plant',
      customLabel: label,
      careType,
      nextReminderAt: new Date(nextReminderAt).toISOString(),
      frequency: Math.round(frequency)
    }
  };
}

/**
 * Computes the next strictly-future UTC timestamp for a user-entered reminder time
 * in the user's configured timezone. If that clock time already passed today, schedules
 * it for the next calendar day.
 */
export function computeNextCustomScheduledAt({
  timeInput,
  dateInput = null,
  timezone = 'Asia/Kolkata',
  now = new Date()
}) {
  const safeTz = isValidTimezone(timezone) ? timezone : 'Asia/Kolkata';
  const parsed = parseTimeInput(timeInput);
  if (!parsed.valid) {
    return { valid: false, error: parsed.error };
  }

  const nowDate = now instanceof Date ? now : new Date(now);
  const nowParts = getLocalPartsInTimezone(nowDate, safeTz);

  let targetDateKey = nowParts.dateKey;
  if (dateInput && /^\d{4}-\d{2}-\d{2}$/.test(String(dateInput).trim())) {
    const cleanDate = String(dateInput).trim();
    if (cleanDate < nowParts.dateKey) {
      return { valid: false, error: 'Reminder date cannot be in the past.' };
    }
    targetDateKey = cleanDate;
  }

  const buildUtcForDateKey = (dKey) => {
    const [y, m, d] = dKey.split('-').map(Number);
    return zonedDateTimeToUtc(
      { year: y, month: m, day: d, hour: parsed.hour, minute: parsed.minute },
      safeTz
    );
  };

  let candidateUtc = buildUtcForDateKey(targetDateKey);
  if (candidateUtc.getTime() <= nowDate.getTime()) {
    targetDateKey = addDaysToDateKey(targetDateKey, 1);
    candidateUtc = buildUtcForDateKey(targetDateKey);
  }

  return {
    valid: true,
    hour: parsed.hour,
    minute: parsed.minute,
    normalizedTime: parsed.normalized,
    display12h: parsed.display12h,
    localDateKey: targetDateKey,
    timezone: safeTz,
    scheduledAt: candidateUtc.toISOString(),
    rolledToNextDay: targetDateKey > nowParts.dateKey && (!dateInput || String(dateInput).trim() === nowParts.dateKey)
  };
}

/**
 * Generates 3 random non-overlapping daily email reminder slots (Morning, Afternoon, Evening)
 * inside waking hours, in the user's timezone. Any slot whose chosen timestamp has already passed
 * relative to `now` at generation time is placed on the next day's cycle so it never fires immediately.
 */
export function generateThreeDailyRandomTimes({
  dateKey,
  wakingHours = { start: '07:00', end: '22:00' },
  quietHours = null,
  timezone = 'Asia/Kolkata',
  now = new Date(),
  randomFn = Math.random
}) {
  const safeTz = isValidTimezone(timezone) ? timezone : 'Asia/Kolkata';
  const nowDate = now instanceof Date ? now : new Date(now);
  const targetBaseKey = dateKey || getLocalPartsInTimezone(nowDate, safeTz).dateKey;

  const parseHM = (str, fallback) => {
    if (!isValidTimeString(str)) return fallback;
    const [h, m] = str.trim().split(':').map(Number);
    return h * 60 + m;
  };

  let wakeStart = parseHM(wakingHours?.start, 7 * 60);
  let wakeEnd = parseHM(wakingHours?.end, 22 * 60);

  // If overnight quiet hours are enabled (e.g. 22:00 -> 07:00), intersect waking span with active hours
  if (quietHours?.enabled && isValidTimeString(quietHours.start) && isValidTimeString(quietHours.end)) {
    const qStart = parseHM(quietHours.start, 22 * 60);
    const qEnd = parseHM(quietHours.end, 7 * 60);
    if (qStart > qEnd) {
      wakeStart = Math.max(wakeStart, qEnd);
      wakeEnd = Math.min(wakeEnd, qStart);
    }
  }

  if (wakeEnd - wakeStart < 180) {
    wakeStart = 7 * 60;
    wakeEnd = 22 * 60;
  }

  const totalSpan = wakeEnd - wakeStart;
  const third = Math.floor(totalSpan / 3);
  const minGap = Math.min(45, Math.floor(third / 4));

  const windows = [
    { slot: 'Morning', minStart: wakeStart, minEnd: wakeStart + third - Math.floor(minGap / 2) },
    { slot: 'Afternoon', minStart: wakeStart + third + Math.ceil(minGap / 2), minEnd: wakeStart + 2 * third - Math.floor(minGap / 2) },
    { slot: 'Evening', minStart: wakeStart + 2 * third + Math.ceil(minGap / 2), minEnd: wakeEnd }
  ];

  const slots = [];
  for (const win of windows) {
    const span = Math.max(1, win.minEnd - win.minStart);
    const r = Math.min(0.999999, Math.max(0, Number(randomFn())));
    const pickedMinuteOfDay = win.minStart + Math.floor(r * span);
    const hour = Math.floor(pickedMinuteOfDay / 60);
    const minute = pickedMinuteOfDay % 60;

    let slotDateKey = targetBaseKey;
    let [y, m, d] = slotDateKey.split('-').map(Number);
    let utcDate = zonedDateTimeToUtc({ year: y, month: m, day: d, hour, minute }, safeTz);

    // If this window already passed today when generated mid-day, schedule it for tomorrow's window
    if (utcDate.getTime() <= nowDate.getTime()) {
      slotDateKey = addDaysToDateKey(slotDateKey, 1);
      [y, m, d] = slotDateKey.split('-').map(Number);
      utcDate = zonedDateTimeToUtc({ year: y, month: m, day: d, hour, minute }, safeTz);
    }

    slots.push({
      slot: win.slot,
      hour,
      minute,
      normalizedTime: `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`,
      display12h: formatTime12h(hour, minute),
      localDateKey: slotDateKey,
      scheduledAt: utcDate.toISOString()
    });
  }

  return slots;
}

/**
 * Pure scheduler evaluation over in-memory arrays (used on both backend and offline client).
 */
export function evaluateSchedulesDue({
  schedules,
  existingNotifications,
  preferences,
  now = new Date(),
  bypassQuietHours = false
}) {
  const nowDate = now instanceof Date ? now : new Date(now);
  const nowMs = nowDate.getTime();
  const created = [];
  const skipped = [];

  for (const schedule of schedules) {
    if (!schedule.is_active) continue;

    const prefs = typeof preferences === 'function' ? preferences(schedule.user_id) : preferences;
    if (!prefs || !prefs.notifications_enabled) {
      skipped.push({ scheduleId: schedule.id, reason: 'notifications_disabled' });
      continue;
    }

    const category = mapCareTypeToCategory(schedule.care_type);
    if (category === 'watering' && !prefs.watering_enabled) {
      skipped.push({ scheduleId: schedule.id, reason: 'watering_disabled' });
      continue;
    }
    if (category === 'fertilizer' && !prefs.fertilizer_enabled) {
      skipped.push({ scheduleId: schedule.id, reason: 'fertilizer_disabled' });
      continue;
    }
    if (category === 'maintenance' && !prefs.maintenance_enabled) {
      skipped.push({ scheduleId: schedule.id, reason: 'maintenance_disabled' });
      continue;
    }

    if (!bypassQuietHours && isWithinQuietHours(nowDate, prefs.quiet_hours, prefs.timezone)) {
      skipped.push({ scheduleId: schedule.id, reason: 'quiet_hours' });
      continue;
    }

    const dueDate = new Date(schedule.next_reminder_at);
    if (Number.isNaN(dueDate.getTime())) continue;

    const nowParts = getLocalPartsInTimezone(nowDate, prefs.timezone);
    const dueParts = getLocalPartsInTimezone(dueDate, prefs.timezone);

    const isSameLocalDay = nowParts.dateKey === dueParts.dateKey;
    const isDueTimestampReached = dueDate.getTime() <= nowMs;
    const isPastLocalDay = nowParts.dateKey > dueParts.dateKey;

    if (!isDueTimestampReached && !isSameLocalDay) {
      continue;
    }
    if (!schedule.is_custom && isSameLocalDay && !isDueTimestampReached) {
      continue;
    }

    const daysOverdue = isPastLocalDay
      ? Math.max(
          1,
          Math.round(
            (Date.UTC(nowParts.year, nowParts.month - 1, nowParts.day) -
              Date.UTC(dueParts.year, dueParts.month - 1, dueParts.day)) /
              86400000
          )
        )
      : 0;

    if (daysOverdue > 0 && !prefs.overdue_reminders_enabled) {
      skipped.push({ scheduleId: schedule.id, reason: 'overdue_disabled' });
      continue;
    }

    const dedupeKey = schedule.is_custom
      ? `${schedule.user_id}:${schedule.id}:${schedule.next_reminder_at}`
      : `${schedule.user_id}:${schedule.plant_id}:${schedule.care_type}:${nowParts.dateKey}`;

    const alreadyExists =
      existingNotifications.some((n) => n.dedupe_key === dedupeKey) ||
      created.some((n) => n.dedupe_key === dedupeKey);

    if (alreadyExists) {
      skipped.push({ scheduleId: schedule.id, reason: 'duplicate_prevented' });
      continue;
    }

    const copy = buildNotificationCopy({
      plantName: schedule.plant_name,
      careType: schedule.care_type,
      customLabel: schedule.custom_label,
      isOverdue: daysOverdue > 0,
      daysOverdue
    });

    const notification = {
      id: `notif-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      user_id: schedule.user_id,
      plant_id: schedule.plant_id,
      plant_name: schedule.plant_name,
      title: copy.title,
      message: copy.message,
      notification_type: category,
      care_activity: schedule.care_type,
      scheduled_at: schedule.next_reminder_at,
      created_at: nowDate.toISOString(),
      is_read: false,
      status: daysOverdue > 0 ? 'overdue' : 'sent',
      action_url: `/?plant=${encodeURIComponent(schedule.plant_id)}`,
      dedupe_key: dedupeKey
    };

    created.push(notification);

    // Advance or deactivate custom reminder once triggered
    if (schedule.is_custom && Number(schedule.frequency) === 0) {
      schedule.is_active = false;
      schedule.updated_at = nowDate.toISOString();
    } else if (schedule.is_custom && Number(schedule.frequency) > 0) {
      schedule.next_reminder_at = computeNextReminderAt({
        lastCompletedAt: nowDate.toISOString(),
        frequencyDays: schedule.frequency,
        careType: schedule.care_type,
        preferredTime: prefs.preferred_time,
        timezone: prefs.timezone
      });
      schedule.updated_at = nowDate.toISOString();
    }
  }

  return { created, skipped };
}
