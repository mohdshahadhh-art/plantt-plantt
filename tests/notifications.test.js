import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import {
  createSchedulerEngine,
  isWithinQuietHours,
  computeNextReminderAt,
  validatePreferencesPayload,
  validateCustomReminderPayload,
  parseTimeInput
} from '../server/schedulerEngine.js';
import { evaluateSchedulesDue } from '../src/utils/reminderCore.js';

function createTempStorePath(label) {
  return path.join(os.tmpdir(), `chene-test-${label}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}.json`);
}

function cleanupFile(filePath) {
  try {
    if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
  } catch {}
}

test('1. Adding a plant creates care schedules and due reminders generate notifications', () => {
  const storePath = createTempStorePath('add-plant');
  try {
    const engine = createSchedulerEngine({ storePath });
    const userId = 'claire@gmail.com';
    const tenDaysAgo = new Date(Date.now() - 10 * 86400000).toISOString();

    const plants = [
      {
        id: 'plant-monstera',
        name: 'Monty',
        species: 'Monstera Deliciosa',
        intervals: { water: 7, fertilize: 21, prune: 45, rotate: 14, repot: 365 },
        lastCare: { water: tenDaysAgo, fertilize: tenDaysAgo, prune: tenDaysAgo, rotate: tenDaysAgo, repot: tenDaysAgo }
      }
    ];

    const syncRes = engine.syncPlantSchedules(userId, plants, { timezone: 'UTC' });
    assert.equal(syncRes.status, 200);
    assert.equal(syncRes.schedules.length, 5);

    const { notifications, unreadCount } = engine.getNotifications(userId);
    assert.ok(notifications.length >= 1, 'Overdue watering schedule should generate a notification');
    const waterNotif = notifications.find((n) => n.care_activity === 'water');
    assert.ok(waterNotif);
    assert.equal(waterNotif.plant_name, 'Monty');
    assert.equal(waterNotif.notification_type, 'watering');
    assert.equal(unreadCount, notifications.length);
  } finally {
    cleanupFile(storePath);
  }
});

test('2. Completing watering marks notifications completed and reschedules next reminder', () => {
  const storePath = createTempStorePath('complete-water');
  try {
    const engine = createSchedulerEngine({ storePath });
    const userId = 'curator@gmail.com';
    const eightDaysAgo = new Date(Date.now() - 8 * 86400000).toISOString();

    engine.syncPlantSchedules(userId, [
      {
        id: 'plant-1',
        name: 'Aloe Vera',
        intervals: { water: 7 },
        lastCare: { water: eightDaysAgo }
      }
    ]);

    let state = engine.getNotifications(userId);
    assert.equal(state.unreadCount, 1);

    const completedAt = new Date().toISOString();
    engine.completeCareAction(userId, { plantId: 'plant-1', careType: 'water', completedAt });

    state = engine.getNotifications(userId);
    assert.equal(state.unreadCount, 0);
    assert.equal(state.notifications[0].status, 'completed');

    const [sched] = engine.getSchedules(userId);
    assert.equal(sched.last_completed_at, completedAt);
    assert.ok(new Date(sched.next_reminder_at).getTime() > Date.now(), 'Next watering reminder should be in the future');
  } finally {
    cleanupFile(storePath);
  }
});

test('3. Scheduler deduplication prevents duplicate notifications on repeated runs', () => {
  const storePath = createTempStorePath('dedupe');
  try {
    const engine = createSchedulerEngine({ storePath });
    const userId = 'alice@gmail.com';
    const oldDate = new Date(Date.now() - 10 * 86400000).toISOString();

    engine.syncPlantSchedules(userId, [
      { id: 'plant-pothos', name: 'Pothos', intervals: { water: 5 }, lastCare: { water: oldDate } }
    ]);

    const firstCount = engine.getNotifications(userId).notifications.length;
    const secondRun = engine.runDueScheduler({ targetUserId: userId });
    const thirdRun = engine.runDueScheduler({ targetUserId: userId });

    assert.equal(secondRun.created.length, 0);
    assert.equal(thirdRun.created.length, 0);
    assert.equal(engine.getNotifications(userId).notifications.length, firstCount);
  } finally {
    cleanupFile(storePath);
  }
});

