import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import nodemailer from 'nodemailer';
import {
  VALID_CARE_TYPES,
  normalizeUserId,
  isValidTimezone,
  isValidTimeString,
  parseTimeInput,
  formatTime12h,
  addDaysToDateKey,
  createDefaultPreferences,
  getLocalPartsInTimezone,
  zonedDateTimeToUtc,
  isWithinQuietHours,
  mapCareTypeToCategory,
  computeNextReminderAt,
  computeNextCustomScheduledAt,
  generateThreeDailyRandomTimes,
  buildNotificationCopy,
  validatePreferencesPayload,
  validateCustomReminderPayload,
  evaluateSchedulesDue
} from '../src/utils/reminderCore.js';

export {
  VALID_CARE_TYPES,
  normalizeUserId,
  isValidTimezone,
  isValidTimeString,
  parseTimeInput,
  formatTime12h,
  addDaysToDateKey,
  createDefaultPreferences,
  getLocalPartsInTimezone,
  zonedDateTimeToUtc,
  isWithinQuietHours,
  mapCareTypeToCategory,
  computeNextReminderAt,
  computeNextCustomScheduledAt,
  generateThreeDailyRandomTimes,
  buildNotificationCopy,
  validatePreferencesPayload,
  validateCustomReminderPayload
};

export const DEFAULT_STORE_PATH = path.join(os.tmpdir(), 'chene-notifications-store.json');

function formatDateForTz(iso, timezone = 'Asia/Kolkata') {
  if (!iso) return 'Today';
  try {
    return new Date(iso).toLocaleString('en-US', {
      timeZone: isValidTimezone(timezone) ? timezone : 'Asia/Kolkata',
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
      hour12: true
    });
  } catch {
    return new Date(iso).toLocaleString();
  }
}

function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function buildEmailHtml(notifications, recipientEmail, options = {}) {
  const list = Array.isArray(notifications) ? notifications : [notifications];
  const timezone = options.timezone || 'Asia/Kolkata';
  const appUrl = options.appUrl || 'http://localhost:5173';
  const scheduleSummary = options.scheduleInfo || 'Scheduled Plant Care Check';
  const mode = options.mode || (list.length === 1 ? 'custom' : 'auto_daily');

  const heading =
    mode === 'custom' && list.length === 1
      ? `Plant Care Reminder — ${list[0].title}`
      : 'Pending Plant Care Tasks';

  const subject =
    options.subject ||
    (mode === 'custom' && list.length === 1
      ? `🌱 Plant Care Reminder – ${list[0].custom_label || list[0].title}`
      : '🌱 Plant Care Reminder – Tasks Pending');

  const friendlyIntro =
    options.introMessage ||
    (mode === 'custom'
      ? 'Here is your scheduled custom plant care reminder. A quick check keeps your botanical collection thriving.'
      : `Hello! You currently have ${list.length} pending plant care task${list.length === 1 ? '' : 's'} waiting in your sanctuary.`);

  const dashboardHref =
    list.length === 1 && list[0].plant_id && list[0].plant_id !== 'all'
      ? `${appUrl.replace(/\/$/, '')}/?plant=${encodeURIComponent(list[0].plant_id)}`
      : appUrl;

  const rowsHtml = list
    .map((n) => {
      const badgeColor =
        n.status === 'overdue'
          ? '#c2410c'
          : n.notification_type === 'watering' || n.care_activity === 'water'
            ? '#0284c7'
            : n.notification_type === 'fertilizer' || n.care_activity === 'fertilize'
              ? '#d97706'
              : '#2d5a3f';
      const dueStr = formatDateForTz(n.due_at || n.scheduled_at, timezone);
      const taskLabel = n.task_name || n.custom_label || n.care_activity || 'Care check';
      return `<div style="padding:14px 16px;border:1px solid #e8e4dc;border-radius:16px;margin-bottom:12px;background:#faf8f5;">
        <div style="font-size:15px;font-weight:700;color:#1a3324;margin-bottom:4px;">
          <span style="display:inline-block;width:9px;height:9px;border-radius:99px;background:${badgeColor};margin-right:8px;"></span>
          ${escapeHtml(n.plant_name || 'Your Plant')} — ${escapeHtml(taskLabel)}
        </div>
        <div style="font-size:13px;color:#524c41;line-height:1.5;margin-bottom:6px;">${escapeHtml(n.message || n.title)}</div>
        <div style="font-size:11px;color:#787265;">
          <strong>Due:</strong> ${escapeHtml(dueStr)} (${escapeHtml(timezone)}) &nbsp;•&nbsp;
          <strong>Reminder:</strong> ${escapeHtml(scheduleSummary)}
        </div>
      </div>`;
    })
    .join('');

  return {
    subject,
    text: [
      heading,
      '',
      friendlyIntro,
      '',
      ...list.map(
        (n) =>
          `• ${n.plant_name || 'Plant'} (${n.task_name || n.custom_label || n.care_activity || 'care'}): ${n.message} — Due: ${formatDateForTz(n.due_at || n.scheduled_at, timezone)}`
      ),
      '',
      `Reminder Info: ${scheduleSummary}`,
      `Open Dashboard: ${dashboardHref}`
    ].join('\n'),
    html: `<div style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;max-width:580px;margin:0 auto;padding:28px;background:#ffffff;border:1px solid #e8e4dc;border-radius:24px;">
      <div style="font-size:11px;letter-spacing:0.22em;text-transform:uppercase;color:#2d5a3f;font-weight:700;margin-bottom:8px;">C H È N E &nbsp; T &nbsp;•&nbsp; BOTANICAL ATELIER</div>
      <h2 style="color:#1a3324;margin:0 0 10px;font-size:21px;font-weight:700;">${escapeHtml(heading)}</h2>
      <p style="font-size:14px;color:#4a453b;line-height:1.55;margin:0 0 18px;">${escapeHtml(friendlyIntro)}</p>
      <div style="padding:10px 14px;border-radius:12px;background:#eef5f0;color:#1a3324;font-size:12px;margin-bottom:16px;">
        <strong>Schedule Info:</strong> ${escapeHtml(scheduleSummary)}
      </div>
      ${rowsHtml}
      <div style="margin:22px 0 18px;">
        <a href="${escapeHtml(dashboardHref)}" style="display:inline-block;padding:12px 22px;background:#2d5a3f;color:#faf8f5;text-decoration:none;border-radius:999px;font-size:13px;font-weight:600;">
          Open Plant Care Dashboard →
        </a>
      </div>
      <p style="font-size:11px;color:#878071;margin-top:16px;border-top:1px solid #eee9df;padding-top:12px;">
        Sent to ${escapeHtml(recipientEmail)} by Chène Botanical Reminder Engine (${escapeHtml(timezone)}).
      </p>
    </div>`
  };
}

/**
 * Creates an isolated, persistent backend notification & scheduled email engine.
 */
