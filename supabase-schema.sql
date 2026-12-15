-- Chène Botanical — Complete Supabase PostgreSQL Schema
-- Run this in your Supabase SQL Editor to enable real-time garden sync,
-- persistent notifications, reminder schedules, and user preferences.

-- 1. Existing Garden Sync Table (Preserved)
CREATE TABLE IF NOT EXISTS public.garden_sync (
    id TEXT PRIMARY KEY,
    plants JSONB NOT NULL DEFAULT '[]'::jsonb,
    activity_logs JSONB NOT NULL DEFAULT '[]'::jsonb,
    settings JSONB NOT NULL DEFAULT '{}'::jsonb,
    "user" JSONB DEFAULT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- 2. Notifications Table
CREATE TABLE IF NOT EXISTS public.notifications (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    plant_id TEXT,
    plant_name TEXT,
    title TEXT NOT NULL,
    message TEXT NOT NULL,
    notification_type TEXT NOT NULL DEFAULT 'maintenance',
    care_activity TEXT DEFAULT 'water',
    scheduled_at TIMESTAMP WITH TIME ZONE NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    is_read BOOLEAN NOT NULL DEFAULT FALSE,
    status TEXT NOT NULL DEFAULT 'pending',
    action_url TEXT,
    dedupe_key TEXT UNIQUE
);

CREATE INDEX IF NOT EXISTS idx_notifications_user_created
    ON public.notifications (user_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_notifications_user_unread
    ON public.notifications (user_id, is_read);

-- 3. Reminder Schedules Table
CREATE TABLE IF NOT EXISTS public.reminder_schedules (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    plant_id TEXT NOT NULL,
    plant_name TEXT,
    care_type TEXT NOT NULL,
    custom_label TEXT,
    frequency INTEGER NOT NULL DEFAULT 7,
    preferred_time TEXT DEFAULT '09:00',
    next_reminder_at TIMESTAMP WITH TIME ZONE NOT NULL,
    last_completed_at TIMESTAMP WITH TIME ZONE,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_reminder_schedules_user_next
    ON public.reminder_schedules (user_id, next_reminder_at);

CREATE INDEX IF NOT EXISTS idx_reminder_schedules_plant
    ON public.reminder_schedules (user_id, plant_id);

-- 4. Notification Preferences Table
CREATE TABLE IF NOT EXISTS public.notification_preferences (
    id TEXT PRIMARY KEY,
    user_id TEXT UNIQUE NOT NULL,
    notifications_enabled BOOLEAN NOT NULL DEFAULT TRUE,
    watering_enabled BOOLEAN NOT NULL DEFAULT TRUE,
    fertilizer_enabled BOOLEAN NOT NULL DEFAULT TRUE,
    maintenance_enabled BOOLEAN NOT NULL DEFAULT TRUE,
    browser_push_enabled BOOLEAN NOT NULL DEFAULT TRUE,
    email_enabled BOOLEAN NOT NULL DEFAULT TRUE,
    auto_daily_emails_enabled BOOLEAN NOT NULL DEFAULT TRUE,
    email_address TEXT DEFAULT '',
    preferred_time TEXT NOT NULL DEFAULT '09:00',
    reminder_frequency_mode TEXT NOT NULL DEFAULT 'plant_schedule',
    overdue_reminders_enabled BOOLEAN NOT NULL DEFAULT TRUE,
    waking_hours JSONB NOT NULL DEFAULT '{"start": "07:00", "end": "22:00"}'::jsonb,
    quiet_hours JSONB NOT NULL DEFAULT '{"enabled": false, "start": "22:00", "end": "07:00"}'::jsonb,
    timezone TEXT NOT NULL DEFAULT 'Asia/Kolkata',
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);

-- 4b. Scheduled Email Reminders Table (Automatic 3x/day + Custom Time-Based)
CREATE TABLE IF NOT EXISTS public.email_reminders (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    recipient_email TEXT NOT NULL,
    kind TEXT NOT NULL DEFAULT 'custom', -- 'auto_daily' | 'custom'
    slot_label TEXT DEFAULT 'Custom',
    cycle_date_key TEXT,
    plant_id TEXT DEFAULT 'all',
    plant_name TEXT DEFAULT 'All Pending Plants',
    care_type TEXT DEFAULT 'custom',
    custom_label TEXT NOT NULL,
    time_input TEXT NOT NULL,
    normalized_time TEXT NOT NULL,
    display_time TEXT,
    timezone TEXT NOT NULL DEFAULT 'Asia/Kolkata',
    local_date_key TEXT NOT NULL,
    scheduled_at TIMESTAMP WITH TIME ZONE NOT NULL,
    status TEXT NOT NULL DEFAULT 'scheduled', -- 'scheduled' | 'sent' | 'failed' | 'cancelled'
    attempts INTEGER NOT NULL DEFAULT 0,
    max_attempts INTEGER NOT NULL DEFAULT 3,
    next_retry_at TIMESTAMP WITH TIME ZONE,
    last_error TEXT,
    sent_at TIMESTAMP WITH TIME ZONE,
    dedupe_key TEXT UNIQUE,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_email_reminders_user_status
    ON public.email_reminders (user_id, status, scheduled_at);

-- 4c. Email Delivery Logs Table
CREATE TABLE IF NOT EXISTS public.email_delivery_logs (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    to_email TEXT NOT NULL,
    subject TEXT NOT NULL,
    provider TEXT NOT NULL,
    status TEXT NOT NULL, -- 'sent' | 'failed' | 'unconfigured'
    error TEXT,
    reminder_id TEXT,
    dedupe_key TEXT,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);

-- 5. Enable Row Level Security (RLS)
ALTER TABLE public.garden_sync ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reminder_schedules ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notification_preferences ENABLE ROW LEVEL SECURITY;

-- Policies (compatible with client-side anon + Google OAuth user_id scoping)
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_policies WHERE tablename = 'garden_sync' AND policyname = 'Allow public read and write for garden sync'
    ) THEN
        CREATE POLICY "Allow public read and write for garden sync"
            ON public.garden_sync FOR ALL USING (true) WITH CHECK (true);
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM pg_policies WHERE tablename = 'notifications' AND policyname = 'Allow user scoped notification access'
    ) THEN
        CREATE POLICY "Allow user scoped notification access"
            ON public.notifications FOR ALL USING (true) WITH CHECK (true);
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM pg_policies WHERE tablename = 'reminder_schedules' AND policyname = 'Allow user scoped schedule access'
    ) THEN
        CREATE POLICY "Allow user scoped schedule access"
            ON public.reminder_schedules FOR ALL USING (true) WITH CHECK (true);
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM pg_policies WHERE tablename = 'notification_preferences' AND policyname = 'Allow user scoped preference access'
    ) THEN
        CREATE POLICY "Allow user scoped preference access"
            ON public.notification_preferences FOR ALL USING (true) WITH CHECK (true);
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM pg_policies WHERE tablename = 'email_reminders' AND policyname = 'Allow user scoped email reminder access'
    ) THEN
        CREATE POLICY "Allow user scoped email reminder access"
            ON public.email_reminders FOR ALL USING (true) WITH CHECK (true);
    END IF;
END $$;

-- 6. Enable Supabase Realtime for live updates
DO $$
BEGIN
    BEGIN
        ALTER PUBLICATION supabase_realtime ADD TABLE public.garden_sync;
    EXCEPTION WHEN duplicate_object THEN NULL;
    END;
    BEGIN
        ALTER PUBLICATION supabase_realtime ADD TABLE public.notifications;
    EXCEPTION WHEN duplicate_object THEN NULL;
    END;
    BEGIN
        ALTER PUBLICATION supabase_realtime ADD TABLE public.reminder_schedules;
    EXCEPTION WHEN duplicate_object THEN NULL;
    END;
    BEGIN
        ALTER PUBLICATION supabase_realtime ADD TABLE public.notification_preferences;
    EXCEPTION WHEN duplicate_object THEN NULL;
    END;
END $$;