test('4. Notification preferences, quiet hours, and timezone/DST are respected', () => {
  const storePath = createTempStorePath('prefs');
  try {
    const engine = createSchedulerEngine({ storePath });
    const userId = 'bob@gmail.com';

    // Overnight quiet hours check (22:00 to 07:00 in Asia/Kolkata UTC+5:30)
    // 18:00 UTC is 23:30 IST -> inside quiet hours!
    const nightUtc = new Date('2026-06-15T18:00:00Z');
    assert.equal(isWithinQuietHours(nightUtc, { enabled: true, start: '22:00', end: '07:00' }, 'Asia/Kolkata'), true);
    // 04:00 UTC is 09:30 IST -> outside quiet hours!
    const morningUtc = new Date('2026-06-15T04:00:00Z');
    assert.equal(isWithinQuietHours(morningUtc, { enabled: true, start: '22:00', end: '07:00' }, 'Asia/Kolkata'), false);

    // Disable watering, enable fertilizer
    const prefRes = engine.updatePreferences(userId, {
      watering_enabled: false,
      fertilizer_enabled: true,
      timezone: 'America/New_York',
      preferred_time: '09:00'
    });
    assert.equal(prefRes.status, 200);

    const oldDate = new Date(Date.now() - 40 * 86400000).toISOString();
    engine.syncPlantSchedules(userId, [
      { id: 'p-1', name: 'Peace Lily', intervals: { water: 5, fertilize: 30 }, lastCare: { water: oldDate, fertilize: oldDate } }
    ]);

    const notifs = engine.getNotifications(userId).notifications;
    assert.equal(notifs.some((n) => n.care_activity === 'water'), false, 'Watering disabled in prefs');
    assert.equal(notifs.some((n) => n.care_activity === 'fertilize'), true, 'Fertilizing enabled in prefs');

    // Verify DST-aware scheduling across winter/summer boundary
    const nextDstIso = computeNextReminderAt({
      lastCompletedAt: '2026-03-07T15:00:00Z',
      frequencyDays: 2,
      careType: 'water',
      preferredTime: '09:00',
      timezone: 'America/New_York'
    });
    const nyClock = new Intl.DateTimeFormat('en-GB', {
      timeZone: 'America/New_York',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false
    }).format(new Date(nextDstIso));
    assert.equal(nyClock, '09:00', 'Preferred local hour must remain 09:00 across DST change');
  } finally {
    cleanupFile(storePath);
  }
});

test('5. Unread count updates accurately across read, markAllRead, delete, and clearAll', () => {
  const storePath = createTempStorePath('unread');
  try {
    const engine = createSchedulerEngine({ storePath });
    const userId = 'reader@gmail.com';
    const oldDate = new Date(Date.now() - 35 * 86400000).toISOString();

    engine.syncPlantSchedules(userId, [
      { id: 'p-1', name: 'Monty', intervals: { water: 7, fertilize: 21 }, lastCare: { water: oldDate, fertilize: oldDate } }
    ]);

    let state = engine.getNotifications(userId);
    assert.equal(state.notifications.length, 2);
    assert.equal(state.unreadCount, 2);

    engine.updateNotification(userId, state.notifications[0].id, { is_read: true });
    assert.equal(engine.getNotifications(userId).unreadCount, 1);

    engine.markAllRead(userId);
    assert.equal(engine.getNotifications(userId).unreadCount, 0);

    engine.deleteNotification(userId, state.notifications[0].id);
    assert.equal(engine.getNotifications(userId).notifications.length, 1);

    engine.clearNotifications(userId);
    assert.equal(engine.getNotifications(userId).notifications.length, 0);
  } finally {
    cleanupFile(storePath);
  }
});

test('6. Offline schedule evaluation triggers reminders without backend connection', () => {
  const pastDue = new Date(Date.now() - 2 * 86400000).toISOString();
  const offlineEval = evaluateSchedulesDue({
    schedules: [
      {
        id: 'sched-offline-1',
        user_id: 'offline@gmail.com',
        plant_id: 'p-offline',
        plant_name: 'Snake Plant',
        care_type: 'water',
        custom_label: null,
        frequency: 14,
        next_reminder_at: pastDue,
        is_active: true,
        is_custom: false
      }
    ],
    existingNotifications: [],
    preferences: {
      notifications_enabled: true,
      watering_enabled: true,
      fertilizer_enabled: true,
      maintenance_enabled: true,
      overdue_reminders_enabled: true,
      quiet_hours: { enabled: false, start: '22:00', end: '07:00' },
      timezone: 'UTC'
    }
  });

  assert.equal(offlineEval.created.length, 1);
  assert.equal(offlineEval.created[0].plant_name, 'Snake Plant');
  assert.equal(offlineEval.created[0].status, 'overdue');
});

