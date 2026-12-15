// LocalStorage persistence and JSON Backup / Restore utilities with Multi-User Isolation (v3)

import { INITIAL_ACTIVITY_LOGS, INITIAL_PLANTS } from '../data/initialData';
import { migratePlantImages } from './imageUtils';

const STORAGE_VERSION = 'v3';

export function getUserStorageKey(baseKey, userId) {
  const safeId = userId ? String(userId).toLowerCase().trim().replace(/[^a-z0-9_.-]/g, '_') : 'guest';
  return `${baseKey}_${safeId}_${STORAGE_VERSION}`;
}

export function loadPlants(userId = null) {
  const safeId = userId ? String(userId).toLowerCase().trim().replace(/[^a-z0-9_.-]/g, '_') : 'guest';
  try {
    const userKey = getUserStorageKey('plant_care_plants', safeId);
    const raw = localStorage.getItem(userKey);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) {
        const { plants: repaired, changed } = migratePlantImages(parsed);
        if (changed) {
          savePlants(repaired, safeId);
        }
        return repaired;
      }
    }

    // Initialize fresh, isolated botanical garden for this specific user account
    const freshPlants = INITIAL_PLANTS.map((plant, idx) => ({
      ...plant,
      id: `plant-${safeId}-${idx + 1}`,
      snoozedUntil: {}
    }));
    savePlants(freshPlants, safeId);
    return freshPlants;
  } catch (err) {
    console.error('Failed to load plants from storage:', err);
    return JSON.parse(JSON.stringify(INITIAL_PLANTS));
  }
}

export function savePlants(plants, userId = null) {
  const safeId = userId ? String(userId).toLowerCase().trim().replace(/[^a-z0-9_.-]/g, '_') : 'guest';
  try {
    const userKey = getUserStorageKey('plant_care_plants', safeId);
    localStorage.setItem(userKey, JSON.stringify(plants));
  } catch (err) {
    console.error('Failed to save plants:', err);
  }
}

export function loadActivityLogs(userId = null) {
  const safeId = userId ? String(userId).toLowerCase().trim().replace(/[^a-z0-9_.-]/g, '_') : 'guest';
  try {
    const userKey = getUserStorageKey('plant_care_activity_logs', safeId);
    const raw = localStorage.getItem(userKey);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        return parsed;
      }
    }

    // Default activity logs for new account
    const freshLogs = JSON.parse(JSON.stringify(INITIAL_ACTIVITY_LOGS));
    saveActivityLogs(freshLogs, safeId);
    return freshLogs;
  } catch (err) {
    console.error('Failed to load logs:', err);
    return JSON.parse(JSON.stringify(INITIAL_ACTIVITY_LOGS));
  }
}

export function saveActivityLogs(logs, userId = null) {
  const safeId = userId ? String(userId).toLowerCase().trim().replace(/[^a-z0-9_.-]/g, '_') : 'guest';
  try {
    const userKey = getUserStorageKey('plant_care_activity_logs', safeId);
    localStorage.setItem(userKey, JSON.stringify(logs));
  } catch (err) {
    console.error('Failed to save logs:', err);
  }
}

export function loadSettings(userId = null) {
  const safeId = userId ? String(userId).toLowerCase().trim().replace(/[^a-z0-9_.-]/g, '_') : 'guest';
  const defaults = {
    winterMode: false,
    soundEnabled: true,
    notificationsEnabled: true,
    reminderTime: '09:00',
    theme: 'system'
  };
  try {
    const userKey = getUserStorageKey('plant_care_user_settings', safeId);
    const raw = localStorage.getItem(userKey);
    return raw ? { ...defaults, ...JSON.parse(raw) } : defaults;
  } catch (err) {
    return defaults;
  }
}

export function saveSettings(settings, userId = null) {
  const safeId = userId ? String(userId).toLowerCase().trim().replace(/[^a-z0-9_.-]/g, '_') : 'guest';
  try {
    const userKey = getUserStorageKey('plant_care_user_settings', safeId);
    localStorage.setItem(userKey, JSON.stringify(settings));
  } catch (err) {
    console.error('Failed to save settings:', err);
  }
}

// Export full database as a timestamped JSON file
export function exportUserData(userId = null) {
  const safeId = userId ? String(userId).toLowerCase().trim().replace(/[^a-z0-9_.-]/g, '_') : 'guest';
  const plants = loadPlants(safeId);
  const logs = loadActivityLogs(safeId);
  const settings = loadSettings(safeId);

  const exportPayload = {
    app: 'Plant Care Reminder',
    version: '3.0.0',
    userId: safeId,
    exportDate: new Date().toISOString(),
    plants,
    activityLogs: logs,
    settings
  };

  const dataStr = 'data:text/json;charset=utf-8,' + encodeURIComponent(JSON.stringify(exportPayload, null, 2));
  const downloadAnchor = document.createElement('a');
  downloadAnchor.setAttribute('href', dataStr);
  const safeName = safeId.split('@')[0];
  downloadAnchor.setAttribute('download', `plant_care_backup_${safeName}_${new Date().toISOString().slice(0, 10)}.json`);
  document.body.appendChild(downloadAnchor);
  downloadAnchor.click();
  downloadAnchor.remove();
}

// Import JSON file and restore state
export function importUserData(jsonString, userId = null) {
  const safeId = userId ? String(userId).toLowerCase().trim().replace(/[^a-z0-9_.-]/g, '_') : 'guest';
  try {
    const data = JSON.parse(jsonString);
    if (!data.plants || !Array.isArray(data.plants)) {
      throw new Error('Invalid backup file format: missing plants collection');
    }

    savePlants(data.plants, safeId);
    if (data.activityLogs && Array.isArray(data.activityLogs)) {
      saveActivityLogs(data.activityLogs, safeId);
    }
    if (data.settings) {
      saveSettings(data.settings, safeId);
    }
    return { success: true, count: data.plants.length };
  } catch (err) {
    return { success: false, error: err.message };
  }
}

export function resetToDemoData(userId = null) {
  const safeId = userId ? String(userId).toLowerCase().trim().replace(/[^a-z0-9_.-]/g, '_') : 'guest';
  const freshPlants = INITIAL_PLANTS.map((plant, idx) => ({
    ...plant,
    id: `plant-${safeId}-${idx + 1}`,
    snoozedUntil: {}
  }));
  const freshLogs = JSON.parse(JSON.stringify(INITIAL_ACTIVITY_LOGS));
  savePlants(freshPlants, safeId);
  saveActivityLogs(freshLogs, safeId);
  localStorage.removeItem(`plant_notified_cache_${safeId}`);
  return { plants: freshPlants, logs: freshLogs };
}