export function createSchedulerEngine({
  storePath = DEFAULT_STORE_PATH,
  supabaseUrl = process.env.VITE_SUPABASE_URL || '',
  supabaseAnonKey = process.env.VITE_SUPABASE_ANON_KEY || '',
  resendApiKey = process.env.RESEND_API_KEY || '',
  gmailUser = process.env.GMAIL_USER || '',
  gmailAppPassword = process.env.GMAIL_APP_PASSWORD || '',
  smtpHost = process.env.SMTP_HOST || '',
  smtpPort = process.env.SMTP_PORT || '587',
  smtpUser = process.env.SMTP_USER || '',
  smtpPass = process.env.SMTP_PASS || '',
  smtpFrom = process.env.SMTP_FROM || '',
  webhookUrl = process.env.NOTIFICATION_WEBHOOK_URL || '',
  appUrl = process.env.APP_URL || 'http://localhost:5173',
  emailTransport = null,
  randomFn = Math.random,
  onEvents = null
} = {}) {
  const inFlightEmailJobIds = new Set();

  function readStore() {
    try {
      if (fs.existsSync(storePath)) {
        const parsed = JSON.parse(fs.readFileSync(storePath, 'utf-8'));
        return {
          notifications: Array.isArray(parsed.notifications) ? parsed.notifications : [],
          reminderSchedules: Array.isArray(parsed.reminderSchedules) ? parsed.reminderSchedules : [],
          emailReminders: Array.isArray(parsed.emailReminders) ? parsed.emailReminders : [],
          plantsByUser:
            parsed.plantsByUser && typeof parsed.plantsByUser === 'object' ? parsed.plantsByUser : {},
          preferencesByUser:
            parsed.preferencesByUser && typeof parsed.preferencesByUser === 'object'
              ? parsed.preferencesByUser
              : {},
          emailDeliveryLogs: Array.isArray(parsed.emailDeliveryLogs) ? parsed.emailDeliveryLogs : [],
          schedulerMeta: parsed.schedulerMeta || { lastRunAt: null, totalRuns: 0, lastEmailCheckAt: null }
        };
      }
    } catch (err) {
      console.warn('[SchedulerEngine] Error reading store, initializing fresh:', err.message);
    }
    return {
      notifications: [],
      reminderSchedules: [],
      emailReminders: [],
      plantsByUser: {},
      preferencesByUser: {},
      emailDeliveryLogs: [],
      schedulerMeta: { lastRunAt: null, totalRuns: 0, lastEmailCheckAt: null }
    };
  }

  let state = readStore();

  function persistStore() {
    try {
      const dir = path.dirname(storePath);
      if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
      }
      fs.writeFileSync(storePath, JSON.stringify(state, null, 2), 'utf-8');
    } catch (err) {
      console.warn('[SchedulerEngine] Error writing store:', err.message);
    }
  }

  async function mirrorToSupabase(table, rows) {
    if (!supabaseUrl || !supabaseAnonKey || !rows) return;
    try {
      const endpoint = `${supabaseUrl.replace(/\/$/, '')}/rest/v1/${table}`;
      await fetch(endpoint, {
        method: 'POST',
        headers: {
          apikey: supabaseAnonKey,
          Authorization: `Bearer ${supabaseAnonKey}`,
          'Content-Type': 'application/json',
          Prefer: 'resolution=merge-duplicates,return=minimal'
        },
        body: JSON.stringify(rows)
      });
    } catch {
      // Non-fatal fallback
    }
  }

  function detectEmailProvider() {
    if (emailTransport) return { configured: true, provider: 'custom_transport' };
    if (gmailUser && gmailAppPassword) return { configured: true, provider: 'gmail_smtp' };
    if (smtpHost && smtpUser && smtpPass) return { configured: true, provider: 'smtp' };
    if (resendApiKey) return { configured: true, provider: 'resend' };
    if (webhookUrl) return { configured: true, provider: 'webhook' };
    return { configured: false, provider: null };
  }

  function recordEmailLog(entry) {
    state.emailDeliveryLogs.unshift({
      id: `email-log-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      created_at: new Date().toISOString(),
      ...entry
    });
    if (state.emailDeliveryLogs.length > 300) {
      state.emailDeliveryLogs = state.emailDeliveryLogs.slice(0, 300);
    }
    persistStore();
  }

  async function dispatchEmailReminder(prefs, notificationsOrSingle, templateOptions = {}) {
    const items = Array.isArray(notificationsOrSingle) ? notificationsOrSingle : [notificationsOrSingle];
    if (!items.length) return { sent: false, reason: 'No notifications to send.' };

    const recipient = String(prefs?.email_address || '').trim();
    if (!prefs?.email_enabled || !recipient || !recipient.includes('@') || recipient.startsWith('guest')) {
      return { sent: false, reason: 'No logged-in email recipient configured or email reminders disabled.' };
    }

    const dedupeKey = templateOptions.dedupeKey || null;
    if (
      dedupeKey &&
      state.emailDeliveryLogs.some((l) => l.status === 'sent' && l.dedupe_key === dedupeKey)
    ) {
      return { sent: true, deduplicated: true, configured: true, provider: 'deduplicated', to: recipient };
    }

    const { configured, provider } = detectEmailProvider();
    const { subject, text, html } = buildEmailHtml(items, recipient, {
      timezone: prefs.timezone || 'Asia/Kolkata',
      appUrl,
      ...templateOptions
    });

    if (!configured) {
      const reason =
        'Email provider not configured on server. Add GMAIL_USER + GMAIL_APP_PASSWORD (or RESEND_API_KEY) to .env to send live emails.';
      recordEmailLog({
        user_id: prefs.user_id,
        to: recipient,
        subject,
        provider: 'none',
        status: 'unconfigured',
        error: reason,
        reminder_id: templateOptions.reminderId || null,
        dedupe_key: dedupeKey
      });
      return { sent: false, configured: false, to: recipient, reason };
    }

    try {
      if (emailTransport) {
        const res = await emailTransport({ to: recipient, subject, text, html, items, reminderId: templateOptions.reminderId || null });
        const ok = res?.sent !== false;
        recordEmailLog({
          user_id: prefs.user_id,
          to: recipient,
          subject,
          provider: 'custom_transport',
          status: ok ? 'sent' : 'failed',
          error: ok ? null : res?.error || 'Custom transport returned sent:false',
          reminder_id: templateOptions.reminderId || null,
          dedupe_key: dedupeKey
        });
        return {
          sent: ok,
          configured: true,
          provider: 'custom_transport',
          to: recipient,
          reason: ok ? null : res?.error || 'Custom transport failure'
        };
      }

      if (provider === 'gmail_smtp' || provider === 'smtp') {
        const transporter =
          provider === 'gmail_smtp'
            ? nodemailer.createTransport({
                service: 'gmail',
                auth: { user: gmailUser, pass: gmailAppPassword }
              })
            : nodemailer.createTransport({
                host: smtpHost,
                port: Number(smtpPort) || 587,
                secure: Number(smtpPort) === 465,
                auth: { user: smtpUser, pass: smtpPass }
              });

        const fromAddr =
          smtpFrom ||
          (provider === 'gmail_smtp' ? `"Chène Botanical" <${gmailUser}>` : `"Chène Botanical" <${smtpUser}>`);

        await transporter.sendMail({
          from: fromAddr,
          to: recipient,
          subject,
          text,
          html
        });

        recordEmailLog({
          user_id: prefs.user_id,
          to: recipient,
          subject,
          provider,
          status: 'sent',
          error: null,
          reminder_id: templateOptions.reminderId || null,
          dedupe_key: dedupeKey
        });
        return { sent: true, configured: true, provider, to: recipient };
      }

      if (provider === 'resend') {
        const res = await fetch('https://api.resend.com/emails', {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${resendApiKey}`,
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({
            from: smtpFrom || 'Chène Botanical <reminders@resend.dev>',
            to: [recipient],
            subject,
            text,
            html
          })
        });
        const ok = res.ok;
        const errText = ok ? null : await res.text();
        recordEmailLog({
          user_id: prefs.user_id,
          to: recipient,
          subject,
          provider: 'resend',
          status: ok ? 'sent' : 'failed',
          error: errText,
          reminder_id: templateOptions.reminderId || null,
          dedupe_key: dedupeKey
        });
        return { sent: ok, configured: true, provider: 'resend', to: recipient, reason: errText };
      }

      if (provider === 'webhook') {
        const res = await fetch(webhookUrl, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ to: recipient, subject, text, notifications: items })
        });
        recordEmailLog({
          user_id: prefs.user_id,
          to: recipient,
          subject,
          provider: 'webhook',
          status: res.ok ? 'sent' : 'failed',
          error: res.ok ? null : `HTTP ${res.status}`,
          reminder_id: templateOptions.reminderId || null,
          dedupe_key: dedupeKey
        });
        return { sent: res.ok, configured: true, provider: 'webhook', to: recipient };
      }
    } catch (err) {
      let friendlyReason = err.message;
      if (/535-5\.7\.8|BadCredentials|Username and Password not accepted/i.test(err.message)) {
        friendlyReason =
          `Gmail rejected SMTP login for ${gmailUser || smtpUser || 'sender'}. Google requires a 16-character App Password (myaccount.google.com/apppasswords with 2-Step Verification on) instead of a regular password.`;
      }
      recordEmailLog({
        user_id: prefs.user_id,
        to: recipient,
        subject,
        provider,
        status: 'failed',
        error: friendlyReason,
        reminder_id: templateOptions.reminderId || null,
        dedupe_key: dedupeKey
      });
      return { sent: false, configured: true, provider, to: recipient, reason: friendlyReason };
    }

    return { sent: false, configured: false, reason: 'No transport matched.' };
  }

  function bindLoginEmail(rawUserId, userEmail, defaultTimezone = 'Asia/Kolkata') {
    const userId = normalizeUserId(rawUserId);
    const prefs = getPreferences(userId, defaultTimezone);
    const cleanEmail = String(userEmail || (userId.includes('@') ? userId : '')).trim();
    const isRealEmail = Boolean(cleanEmail && cleanEmail.includes('@') && !cleanEmail.startsWith('guest'));

    if (isRealEmail && (!prefs.email_address || prefs.email_address === userId)) {
      let changed = false;
      if (prefs.email_address !== cleanEmail) {
        prefs.email_address = cleanEmail;
        changed = true;
      }
      if (!prefs.email_user_toggled && !prefs.email_enabled) {
        prefs.email_enabled = true;
        changed = true;
      }
      if (!prefs.auto_daily_user_toggled && prefs.auto_daily_emails_enabled === undefined) {
        prefs.auto_daily_emails_enabled = true;
        changed = true;
      }
      if (changed) {
        prefs.updated_at = new Date().toISOString();
        persistStore();
        mirrorToSupabase('notification_preferences', [prefs]);
      }
    }
    return prefs;
  }

  function getPreferences(rawUserId, defaultTimezone = 'Asia/Kolkata') {
    const userId = normalizeUserId(rawUserId);
    if (!state.preferencesByUser[userId]) {
      state.preferencesByUser[userId] = createDefaultPreferences(userId, defaultTimezone);
      persistStore();
    }
    return state.preferencesByUser[userId];
  }

  function updatePreferences(rawUserId, payload) {
    const userId = normalizeUserId(rawUserId);
    const validation = validatePreferencesPayload(payload);
    if (!validation.valid) {
      return { status: 400, error: validation.error };
    }

    const existing = getPreferences(userId);
    const updated = {
      ...existing,
      ...validation.value,
      quiet_hours: validation.value.quiet_hours
        ? { ...existing.quiet_hours, ...validation.value.quiet_hours }
        : existing.quiet_hours,
      waking_hours: validation.value.waking_hours
        ? { ...(existing.waking_hours || { start: '07:00', end: '22:00' }), ...validation.value.waking_hours }
        : existing.waking_hours || { start: '07:00', end: '22:00' },
      email_user_toggled:
        validation.value.email_enabled !== undefined ? true : existing.email_user_toggled,
      auto_daily_user_toggled:
        validation.value.auto_daily_emails_enabled !== undefined
          ? true
          : existing.auto_daily_user_toggled,
      user_id: userId,
      id: userId,
      updated_at: new Date().toISOString()
    };

    state.preferencesByUser[userId] = updated;

    // If user disabled automatic daily emails, cancel future scheduled auto_daily reminders
    if (validation.value.auto_daily_emails_enabled === false) {
      for (const job of state.emailReminders) {
        if (job.user_id === userId && job.kind === 'auto_daily' && job.status === 'scheduled') {
          job.status = 'cancelled';
          job.last_error = 'Automatic daily reminders paused by user.';
          job.updated_at = updated.updated_at;
        }
      }
    }

    persistStore();
    mirrorToSupabase('notification_preferences', [updated]);

    if (validation.value.auto_daily_emails_enabled === true && updated.email_enabled) {
      ensureDailyRandomEmailJobs(userId, new Date());
    }

    return { status: 200, preferences: updated };
  }

  function getSchedules(rawUserId) {
    const userId = normalizeUserId(rawUserId);
    return state.reminderSchedules.filter((s) => s.user_id === userId);
  }

  /**
   * Computes pending care tasks directly from active schedules (due today or overdue).
   */
  function getPendingCareTasksForUser(rawUserId, nowDate = new Date()) {
    const userId = normalizeUserId(rawUserId);
    const prefs = getPreferences(userId);
    const tz = prefs.timezone || 'Asia/Kolkata';
    const now = nowDate instanceof Date ? nowDate : new Date(nowDate);
    const nowMs = now.getTime();
    const nowParts = getLocalPartsInTimezone(now, tz);

    const schedules = state.reminderSchedules.filter((s) => s.user_id === userId && s.is_active);
    const pending = [];
    const seenKeys = new Set();

    for (const sched of schedules) {
      const cat = mapCareTypeToCategory(sched.care_type);
      if (cat === 'watering' && prefs.watering_enabled === false) continue;
      if (cat === 'fertilizer' && prefs.fertilizer_enabled === false) continue;
      if (cat === 'maintenance' && prefs.maintenance_enabled === false) continue;

      const dueDate = new Date(sched.next_reminder_at);
      if (Number.isNaN(dueDate.getTime())) continue;
      const dueParts = getLocalPartsInTimezone(dueDate, tz);
      const isDueOrToday = dueDate.getTime() <= nowMs || dueParts.dateKey <= nowParts.dateKey;
      if (!isDueOrToday) continue;

      const dedupeKey = `${sched.plant_id}:${sched.care_type}`;
      if (seenKeys.has(dedupeKey)) continue;
      seenKeys.add(dedupeKey);

      const isOverdue = dueParts.dateKey < nowParts.dateKey;
      const daysOverdue = isOverdue
        ? Math.max(
            1,
            Math.round(
              (Date.UTC(nowParts.year, nowParts.month - 1, nowParts.day) -
                Date.UTC(dueParts.year, dueParts.month - 1, dueParts.day)) /
                86400000
            )
          )
        : 0;

      const copy = buildNotificationCopy({
        plantName: sched.plant_name,
        careType: sched.care_type,
        customLabel: sched.custom_label,
        isOverdue,
        daysOverdue
      });

      pending.push({
        plant_id: sched.plant_id,
        plant_name: sched.plant_name,
        care_activity: sched.care_type,
        task_name: sched.custom_label || sched.care_type,
        notification_type: cat,
        title: copy.title,
        message: copy.message,
        status: isOverdue ? 'overdue' : 'pending',
        due_at: sched.next_reminder_at,
        scheduled_at: sched.next_reminder_at
      });
    }

    return pending;
  }

  /**
   * Ensures 3 non-overlapping random daily email slots exist for the user's current local day
   * whenever automatic daily email reminders are enabled. Never fires immediately.
   */
  function ensureDailyRandomEmailJobs(rawUserId, nowInput = new Date()) {
    const userId = normalizeUserId(rawUserId);
    const prefs = getPreferences(userId);
    const recipient = String(prefs.email_address || '').trim();

    if (
      !prefs.email_enabled ||
      prefs.auto_daily_emails_enabled === false ||
      !recipient ||
      !recipient.includes('@') ||
      recipient.startsWith('guest')
    ) {
      return [];
    }

    const nowDate = nowInput instanceof Date ? nowInput : new Date(nowInput);
    const tz = prefs.timezone || 'Asia/Kolkata';
    const localNow = getLocalPartsInTimezone(nowDate, tz);
    const dateKey = localNow.dateKey;

    const existingForCycle = state.emailReminders.filter(
      (j) =>
        j.user_id === userId &&
        j.kind === 'auto_daily' &&
        j.cycle_date_key === dateKey
    );

    if (existingForCycle.length >= 3) {
      return existingForCycle;
    }

    const slots = generateThreeDailyRandomTimes({
      dateKey,
      wakingHours: prefs.waking_hours || { start: '07:00', end: '22:00' },
      quietHours: prefs.quiet_hours,
      timezone: tz,
      now: nowDate,
      randomFn
    });

    const createdJobs = [];
    const nowIso = nowDate.toISOString();

    for (const s of slots) {
      const dedupeKey = `auto_daily:${userId}:${dateKey}:${s.slot.toLowerCase()}`;
      const already = state.emailReminders.find((j) => j.dedupe_key === dedupeKey);
      if (already) continue;

      const job = {
        id: `email-auto-${userId}-${dateKey}-${s.slot.toLowerCase()}`,
        user_id: userId,
        recipient_email: recipient,
        kind: 'auto_daily',
        slot_label: s.slot,
        cycle_date_key: dateKey,
        plant_id: 'all',
        plant_name: 'All Pending Plants',
        care_type: 'pending_summary',
        custom_label: `${s.slot} Daily Check`,
        time_input: s.display12h,
        normalized_time: s.normalizedTime,
        timezone: tz,
        local_date_key: s.localDateKey,
        scheduled_at: s.scheduledAt,
        status: 'scheduled',
        attempts: 0,
        max_attempts: 3,
        next_retry_at: null,
        last_error: null,
        sent_at: null,
        dedupe_key: dedupeKey,
        created_at: nowIso,
        updated_at: nowIso
      };

      state.emailReminders.push(job);
      createdJobs.push(job);
    }

    if (createdJobs.length > 0) {
      persistStore();
      mirrorToSupabase('email_reminders', createdJobs);
    }

    return state.emailReminders.filter(
      (j) => j.user_id === userId && j.kind === 'auto_daily' && j.cycle_date_key === dateKey
    );
  }

  /**
   * Creates a future scheduled custom email reminder.
   * CRITICAL: NEVER triggers an email immediately upon creation!
   */
  function createCustomEmailReminder(rawUserId, payload, nowInput = new Date()) {
    const userId = normalizeUserId(rawUserId);
    const prefs = bindLoginEmail(userId, payload?.recipientEmail || '');
    const recipient = String(payload?.recipientEmail || prefs.email_address || '').trim();
    const tz = isValidTimezone(payload?.timezone) ? payload.timezone : prefs.timezone || 'Asia/Kolkata';

    if (!recipient || !recipient.includes('@') || recipient.startsWith('guest')) {
      return { status: 400, error: 'A valid logged-in email address is required for email reminders.' };
    }

    const plantId = String(payload?.plantId || 'all').trim();
    const plantName = String(payload?.plantName || (plantId === 'all' ? 'All Pending Plants' : 'Plant')).trim();
    const careType = String(payload?.careType || 'custom').trim();
    const customLabel = String(payload?.customLabel || payload?.label || '').trim();
    const timeInput = payload?.timeInput || payload?.time || '';
    const dateInput = payload?.dateInput || payload?.date || null;

    if (!customLabel || customLabel.length > 140) {
      return { status: 400, error: 'Reminder label is required (max 140 characters).' };
    }
    if (!VALID_CARE_TYPES.has(careType)) {
      return { status: 400, error: `Unsupported careType: ${careType}` };
    }

    const nowDate = nowInput instanceof Date ? nowInput : new Date(nowInput);
    const computed = computeNextCustomScheduledAt({
      timeInput,
      dateInput,
      timezone: tz,
      now: nowDate
    });
    if (!computed.valid) {
      return { status: 400, error: computed.error };
    }

    const nowIso = nowDate.toISOString();
    const id = `email-custom-${userId}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const job = {
      id,
      user_id: userId,
      recipient_email: recipient,
      kind: 'custom',
      slot_label: 'Custom',
      cycle_date_key: computed.localDateKey,
      plant_id: plantId,
      plant_name: plantName,
      care_type: careType,
      custom_label: customLabel,
      time_input: String(timeInput).trim(),
      normalized_time: computed.normalizedTime,
      display_time: computed.display12h,
      timezone: computed.timezone,
      local_date_key: computed.localDateKey,
      scheduled_at: computed.scheduledAt,
      rolled_to_next_day: computed.rolledToNextDay,
      status: 'scheduled',
      attempts: 0,
      max_attempts: 3,
      next_retry_at: null,
      last_error: null,
      sent_at: null,
      dedupe_key: `custom:${id}:${computed.scheduledAt}`,
      created_at: nowIso,
      updated_at: nowIso
    };

    state.emailReminders.push(job);
    persistStore();
    mirrorToSupabase('email_reminders', [job]);

    return { status: 201, reminder: job };
  }

  /**
   * Edits an existing custom email reminder's time/note/plant.
   * CRITICAL: NEVER triggers an email immediately upon editing!
   */
  function updateCustomEmailReminder(rawUserId, reminderId, payload, nowInput = new Date()) {
    const userId = normalizeUserId(rawUserId);
    const job = state.emailReminders.find((j) => j.id === reminderId);
    if (!job) return { status: 404, error: 'Email reminder not found.' };
    if (job.user_id !== userId) return { status: 403, error: 'Forbidden: access denied.' };
    if (job.kind !== 'custom') {
      return { status: 400, error: 'Automatic daily slots cannot be converted manually; delete or pause instead.' };
    }

    const tz = isValidTimezone(payload?.timezone) ? payload.timezone : job.timezone || 'Asia/Kolkata';
    const timeInput = payload?.timeInput || payload?.time || job.time_input;
    const dateInput = payload?.dateInput !== undefined ? payload.dateInput : job.local_date_key;
    const nowDate = nowInput instanceof Date ? nowInput : new Date(nowInput);

    const computed = computeNextCustomScheduledAt({
      timeInput,
      dateInput,
      timezone: tz,
      now: nowDate
    });
    if (!computed.valid) {
      return { status: 400, error: computed.error };
    }

    if (payload?.customLabel !== undefined) {
      const lbl = String(payload.customLabel).trim();
      if (!lbl || lbl.length > 140) return { status: 400, error: 'Invalid reminder label.' };
      job.custom_label = lbl;
    }
    if (payload?.plantId !== undefined) job.plant_id = String(payload.plantId).trim() || 'all';
    if (payload?.plantName !== undefined) job.plant_name = String(payload.plantName).trim() || 'Plant';
    if (payload?.careType !== undefined && VALID_CARE_TYPES.has(payload.careType)) {
      job.care_type = payload.careType;
    }

    job.time_input = String(timeInput).trim();
    job.normalized_time = computed.normalizedTime;
    job.display_time = computed.display12h;
    job.timezone = computed.timezone;
    job.local_date_key = computed.localDateKey;
    job.cycle_date_key = computed.localDateKey;
    job.scheduled_at = computed.scheduledAt;
    job.rolled_to_next_day = computed.rolledToNextDay;
    job.status = 'scheduled';
    job.last_error = null;
    job.next_retry_at = null;
    job.sent_at = null;
    job.attempts = 0;
    job.dedupe_key = `custom:${job.id}:${computed.scheduledAt}`;
    job.updated_at = nowDate.toISOString();

    persistStore();
    mirrorToSupabase('email_reminders', [job]);
    return { status: 200, reminder: job };
  }

  function cancelEmailReminder(rawUserId, reminderId, reason = 'Cancelled by user.') {
    const userId = normalizeUserId(rawUserId);
    const job = state.emailReminders.find((j) => j.id === reminderId);
    if (!job) return { status: 404, error: 'Email reminder not found.' };
    if (job.user_id !== userId) return { status: 403, error: 'Forbidden: access denied.' };

    job.status = 'cancelled';
    job.last_error = reason;
    job.updated_at = new Date().toISOString();
    persistStore();
    mirrorToSupabase('email_reminders', [job]);
    return { status: 200, reminder: job };
  }

  function deleteEmailReminder(rawUserId, reminderId) {
    const userId = normalizeUserId(rawUserId);
    const job = state.emailReminders.find((j) => j.id === reminderId);
    if (!job) return { status: 404, error: 'Email reminder not found.' };
    if (job.user_id !== userId) return { status: 403, error: 'Forbidden: access denied.' };

    state.emailReminders = state.emailReminders.filter((j) => j.id !== reminderId);
    persistStore();
    return { status: 200, deletedId: reminderId };
  }

  function getEmailReminders(rawUserId) {
    const userId = normalizeUserId(rawUserId);
    const prefs = getPreferences(userId);
    const all = state.emailReminders
      .filter((j) => j.user_id === userId)
      .sort((a, b) => new Date(a.scheduled_at).getTime() - new Date(b.scheduled_at).getTime());

    const upcoming = all.filter((j) => j.status === 'scheduled');
    const history = all
      .filter((j) => j.status === 'sent' || j.status === 'cancelled')
      .sort((a, b) => new Date(b.updated_at).getTime() - new Date(a.updated_at).getTime());
    const failed = all
      .filter((j) => j.status === 'failed')
      .sort((a, b) => new Date(b.updated_at).getTime() - new Date(a.updated_at).getTime());

    const nextJob = upcoming[0] || null;
    return {
      status: 200,
      reminders: all,
      upcoming,
      history,
      failed,
      nextScheduled: nextJob,
      autoDailyEnabled: Boolean(prefs.auto_daily_emails_enabled !== false && prefs.email_enabled),
      summary: {
        scheduled: upcoming.length,
        sent: all.filter((j) => j.status === 'sent').length,
        failed: failed.length,
        cancelled: all.filter((j) => j.status === 'cancelled').length
      },
      emailStatus: getEmailStatus(userId)
    };
  }

  /**
   * Checks whether a custom scheduled email reminder is still valid and pending.
   * Cancels automatically if linked plant was deleted or care task was completed beforehand.
   */
  function checkCustomJobStillPending(job, nowDate) {
    if (!job.plant_id || job.plant_id === 'all') {
      return { stillPending: true };
    }

    const userPlants = state.plantsByUser?.[job.user_id];
    if (Array.isArray(userPlants) && !userPlants.some((p) => String(p.id) === String(job.plant_id))) {
      return { stillPending: false, reason: 'Plant was deleted before reminder time.' };
    }

    if (job.care_type && job.care_type !== 'custom') {
      const sched = state.reminderSchedules.find(
        (s) =>
          s.user_id === job.user_id &&
          String(s.plant_id) === String(job.plant_id) &&
          s.care_type === job.care_type
      );
      if (sched) {
        if (!sched.is_active) {
          return { stillPending: false, reason: 'Schedule paused before reminder time.' };
        }
        const jobCreatedMs = new Date(job.created_at).getTime();
        const completedMs = sched.last_completed_at ? new Date(sched.last_completed_at).getTime() : 0;
        const nextDueMs = sched.next_reminder_at ? new Date(sched.next_reminder_at).getTime() : 0;
        // Completed after reminder creation, or next due pushed meaningfully past reminder date
        if (completedMs > jobCreatedMs || nextDueMs > nowDate.getTime() + 60 * 60 * 1000) {
          return { stillPending: false, reason: 'Task completed before scheduled reminder time.' };
        }
      }
    }

    return { stillPending: true };
  }

  /**
   * Background email scheduler tick.
   * Evaluates due scheduled email jobs & eligible retries without duplicate deliveries.
   */
  async function processEmailReminders({
    now = new Date(),
    targetUserId = null,
    retryDelayMs = 5 * 60 * 1000
  } = {}) {
    const nowDate = now instanceof Date ? now : new Date(now);
    const nowMs = nowDate.getTime();
    const filterUser = targetUserId ? normalizeUserId(targetUserId) : null;

    // Ensure 3 daily random slots exist for eligible users
    const userIdsToCheck = filterUser
      ? [filterUser]
      : Object.keys(state.preferencesByUser || {});
    for (const uid of userIdsToCheck) {
      ensureDailyRandomEmailJobs(uid, nowDate);
    }

    const candidates = state.emailReminders.filter((job) => {
      if (filterUser && job.user_id !== filterUser) return false;
      if (inFlightEmailJobIds.has(job.id)) return false;

      if (job.status === 'scheduled') {
        return new Date(job.scheduled_at).getTime() <= nowMs;
      }
      if (job.status === 'failed') {
        const attempts = Number(job.attempts) || 0;
        const maxAttempts = Number(job.max_attempts) || 3;
        if (attempts >= maxAttempts) return false;
        const retryAt = job.next_retry_at ? new Date(job.next_retry_at).getTime() : 0;
        return retryAt <= nowMs;
      }
      return false;
    });

    let sentCount = 0;
    let failedCount = 0;
    let cancelledCount = 0;
    const results = [];

    for (const job of candidates) {
      inFlightEmailJobIds.add(job.id);
      try {
        const prefs = getPreferences(job.user_id);
        const tz = job.timezone || prefs.timezone || 'Asia/Kolkata';

        // Duplicate delivery guard across restarts
        const alreadyLoggedSent = state.emailDeliveryLogs.some(
          (l) => l.status === 'sent' && l.dedupe_key === job.dedupe_key
        );
        if (alreadyLoggedSent) {
          job.status = 'sent';
          job.updated_at = nowDate.toISOString();
          continue;
        }

        if (!prefs.email_enabled) {
          job.status = 'cancelled';
          job.last_error = 'Email reminders disabled by user.';
          job.updated_at = nowDate.toISOString();
          cancelledCount++;
          results.push({ id: job.id, status: 'cancelled', reason: job.last_error });
          continue;
        }

        const effectivePrefs = {
          ...prefs,
          email_enabled: true,
          email_address: job.recipient_email || prefs.email_address,
          timezone: tz
        };

        if (job.kind === 'auto_daily') {
          if (prefs.auto_daily_emails_enabled === false) {
            job.status = 'cancelled';
            job.last_error = 'Automatic daily reminders disabled.';
            job.updated_at = nowDate.toISOString();
            cancelledCount++;
            results.push({ id: job.id, status: 'cancelled', reason: job.last_error });
            continue;
          }

          const pendingTasks = getPendingCareTasksForUser(job.user_id, nowDate);
          if (pendingTasks.length === 0) {
            job.status = 'cancelled';
            job.last_error = 'All plant care tasks completed — no reminder needed.';
            job.updated_at = nowDate.toISOString();
            cancelledCount++;
            results.push({ id: job.id, status: 'cancelled', reason: job.last_error });
            continue;
          }

          const dispatchRes = await dispatchEmailReminder(effectivePrefs, pendingTasks, {
            mode: 'auto_daily',
            subject: '🌱 Plant Care Reminder – Tasks Pending',
            scheduleInfo: `${job.slot_label} Automatic Reminder (${job.time_input || job.normalized_time} ${tz})`,
            reminderId: job.id,
            dedupeKey: job.dedupe_key,
            timezone: tz
          });

          if (dispatchRes.sent) {
            job.status = 'sent';
            job.sent_at = nowDate.toISOString();
            job.attempts = (job.attempts || 0) + 1;
            job.last_error = null;
            job.next_retry_at = null;
            job.updated_at = nowDate.toISOString();
            sentCount++;
            results.push({ id: job.id, status: 'sent', to: dispatchRes.to });
          } else {
            job.attempts = (job.attempts || 0) + 1;
            job.status = 'failed';
            job.last_error = dispatchRes.reason || 'Delivery failed';
            job.next_retry_at =
              job.attempts < (job.max_attempts || 3)
                ? new Date(nowMs + retryDelayMs * job.attempts).toISOString()
                : null;
            job.updated_at = nowDate.toISOString();
            failedCount++;
            results.push({ id: job.id, status: 'failed', reason: job.last_error });
          }
        } else {
          // Custom time-based email reminder
          const pendingCheck = checkCustomJobStillPending(job, nowDate);
          if (!pendingCheck.stillPending) {
            job.status = 'cancelled';
            job.last_error = pendingCheck.reason;
            job.updated_at = nowDate.toISOString();
            cancelledCount++;
            results.push({ id: job.id, status: 'cancelled', reason: pendingCheck.reason });
            continue;
          }

          const customItem = {
            plant_id: job.plant_id,
            plant_name: job.plant_name,
            care_activity: job.care_type,
            task_name: job.custom_label,
            custom_label: job.custom_label,
            notification_type: mapCareTypeToCategory(job.care_type),
            title: job.custom_label,
            message: `Scheduled custom care reminder for ${job.plant_name}: ${job.custom_label}.`,
            status: 'scheduled',
            due_at: job.scheduled_at,
            scheduled_at: job.scheduled_at
          };

          const dispatchRes = await dispatchEmailReminder(effectivePrefs, customItem, {
            mode: 'custom',
            subject: `🌱 Plant Care Reminder – ${job.custom_label}`,
            scheduleInfo: `Custom Time Reminder (${job.display_time || job.time_input} ${tz})`,
            reminderId: job.id,
            dedupeKey: job.dedupe_key,
            timezone: tz
          });

          if (dispatchRes.sent) {
            job.status = 'sent';
            job.sent_at = nowDate.toISOString();
            job.attempts = (job.attempts || 0) + 1;
            job.last_error = null;
            job.next_retry_at = null;
            job.updated_at = nowDate.toISOString();
            sentCount++;
            results.push({ id: job.id, status: 'sent', to: dispatchRes.to });
          } else {
            job.attempts = (job.attempts || 0) + 1;
            job.status = 'failed';
            job.last_error = dispatchRes.reason || 'Delivery failed';
            job.next_retry_at =
              job.attempts < (job.max_attempts || 3)
                ? new Date(nowMs + retryDelayMs * job.attempts).toISOString()
                : null;
            job.updated_at = nowDate.toISOString();
            failedCount++;
            results.push({ id: job.id, status: 'failed', reason: job.last_error });
          }
        }
      } finally {
        inFlightEmailJobIds.delete(job.id);
      }
    }

    state.schedulerMeta = {
      ...(state.schedulerMeta || {}),
      lastEmailCheckAt: nowDate.toISOString()
    };

    if (candidates.length > 0 || !filterUser) {
      persistStore();
    }

    return {
      evaluated: candidates.length,
      sentCount,
      failedCount,
      cancelledCount,
      results
    };
  }

  function syncPlantSchedules(rawUserId, plants, options = {}) {
    const userId = normalizeUserId(rawUserId);
    if (!Array.isArray(plants)) {
      return { status: 400, error: 'plants must be an array.' };
    }

    const prefs = bindLoginEmail(userId, options.userEmail, options.timezone || 'Asia/Kolkata');
    const isWinterMode = Boolean(options.isWinterMode);
    const nowDate = new Date();
    const nowIso = nowDate.toISOString();

    state.plantsByUser[userId] = plants;

    const plantIds = new Set(plants.map((p) => String(p.id)));
    const retained = state.reminderSchedules.filter((s) => {
      if (s.user_id !== userId) return true;
      if (s.is_custom && plantIds.has(s.plant_id)) return true;
      return false;
    });

    const careActivities = ['water', 'fertilize', 'prune', 'mist', 'rotate', 'repot'];
    const generatedForUser = [];

    for (const plant of plants) {
      if (!plant || !plant.id) continue;
      const pid = String(plant.id);
      const intervals = plant.intervals || {};

      for (const act of careActivities) {
        const freq = Number(intervals[act]);
        if (!freq || freq <= 0) continue;

        const scheduleId = `sched-${userId}-${pid}-${act}`;
        const existing = state.reminderSchedules.find((s) => s.id === scheduleId);
        const lastCompleted = plant.lastCare?.[act] || existing?.last_completed_at || null;
        const snoozedUntil = plant.snoozedUntil?.[act] || null;

        const nextReminderAt = computeNextReminderAt({
          lastCompletedAt: lastCompleted,
          frequencyDays: freq,
          careType: act,
          preferredTime: prefs.preferred_time,
          timezone: prefs.timezone,
          isWinterMode,
          snoozedUntil
        });

        generatedForUser.push({
          id: scheduleId,
          user_id: userId,
          plant_id: pid,
          plant_name: plant.name || 'Unnamed Plant',
          care_type: act,
          custom_label: null,
          frequency: freq,
          preferred_time: prefs.preferred_time,
          next_reminder_at: nextReminderAt,
          last_completed_at: lastCompleted,
          is_active: existing ? existing.is_active : true,
          is_custom: false,
          updated_at: nowIso
        });
      }
    }

    state.reminderSchedules = [...retained, ...generatedForUser];

    // Cancel any scheduled custom email reminders for plants that were removed
    for (const job of state.emailReminders) {
      if (
        job.user_id === userId &&
        job.kind === 'custom' &&
        job.status === 'scheduled' &&
        job.plant_id &&
        job.plant_id !== 'all' &&
        !plantIds.has(String(job.plant_id))
      ) {
        job.status = 'cancelled';
        job.last_error = 'Plant deleted before reminder time.';
        job.updated_at = nowIso;
      }
    }

    // Generate daily random 3 slots if eligible (never triggers emails immediately!)
    ensureDailyRandomEmailJobs(userId, nowDate);

    persistStore();

    const allUserSchedules = getSchedules(userId);
    mirrorToSupabase('reminder_schedules', allUserSchedules);

    const runResult = runDueScheduler({ targetUserId: userId, now: nowDate });

    return {
      status: 200,
      schedules: allUserSchedules,
      generatedNotifications: runResult.created
    };
  }

  function createCustomReminder(rawUserId, payload) {
    const userId = normalizeUserId(rawUserId);
    const validation = validateCustomReminderPayload(payload);
    if (!validation.valid) {
      return { status: 400, error: validation.error };
    }

    const data = validation.value;
    const scheduleRow = {
      id: `custom-${userId}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      user_id: userId,
      plant_id: data.plantId,
      plant_name: data.plantName,
      care_type: data.careType,
      custom_label: data.customLabel,
      frequency: data.frequency,
      preferred_time: null,
      next_reminder_at: data.nextReminderAt,
      last_completed_at: null,
      is_active: true,
      is_custom: true,
      updated_at: new Date().toISOString()
    };

    state.reminderSchedules.push(scheduleRow);
    persistStore();
    mirrorToSupabase('reminder_schedules', [scheduleRow]);

    // CRITICAL: Do NOT trigger any email when creating a custom reminder.
    // Only evaluate in-app notifications if the schedule timestamp itself was already due.
    const runResult = runDueScheduler({ targetUserId: userId });

    return {
      status: 201,
      schedule: scheduleRow,
      generatedNotifications: runResult.created
    };
  }

  function toggleScheduleActive(rawUserId, scheduleId, isActive) {
    const userId = normalizeUserId(rawUserId);
    const schedule = state.reminderSchedules.find((s) => s.id === scheduleId);
    if (!schedule) return { status: 404, error: 'Schedule not found.' };
    if (schedule.user_id !== userId) return { status: 403, error: 'Forbidden: access denied.' };

    schedule.is_active = Boolean(isActive);
    schedule.updated_at = new Date().toISOString();
    persistStore();
    mirrorToSupabase('reminder_schedules', [schedule]);

    return { status: 200, schedule };
  }

  function deleteSchedule(rawUserId, scheduleId) {
    const userId = normalizeUserId(rawUserId);
    const schedule = state.reminderSchedules.find((s) => s.id === scheduleId);
    if (!schedule) return { status: 404, error: 'Schedule not found.' };
    if (schedule.user_id !== userId) return { status: 403, error: 'Forbidden: access denied.' };

    state.reminderSchedules = state.reminderSchedules.filter((s) => s.id !== scheduleId);
    persistStore();
    return { status: 200, deletedId: scheduleId };
  }

  /**
   * Evaluates in-app/browser notifications ONLY (never dispatches immediate emails here).
   * Email delivery is exclusively controlled by `processEmailReminders` on scheduled timestamps.
   */
  function runDueScheduler({ now = new Date(), targetUserId = null, bypassQuietHours = false } = {}) {
    const nowDate = now instanceof Date ? now : new Date(now);
    const filterUser = targetUserId ? normalizeUserId(targetUserId) : null;

    const targetSchedules = filterUser
      ? state.reminderSchedules.filter((s) => s.user_id === filterUser)
      : state.reminderSchedules;

    const { created, skipped } = evaluateSchedulesDue({
      schedules: targetSchedules,
      existingNotifications: state.notifications,
      preferences: (uid) => getPreferences(uid),
      now: nowDate,
      bypassQuietHours
    });

    if (created.length > 0) {
      state.notifications.unshift(...created);
      if (state.notifications.length > 1000) {
        state.notifications = state.notifications.slice(0, 1000);
      }
    }

    state.schedulerMeta = {
      ...(state.schedulerMeta || {}),
      lastRunAt: nowDate.toISOString(),
      totalRuns: (state.schedulerMeta?.totalRuns || 0) + 1
    };

    if (created.length > 0 || !filterUser) {
      persistStore();
    }

    if (created.length > 0) {
      mirrorToSupabase('notifications', created);
      if (typeof onEvents === 'function') {
        onEvents(created);
      }
    }

    return {
      created,
      skipped,
      meta: state.schedulerMeta
    };
  }

  async function sendPendingSummaryToEmail(rawUserId, overrideEmail = null) {
    const userId = normalizeUserId(rawUserId);
    const prefs = bindLoginEmail(userId, overrideEmail);
    const effectivePrefs = overrideEmail
      ? { ...prefs, email_enabled: true, email_address: overrideEmail.trim() }
      : prefs;

    runDueScheduler({ targetUserId: userId, bypassQuietHours: true });
    const pendingTasks = getPendingCareTasksForUser(userId, new Date());

    if (pendingTasks.length === 0) {
      return {
        sent: false,
        pendingCount: 0,
        configured: detectEmailProvider().configured,
        reason: 'All tasks are completed! No pending tasks to email.'
      };
    }

    const res = await dispatchEmailReminder(effectivePrefs, pendingTasks, {
      mode: 'summary',
      subject: '🌱 Plant Care Reminder – Tasks Pending',
      scheduleInfo: 'Manual Pending Tasks Summary',
      timezone: effectivePrefs.timezone || 'Asia/Kolkata'
    });
    return { ...res, pendingCount: pendingTasks.length };
  }

  function getEmailStatus(rawUserId) {
    const userId = normalizeUserId(rawUserId);
    const prefs = getPreferences(userId);
    const { configured, provider } = detectEmailProvider();
    const logs = state.emailDeliveryLogs.filter((l) => l.user_id === userId).slice(0, 20);
    const upcomingEmail = state.emailReminders
      .filter((j) => j.user_id === userId && j.status === 'scheduled')
      .sort((a, b) => new Date(a.scheduled_at).getTime() - new Date(b.scheduled_at).getTime())[0] || null;

    return {
      configured,
      provider,
      emailEnabled: Boolean(prefs.email_enabled),
      autoDailyEnabled: Boolean(prefs.auto_daily_emails_enabled !== false && prefs.email_enabled),
      recipientEmail: prefs.email_address || '',
      nextEmailAt: upcomingEmail?.scheduled_at || null,
      nextEmailLabel: upcomingEmail ? `${upcomingEmail.slot_label} (${upcomingEmail.time_input})` : null,
      logs
    };
  }

  function getNotifications(rawUserId) {
    const userId = normalizeUserId(rawUserId);
    const items = state.notifications
      .filter((n) => n.user_id === userId)
      .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());

    return {
      status: 200,
      notifications: items,
      unreadCount: items.filter((n) => !n.is_read).length,
      schedulerMeta: state.schedulerMeta,
      emailStatus: getEmailStatus(userId)
    };
  }

  function updateNotification(rawUserId, notificationId, patch = {}) {
    const userId = normalizeUserId(rawUserId);
    const notif = state.notifications.find((n) => n.id === notificationId);
    if (!notif) return { status: 404, error: 'Notification not found.' };
    if (notif.user_id !== userId) {
      return { status: 403, error: 'Forbidden: cannot modify another user\'s notification.' };
    }

    if (patch.is_read !== undefined) {
      notif.is_read = Boolean(patch.is_read);
    }
    if (
      patch.status !== undefined &&
      ['pending', 'sent', 'overdue', 'completed', 'dismissed', 'snoozed'].includes(patch.status)
    ) {
      notif.status = patch.status;
      if (patch.status === 'completed' || patch.status === 'dismissed') {
        notif.is_read = true;
      }
    }

    persistStore();
    mirrorToSupabase('notifications', [notif]);
    return { status: 200, notification: notif };
  }

  function markAllRead(rawUserId) {
    const userId = normalizeUserId(rawUserId);
    let updatedCount = 0;
    const touched = [];

    for (const notif of state.notifications) {
      if (notif.user_id === userId && !notif.is_read) {
        notif.is_read = true;
        updatedCount++;
        touched.push(notif);
      }
    }

    if (updatedCount > 0) {
      persistStore();
      mirrorToSupabase('notifications', touched);
    }

    return { status: 200, updatedCount };
  }

  function deleteNotification(rawUserId, notificationId) {
    const userId = normalizeUserId(rawUserId);
    const notif = state.notifications.find((n) => n.id === notificationId);
    if (!notif) return { status: 404, error: 'Notification not found.' };
    if (notif.user_id !== userId) {
      return { status: 403, error: 'Forbidden: cannot delete another user\'s notification.' };
    }

    state.notifications = state.notifications.filter((n) => n.id !== notificationId);
    persistStore();
    return { status: 200, deletedId: notificationId };
  }

  function clearNotifications(rawUserId) {
    const userId = normalizeUserId(rawUserId);
    const before = state.notifications.length;
    state.notifications = state.notifications.filter((n) => n.user_id !== userId);
    const removedCount = before - state.notifications.length;
    if (removedCount > 0) {
      persistStore();
    }
    return { status: 200, removedCount };
  }

  function completeCareAction(
    rawUserId,
    { plantId, careType, completedAt = new Date().toISOString(), isWinterMode = false }
  ) {
    const userId = normalizeUserId(rawUserId);
    const prefs = getPreferences(userId);

    for (const notif of state.notifications) {
      if (
        notif.user_id === userId &&
        notif.plant_id === plantId &&
        notif.care_activity === careType &&
        notif.status !== 'completed'
      ) {
        notif.status = 'completed';
        notif.is_read = true;
      }
    }

    for (const sched of state.reminderSchedules) {
      if (sched.user_id === userId && sched.plant_id === plantId && sched.care_type === careType) {
        sched.last_completed_at = completedAt;
        sched.next_reminder_at = computeNextReminderAt({
          lastCompletedAt: completedAt,
          frequencyDays: sched.frequency,
          careType,
          preferredTime: prefs.preferred_time,
          timezone: prefs.timezone,
          isWinterMode
        });
        sched.updated_at = completedAt;
      }
    }

    // Cancel any open custom email reminders linked to this specific plant + care activity
    for (const job of state.emailReminders) {
      if (
        job.user_id === userId &&
        job.kind === 'custom' &&
        job.status === 'scheduled' &&
        String(job.plant_id) === String(plantId) &&
        job.care_type === careType
      ) {
        job.status = 'cancelled';
        job.last_error = 'Task completed before scheduled reminder time.';
        job.updated_at = completedAt;
      }
    }

    persistStore();
    return { status: 200, ok: true };
  }

  return {
    getPreferences,
    bindLoginEmail,
    updatePreferences,
    getSchedules,
    syncPlantSchedules,
    createCustomReminder,
    toggleScheduleActive,
    deleteSchedule,
    runDueScheduler,
    getNotifications,
    updateNotification,
    markAllRead,
    deleteNotification,
    clearNotifications,
    completeCareAction,
    dispatchEmailReminder,
    sendPendingSummaryToEmail,
    getEmailStatus,
    // Scheduled Email Reminder API
    ensureDailyRandomEmailJobs,
    createCustomEmailReminder,
    updateCustomEmailReminder,
    cancelEmailReminder,
    deleteEmailReminder,
    getEmailReminders,
    getPendingCareTasksForUser,
    processEmailReminders,
    _getState: () => state
  };
}