test('7. Different users cannot access or modify each other\'s notifications or schedules', () => {
  const storePath = createTempStorePath('isolation');
  try {
    const engine = createSchedulerEngine({ storePath });
    const oldDate = new Date(Date.now() - 12 * 86400000).toISOString();

    engine.syncPlantSchedules('userA@gmail.com', [
      { id: 'plant-a', name: 'Alpha Fern', intervals: { water: 5 }, lastCare: { water: oldDate } }
    ]);
    engine.syncPlantSchedules('userB@gmail.com', [
      { id: 'plant-b', name: 'Beta Orchid', intervals: { water: 7 }, lastCare: { water: oldDate } }
    ]);

    const userANotifs = engine.getNotifications('userA@gmail.com').notifications;
    const userBNotifs = engine.getNotifications('userB@gmail.com').notifications;

    assert.equal(userANotifs.length, 1);
    assert.equal(userBNotifs.length, 1);
    assert.equal(userANotifs[0].plant_name, 'Alpha Fern');
    assert.equal(userBNotifs[0].plant_name, 'Beta Orchid');

    // User B tries to modify or delete User A's notification -> must be forbidden (403)
    const patchAttempt = engine.updateNotification('userB@gmail.com', userANotifs[0].id, { is_read: true });
    assert.equal(patchAttempt.status, 403);

    const deleteAttempt = engine.deleteNotification('userB@gmail.com', userANotifs[0].id);
    assert.equal(deleteAttempt.status, 403);

    // User B tries to delete User A's custom reminder -> must be forbidden (403)
    const customRes = engine.createCustomReminder('userA@gmail.com', {
      plantId: 'plant-a',
      plantName: 'Alpha Fern',
      careType: 'custom',
      customLabel: 'Mist spores',
      nextReminderAt: new Date(Date.now() + 86400000).toISOString(),
      frequency: 0
    });
    assert.equal(customRes.status, 201);

    const crossDeleteSched = engine.deleteSchedule('userB@gmail.com', customRes.schedule.id);
    assert.equal(crossDeleteSched.status, 403);
  } finally {
    cleanupFile(storePath);
  }
});

test('8. Backend payload validation rejects malformed preferences and custom reminders', () => {
  assert.equal(validatePreferencesPayload({ timezone: 'Not/A_Zone' }).valid, false);
  assert.equal(validatePreferencesPayload({ preferred_time: '25:99' }).valid, false);
  assert.equal(validatePreferencesPayload({ quiet_hours: { enabled: true, start: 'bad', end: '07:00' } }).valid, false);
  assert.equal(validatePreferencesPayload({ notifications_enabled: 'yes' }).valid, false);

  assert.equal(validateCustomReminderPayload({ plantId: '', customLabel: 'Test', nextReminderAt: new Date().toISOString() }).valid, false);
  assert.equal(validateCustomReminderPayload({ plantId: 'p1', customLabel: '', nextReminderAt: new Date().toISOString() }).valid, false);
  assert.equal(validateCustomReminderPayload({ plantId: 'p1', customLabel: 'Mist', nextReminderAt: 'not-a-date' }).valid, false);
  assert.equal(validateCustomReminderPayload({ plantId: 'p1', customLabel: 'Mist', nextReminderAt: new Date().toISOString(), frequency: -5 }).valid, false);
});

test('9. Real email logins auto-enable email reminders and bind to logged-in email', () => {
  const storePath = createTempStorePath('email-bind');
  try {
    const engine = createSchedulerEngine({ storePath });
    const prefs = engine.bindLoginEmail('gardener@gmail.com', 'gardener@gmail.com', 'UTC');
    assert.equal(prefs.email_enabled, true);
    assert.equal(prefs.email_address, 'gardener@gmail.com');

    // Guest users do not auto-enable email notifications
    const guestPrefs = engine.getPreferences('guest', 'UTC');
    assert.equal(guestPrefs.email_enabled, false);
    assert.equal(guestPrefs.email_address, '');
  } finally {
    cleanupFile(storePath);
  }
});

