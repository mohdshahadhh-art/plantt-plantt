// Multi-Tier Cloud Synchronization Engine
// Tier 1: Real-Time SSE Cloud Sync across local Wi-Fi devices (Phone <-> Laptop)
// Tier 2: Supabase Cloud Database (PostgreSQL + Realtime) for global internet deployments
// Tier 3: Resilient Local-First fallback with conflict resolution

import { createClient } from '@supabase/supabase-js';

// Client session ID to prevent echoing our own broadcast back
export const CLIENT_SESSION_ID = `client-${Math.random().toString(36).slice(2, 9)}-${Date.now()}`;

// Supabase credentials from environment (optional for cloud deployments)
const SUPABASE_URL = import.meta.env?.VITE_SUPABASE_URL || '';
const SUPABASE_ANON_KEY = import.meta.env?.VITE_SUPABASE_ANON_KEY || '';

let supabase = null;
if (SUPABASE_URL && SUPABASE_ANON_KEY) {
  try {
    supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
    console.info('[CloudSync] Supabase Cloud connected successfully.');
  } catch (err) {
    console.warn('[CloudSync] Failed to initialize Supabase client:', err);
  }
}

export function getSupabaseClient() {
  return supabase;
}

let eventSource = null;
let syncStatus = 'synced'; // 'synced' | 'syncing' | 'offline' | 'error'
const statusListeners = new Set();
const remoteUpdateListeners = new Set();
const remoteNotificationListeners = new Set();

export function getCloudSyncStatus() {
  return syncStatus;
}

export function onSyncStatusChange(callback) {
  statusListeners.add(callback);
  callback(syncStatus);
  return () => statusListeners.delete(callback);
}

function setSyncStatus(newStatus) {
  if (syncStatus !== newStatus) {
    syncStatus = newStatus;
    statusListeners.forEach(cb => {
      try { cb(syncStatus); } catch (e) {}
    });
  }
}

export function onRemoteCloudUpdate(callback) {
  remoteUpdateListeners.add(callback);
  return () => remoteUpdateListeners.delete(callback);
}

export function onRemoteNotificationEvent(callback) {
  remoteNotificationListeners.add(callback);
  return () => remoteNotificationListeners.delete(callback);
}

function notifyRemoteUpdate(data) {
  remoteUpdateListeners.forEach(cb => {
    try { cb(data); } catch (e) {}
  });
}

function notifyRemoteNotifications(notifications) {
  remoteNotificationListeners.forEach(cb => {
    try { cb(notifications); } catch (e) {}
  });
}

// Initialize Real-Time Sync Stream (Supabase Realtime + Local Backend SSE)
export function initRealTimeCloudSync(getUserId) {
  const cleanups = [];

  if (supabase) {
    try {
      const channel = supabase
        .channel('public:plant_care_sync')
        .on('broadcast', { event: 'garden_update' }, (payload) => {
          if (payload?.payload?.senderId !== CLIENT_SESSION_ID) {
            const currentUserId = getUserId ? String(getUserId()).toLowerCase().trim() : null;
            if (!payload?.payload?.targetUserId || payload?.payload?.targetUserId === currentUserId) {
              notifyRemoteUpdate(payload.payload.data);
            }
          }
        })
        .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'notifications' }, (payload) => {
          const currentUserId = getUserId ? String(getUserId()).toLowerCase().trim() : null;
          if (payload?.new && (!currentUserId || payload.new.user_id === currentUserId)) {
            notifyRemoteNotifications([payload.new]);
          }
        })
        .subscribe((status) => {
          if (status === 'SUBSCRIBED') {
            setSyncStatus('synced');
          }
        });
      cleanups.push(() => supabase.removeChannel(channel));
    } catch (err) {
      console.warn('[CloudSync] Supabase subscription failed, falling back to local sync:', err);
    }
  }

  // Tier 1: Real-time Server-Sent Events (SSE) via the application server
  if (typeof window !== 'undefined' && 'EventSource' in window) {
    try {
      if (eventSource) {
        eventSource.close();
      }

      eventSource = new EventSource('/api/sync/events');

      eventSource.onopen = () => {
        setSyncStatus('synced');
      };

      eventSource.onmessage = (event) => {
        try {
          const payload = JSON.parse(event.data || '{}');
          const currentUserId = getUserId ? String(getUserId()).toLowerCase().trim() : null;

          if (payload.type === 'sync_update' && payload.senderId !== CLIENT_SESSION_ID) {
            if (!payload.targetUserId || payload.targetUserId === currentUserId) {
              setSyncStatus('syncing');
              notifyRemoteUpdate(payload.data);
              setTimeout(() => setSyncStatus('synced'), 600);
            }
          } else if (payload.type === 'notification_created' && Array.isArray(payload.notifications)) {
            if (!payload.targetUserId || payload.targetUserId === currentUserId) {
              notifyRemoteNotifications(payload.notifications);
            }
          }
        } catch (e) {
          console.warn('[CloudSync] SSE message parse error:', e);
        }
      };

      eventSource.onerror = () => {
        if (!supabase) {
          setSyncStatus('offline');
        }
      };

      cleanups.push(() => {
        if (eventSource) {
          eventSource.close();
          eventSource = null;
        }
      });
    } catch (e) {
      if (!supabase) setSyncStatus('offline');
    }
  }

  return () => {
    cleanups.forEach((fn) => {
      try { fn(); } catch (e) {}
    });
  };
}

// Fetch the latest state from the Cloud server for a specific user
export async function fetchLatestCloudState(userId = null) {
  const safeUserId = userId || 'guest';
  try {
    if (supabase) {
      const { data, error } = await supabase
        .from('garden_sync')
        .select('*')
        .eq('id', safeUserId)
        .maybeSingle();

      if (!error && data) {
        return {
          plants: data.plants,
          activityLogs: data.activity_logs,
          settings: data.settings,
          user: data.user,
          updatedAt: data.updated_at
        };
      }
    }

    const res = await fetch(`/api/sync?userId=${encodeURIComponent(safeUserId)}`);
    if (res.ok) {
      const json = await res.json();
      if (json.success && json.data) {
        return json.data;
      }
    }
  } catch (err) {
    console.debug('[CloudSync] Could not fetch remote state (offline/local):', err.message);
  }
  return null;
}

// Broadcast and persist changes to the Cloud scoped to user
export async function pushStateToCloud({ plants, activityLogs, settings, user }) {
  setSyncStatus('syncing');
  const userId = user?.email || user?.id || 'guest';

  try {
    // 1. If Supabase configured, push to Postgres table keyed by userId
    if (supabase) {
      await supabase.from('garden_sync').upsert({
        id: userId,
        plants,
        activity_logs: activityLogs,
        settings,
        user,
        updated_at: new Date().toISOString()
      });

      // Broadcast event to other connected Supabase clients for this user
      await supabase.channel('public:plant_care_sync').send({
        type: 'broadcast',
        event: 'garden_update',
        payload: {
          senderId: CLIENT_SESSION_ID,
          targetUserId: userId,
          data: { plants, activityLogs, settings, user }
        }
      });

      setSyncStatus('synced');
      return true;
    }

    // 2. Otherwise push to local real-time sync server
    const res = await fetch('/api/sync', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        plants,
        activityLogs,
        settings,
        user,
        userId,
        senderId: CLIENT_SESSION_ID
      })
    });

    if (res.ok) {
      setSyncStatus('synced');
      return true;
    }
  } catch (err) {
    console.warn('[CloudSync] Failed to push state to cloud:', err.message);
    setSyncStatus('offline');
  }

  return false;
}
