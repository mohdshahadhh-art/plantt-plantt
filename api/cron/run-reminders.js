import { createSchedulerEngine } from '../../server/schedulerEngine.js';

/**
 * Vercel Serverless Cron Function (/api/cron/run-reminders)
 * Evaluates due plant care schedules in Supabase even when no user browser is open.
 */
export default async function handler(req, res) {
  if (req.method !== 'GET' && req.method !== 'POST') {
    return res.status(405).json({ success: false, error: 'Method not allowed' });
  }

  const supabaseUrl = process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL || '';
  const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.VITE_SUPABASE_ANON_KEY || '';

  try {
    const engine = createSchedulerEngine({
      supabaseUrl,
      supabaseAnonKey: supabaseKey,
      resendApiKey: process.env.RESEND_API_KEY || '',
      webhookUrl: process.env.NOTIFICATION_WEBHOOK_URL || ''
    });

    // If Supabase is configured, hydrate schedules & preferences from Postgres before evaluating
    if (supabaseUrl && supabaseKey) {
      const headers = {
        apikey: supabaseKey,
        Authorization: `Bearer ${supabaseKey}`
      };
      const [schedRes, prefRes, notifRes] = await Promise.all([
        fetch(`${supabaseUrl.replace(/\/$/, '')}/rest/v1/reminder_schedules?is_active=eq.true`, { headers }),
        fetch(`${supabaseUrl.replace(/\/$/, '')}/rest/v1/notification_preferences`, { headers }),
        fetch(`${supabaseUrl.replace(/\/$/, '')}/rest/v1/notifications?order=created_at.desc&limit=500`, { headers })
      ]);

      const state = engine._getState();
      if (schedRes.ok) {
        const rows = await schedRes.json();
        if (Array.isArray(rows)) state.reminderSchedules = rows;
      }
      if (prefRes.ok) {
        const rows = await prefRes.json();
        if (Array.isArray(rows)) {
          for (const row of rows) {
            state.preferencesByUser[row.user_id] = row;
          }
        }
      }
      if (notifRes.ok) {
        const rows = await notifRes.json();
        if (Array.isArray(rows)) state.notifications = rows;
      }
    }

    const result = engine.runDueScheduler();
    return res.status(200).json({
      success: true,
      createdCount: result.created.length,
      skippedCount: result.skipped.length,
      meta: result.meta
    });
  } catch (err) {
    return res.status(500).json({ success: false, error: err.message });
  }
}