test('10. Syncing pending plants keeps auto-daily slots future-scheduled and triggers only when scheduler reaches slot time', async () => {
  const storePath = createTempStorePath('email-dispatch');
  const sentEmails = [];
  try {
    const engine = createSchedulerEngine({
      storePath,
      emailTransport: async (mail) => {
        sentEmails.push(mail);
        return { messageId: 'msg-test-1' };
      }
    });

    const overdueDate = new Date(Date.now() - 8 * 86400000).toISOString();
    engine.bindLoginEmail('mohd@gmail.com', 'mohd@gmail.com', 'Asia/Kolkata');
    engine.syncPlantSchedules('mohd@gmail.com', [
      { id: 'monstera-1', name: 'Monstera Deliciosa', intervals: { water: 5 }, lastCare: { water: overdueDate } }
    ]);

    // Syncing plants must NEVER blast immediate emails
    await new Promise((r) => setTimeout(r, 30));
    assert.equal(sentEmails.length, 0);

    // Advance clock past tomorrow night so the generated daily slots become due
    const futureDate = new Date(Date.now() + 2 * 86400000);
    const tickRes = await engine.processEmailReminders({ now: futureDate, targetUserId: 'mohd@gmail.com' });
    assert.ok(tickRes.sentCount >= 1);
    assert.equal(sentEmails[0].to, 'mohd@gmail.com');
    assert.equal(sentEmails[0].subject, '🌱 Plant Care Reminder – Tasks Pending');
    assert.match(sentEmails[0].html, /Monstera Deliciosa/);
  } finally {
    cleanupFile(storePath);
  }
});

test('11. sendPendingSummaryToEmail groups pending tasks and records delivery logs', async () => {
  const storePath = createTempStorePath('email-summary');
  const sentEmails = [];
  try {
    const engine = createSchedulerEngine({
      storePath,
      emailTransport: async (mail) => {
        sentEmails.push(mail);
        return { messageId: 'summary-1' };
      }
    });

    const overdueDate = new Date(Date.now() - 15 * 86400000).toISOString();
    engine.bindLoginEmail('curator@example.com', 'curator@example.com', 'Asia/Kolkata');
    engine.syncPlantSchedules('curator@example.com', [
      { id: 'p-1', name: 'Peace Lily', intervals: { water: 4, fertilize: 10 }, lastCare: { water: overdueDate, fertilize: overdueDate } }
    ]);

    const result = await engine.sendPendingSummaryToEmail('curator@example.com');
    assert.equal(result.sent, true);
    assert.equal(result.pendingCount, 2);
    assert.equal(result.to, 'curator@example.com');
    assert.equal(sentEmails[sentEmails.length - 1].subject, '🌱 Plant Care Reminder – Tasks Pending');
    assert.match(sentEmails[sentEmails.length - 1].html, /Peace Lily/);
    assert.match(sentEmails[sentEmails.length - 1].html, /Open Plant Care Dashboard/);
  } finally {
    cleanupFile(storePath);
  }
});

test('12. Missing email provider logs unconfigured cleanly without crashing scheduler', async () => {
  const storePath = createTempStorePath('email-unconfigured');
  try {
    const engine = createSchedulerEngine({ storePath });
    const overdueDate = new Date(Date.now() - 10 * 86400000).toISOString();
    engine.bindLoginEmail('offline@gmail.com', 'offline@gmail.com', 'UTC');
    engine.syncPlantSchedules('offline@gmail.com', [
      { id: 'fiddle-1', name: 'Fiddle Leaf Fig', intervals: { water: 5 }, lastCare: { water: overdueDate } }
    ]);

    await new Promise((r) => setTimeout(r, 40));
    const summaryRes = await engine.sendPendingSummaryToEmail('offline@gmail.com');
    assert.equal(summaryRes.sent, false);
    assert.equal(summaryRes.configured, false);
    assert.equal(summaryRes.pendingCount, 1);

    const status = engine.getEmailStatus('offline@gmail.com');
    assert.equal(status.configured, false);
    assert.equal(status.provider, null);
    assert.equal(status.logs[0].status, 'unconfigured');
  } finally {
    cleanupFile(storePath);
  }
});

test('13. Time input parser handles 12h, 24h, and semicolon (6;10 -> 06:10) safely', () => {
  const semi = parseTimeInput('6;10');
  assert.equal(semi.valid, true);
  assert.equal(semi.normalized, '06:10');
  assert.equal(semi.display12h, '6:10 AM');

  const pm = parseTimeInput('6:10 PM');
  assert.equal(pm.valid, true);
  assert.equal(pm.normalized, '18:10');

  const morning = parseTimeInput('10:30 AM');
  assert.equal(morning.valid, true);
  assert.equal(morning.normalized, '10:30');

  assert.equal(parseTimeInput('25:99').valid, false);
  assert.equal(parseTimeInput('14:00 PM').valid, false);
});

test('14. Custom reminder for 6:10 AM NEVER sends immediately and fires strictly at scheduled time', async () => {
  const storePath = createTempStorePath('custom-610am');
  const sentEmails = [];
  try {
    const engine = createSchedulerEngine({
      storePath,
      emailTransport: async (mail) => {
        sentEmails.push(mail);
        return { messageId: 'custom-1' };
      }
    });

    // Current local time: 2026-12-15 05:30 AM Asia/Kolkata -> 2026-12-15T00:00:00.000Z
    const nowMorning = new Date('2026-12-15T00:00:00.000Z');
    engine.bindLoginEmail('user@gmail.com', 'user@gmail.com', 'Asia/Kolkata');

    // Create custom reminder for 6:10 AM IST (also works via "6;10")
    const createRes = engine.createCustomEmailReminder(
      'user@gmail.com',
      {
        plantId: 'monstera-1',
        plantName: 'Monstera',
        careType: 'custom',
        customLabel: 'Check morning dew',
        timeInput: '6:10 AM'
      },
      nowMorning
    );
    assert.equal(createRes.status, 201);
    assert.equal(createRes.reminder.status, 'scheduled');
    assert.equal(createRes.reminder.local_date_key, '2026-12-15');
    assert.equal(createRes.reminder.normalized_time, '06:10');

    // Before 6:10 AM (05:59 AM IST = 00:29Z): must NOT send!
    const preTick = await engine.processEmailReminders({
      now: new Date('2026-12-15T00:29:00.000Z'),
      targetUserId: 'user@gmail.com'
    });
    assert.equal(preTick.sentCount, 0);
    assert.equal(sentEmails.length, 0);

    // At 6:10 AM IST (00:40Z): MUST send exactly once!
    const atDueTick = await engine.processEmailReminders({
      now: new Date('2026-12-15T00:40:00.000Z'),
      targetUserId: 'user@gmail.com'
    });
    assert.equal(atDueTick.sentCount, 1);
    assert.equal(sentEmails.length, 1);
    assert.match(sentEmails[0].html, /Monstera/);
    assert.match(sentEmails[0].html, /Check morning dew/);

    // Editing or re-ticking does not duplicate
    const afterTick = await engine.processEmailReminders({
      now: new Date('2026-12-15T00:45:00.000Z'),
      targetUserId: 'user@gmail.com'
    });
    assert.equal(afterTick.sentCount, 0);
    assert.equal(sentEmails.length, 1);
  } finally {
    cleanupFile(storePath);
  }
});

test('15. Passed time today automatically schedules for the next day in Asia/Kolkata', () => {
  const storePath = createTempStorePath('passed-next-day');
  try {
    const engine = createSchedulerEngine({ storePath });
    engine.bindLoginEmail('user@gmail.com', 'user@gmail.com', 'Asia/Kolkata');

    // Now is 2026-12-15 16:00 IST (10:30Z); user enters "6;10" (06:10 AM already passed today!)
    const nowAfternoon = new Date('2026-12-15T10:30:00.000Z');
    const res = engine.createCustomEmailReminder(
      'user@gmail.com',
      {
        plantId: 'aloe-1',
        plantName: 'Aloe Vera',
        careType: 'water',
        customLabel: 'Water Aloe',
        timeInput: '6;10'
      },
      nowAfternoon
    );

    assert.equal(res.status, 201);
    assert.equal(res.reminder.normalized_time, '06:10');
    assert.equal(res.reminder.local_date_key, '2026-12-16');
    assert.equal(res.reminder.rolled_to_next_day, true);
    // 2026-12-16 06:10 IST = 2026-12-16T00:40:00.000Z
    assert.equal(res.reminder.scheduled_at, '2026-12-16T00:40:00.000Z');
  } finally {
    cleanupFile(storePath);
  }
});

test('16. Automatic daily generator picks 3 non-overlapping random times inside waking hours and skips when all tasks are completed', async () => {
  const storePath = createTempStorePath('auto-daily-3');
  const sentEmails = [];
  try {
    const engine = createSchedulerEngine({
      storePath,
      randomFn: () => 0.5,
      emailTransport: async (mail) => {
        sentEmails.push(mail);
        return { messageId: `auto-${sentEmails.length}` };
      }
    });

    engine.bindLoginEmail('auto@gmail.com', 'auto@gmail.com', 'Asia/Kolkata');

    // Early morning: 2026-12-15 05:00 IST (2026-12-14T23:30:00Z)
    const earlyMorning = new Date('2026-12-14T23:30:00.000Z');
    const jobs = engine.ensureDailyRandomEmailJobs('auto@gmail.com', earlyMorning);
    assert.equal(jobs.length, 3);
    assert.deepEqual(
      jobs.map((j) => j.slot_label),
      ['Morning', 'Afternoon', 'Evening']
    );

    // Strictly non-overlapping in ascending order inside waking hours (07:00 - 22:00)
    const times = jobs.map((j) => new Date(j.scheduled_at).getTime());
    assert.ok(times[0] < times[1] && times[1] < times[2]);
    assert.ok(times[1] - times[0] >= 60 * 60 * 1000, 'Morning and Afternoon must not overlap');
    assert.ok(times[2] - times[1] >= 60 * 60 * 1000, 'Afternoon and Evening must not overlap');

    // No pending tasks yet -> ticking past all 3 slots sends 0 emails and cancels slots cleanly
    const nextNight = new Date('2026-12-15T18:00:00.000Z'); // 23:30 IST
    const emptyTick = await engine.processEmailReminders({ now: nextNight, targetUserId: 'auto@gmail.com' });
    assert.equal(emptyTick.sentCount, 0);
    assert.equal(emptyTick.cancelledCount, 3);
    assert.equal(sentEmails.length, 0);
  } finally {
    cleanupFile(storePath);
  }
});

test('17. Completing a task before its custom reminder time skips/cancels the scheduled email', async () => {
  const storePath = createTempStorePath('complete-before-due');
  const sentEmails = [];
  try {
    const engine = createSchedulerEngine({
      storePath,
      emailTransport: async (mail) => {
        sentEmails.push(mail);
        return { messageId: 'should-not-send' };
      }
    });

    const overdueDate = new Date('2026-12-10T03:00:00.000Z').toISOString();
    engine.bindLoginEmail('care@gmail.com', 'care@gmail.com', 'Asia/Kolkata');
    engine.syncPlantSchedules('care@gmail.com', [
      { id: 'lily-1', name: 'Peace Lily', intervals: { water: 3 }, lastCare: { water: overdueDate } }
    ]);

    const nowMorning = new Date('2026-12-15T01:00:00.000Z'); // 06:30 IST
    const remRes = engine.createCustomEmailReminder(
      'care@gmail.com',
      {
        plantId: 'lily-1',
        plantName: 'Peace Lily',
        careType: 'water',
        customLabel: 'Water Peace Lily',
        timeInput: '10:30 AM'
      },
      nowMorning
    );
    assert.equal(remRes.status, 201);

    // User completes watering at 08:00 AM IST (before 10:30 AM)
    engine.completeCareAction('care@gmail.com', {
      plantId: 'lily-1',
      careType: 'water',
      completedAt: '2026-12-15T02:30:00.000Z'
    });

    // Scheduler runs at 10:30 AM IST (05:00Z): custom reminder must stay cancelled/skipped!
    await engine.processEmailReminders({
      now: new Date('2026-12-15T05:00:00.000Z'),
      targetUserId: 'care@gmail.com'
    });
    assert.equal(sentEmails.length, 0);
    const allCustom = engine
      .getEmailReminders('care@gmail.com')
      .reminders.filter((r) => r.kind === 'custom');
    assert.equal(allCustom[0].status, 'cancelled');
  } finally {
    cleanupFile(storePath);
  }
});

test('18. Scheduled reminders survive application restart and fire cleanly afterward', async () => {
  const storePath = createTempStorePath('restart-persist');
  const sentAfterRestart = [];
  try {
    const engineBeforeRestart = createSchedulerEngine({ storePath });
    engineBeforeRestart.bindLoginEmail('restart@gmail.com', 'restart@gmail.com', 'Asia/Kolkata');
    const nowTime = new Date('2026-12-15T00:00:00.000Z'); // 05:30 IST
    const created = engineBeforeRestart.createCustomEmailReminder(
      'restart@gmail.com',
      {
        plantId: 'fern-1',
        plantName: 'Boston Fern',
        careType: 'custom',
        customLabel: 'Mist fern fronds',
        timeInput: '6:10 PM'
      },
      nowTime
    );
    assert.equal(created.status, 201);

    // Simulate process restart with fresh engine instance reading same storePath
    const engineAfterRestart = createSchedulerEngine({
      storePath,
      emailTransport: async (mail) => {
        sentAfterRestart.push(mail);
        return { messageId: 'after-restart-1' };
      }
    });

    const listAfterRestart = engineAfterRestart.getEmailReminders('restart@gmail.com');
    assert.ok(listAfterRestart.upcoming.some((r) => r.id === created.reminder.id && r.status === 'scheduled'));

    // At 6:10 PM IST (12:40Z): fires cleanly once
    const tick = await engineAfterRestart.processEmailReminders({
      now: new Date('2026-12-15T12:40:00.000Z'),
      targetUserId: 'restart@gmail.com'
    });
    assert.equal(tick.sentCount, 1);
    assert.equal(sentAfterRestart.length, 1);
    assert.match(sentAfterRestart[0].html, /Boston Fern/);
  } finally {
    cleanupFile(storePath);
  }
});

test('19. Failed email retries safely without creating duplicate deliveries once successful', async () => {
  const storePath = createTempStorePath('retry-no-dup');
  let callCount = 0;
  const delivered = [];
  try {
    const engine = createSchedulerEngine({
      storePath,
      emailTransport: async (mail) => {
        callCount++;
        if (callCount === 1) {
          return { sent: false, error: 'Temporary SMTP timeout' };
        }
        delivered.push(mail);
        return { messageId: `retry-ok-${callCount}` };
      }
    });

    engine.bindLoginEmail('retry@gmail.com', 'retry@gmail.com', 'Asia/Kolkata');
    engine.createCustomEmailReminder(
      'retry@gmail.com',
      {
        plantId: 'p-retry',
        plantName: 'Snake Plant',
        careType: 'custom',
        customLabel: 'Inspect soil',
        timeInput: '6:10 AM'
      },
      new Date('2026-12-15T00:00:00.000Z')
    );

    // First attempt at 6:10 AM IST (00:40Z) fails cleanly
    const firstTick = await engine.processEmailReminders({
      now: new Date('2026-12-15T00:40:00.000Z'),
      targetUserId: 'retry@gmail.com',
      retryDelayMs: 60000
    });
    assert.equal(firstTick.failedCount, 1);
    assert.equal(delivered.length, 0);

    // Before backoff elapses (+20s): does not hammer or duplicate
    const tooEarlyTick = await engine.processEmailReminders({
      now: new Date('2026-12-15T00:40:20.000Z'),
      targetUserId: 'retry@gmail.com',
      retryDelayMs: 60000
    });
    assert.equal(tooEarlyTick.evaluated, 0);

    // After backoff (+90s): retries and succeeds ONCE
    const retryTick = await engine.processEmailReminders({
      now: new Date('2026-12-15T00:41:30.000Z'),
      targetUserId: 'retry@gmail.com',
      retryDelayMs: 60000
    });
    assert.equal(retryTick.sentCount, 1);
    assert.equal(delivered.length, 1);

    // Subsequent ticks must NEVER duplicate that sent reminder
    const extraTick = await engine.processEmailReminders({
      now: new Date('2026-12-15T00:50:00.000Z'),
      targetUserId: 'retry@gmail.com',
      retryDelayMs: 60000
    });
    assert.equal(extraTick.sentCount, 0);
    assert.equal(delivered.length, 1);
  } finally {
    cleanupFile(storePath);
  }
});
