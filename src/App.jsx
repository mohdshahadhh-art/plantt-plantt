import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import confetti from 'canvas-confetti';
import Navbar from './components/Navbar';
import HeroTelemetry from './components/HeroTelemetry';
import StatsOverview from './components/StatsOverview';
import PlantGrid from './components/PlantGrid';
import CareQueue from './components/CareQueue';
import CareCalendar from './components/CareCalendar';
import AddPlantModal from './components/AddPlantModal';
import PlantDetailsModal from './components/PlantDetailsModal';
import PlantEncyclopediaModal from './components/PlantEncyclopediaModal';
import CareHistoryModal from './components/CareHistoryModal';
import SettingsModal from './components/SettingsModal';
import ToastContainer from './components/ToastContainer';
import LoginPage from './components/LoginPage';
import IOSInstallPrompt from './components/IOSInstallPrompt';
import NotificationsCenter from './components/NotificationsCenter';
import NotificationSettingsView from './components/NotificationSettingsView';

import { loadPlants, savePlants, loadActivityLogs, saveActivityLogs, loadSettings, saveSettings } from './utils/storage';
import { collectGardenTasks, addDays, addHours } from './utils/dateUtils';
import { dispatchGeneratedNotifications } from './utils/notificationManager';
import {
  fetchNotificationCenterData,
  syncSchedulesWithBackend,
  markNotificationRead,
  markAllNotificationsRead,
  deleteNotificationById,
  clearAllNotifications,
  saveUserPreferences,
  createCustomReminderForPlant,
  toggleScheduleStatus,
  deleteCustomSchedule,
  recordCareCompletion,
  runSchedulerCheckNow,
  sendPendingTasksEmail,
  createCustomEmailReminder,
  updateCustomEmailReminder,
  cancelEmailReminderById,
  deleteEmailReminderById,
  flushOfflineQueue,
  getCachedNotifications,
  getCachedSchedules,
  getCachedPreferences
} from './utils/notificationService';
import { playWaterSound, playSuccessSound, playSnipSound, setSoundEnabled } from './utils/audioUtils';
import { CARE_ACTIVITY_TYPES } from './data/plantCareEncyclopedia';
import { 
  initRealTimeCloudSync, 
  pushStateToCloud, 
  fetchLatestCloudState, 
  onRemoteCloudUpdate, 
  onRemoteNotificationEvent,
  getCloudSyncStatus,
  onSyncStatusChange 
} from './utils/cloudSync';
import { getCurrentUser, signOutGoogle } from './utils/googleAuth';
import { migratePlantImages } from './utils/imageUtils';

export default function App() {
  const [operator, setOperator] = useState(() => {
    return getCurrentUser() || (() => {
      try {
        const saved = localStorage.getItem('cyber_operator_session');
        return saved ? JSON.parse(saved) : null;
      } catch {
        return null;
      }
    })();
  });

  const [isDarkMode, setIsDarkMode] = useState(() => {
    try {
      const saved = localStorage.getItem('cyber_theme_mode');
      return saved ? saved === 'dark' : false; // Defaults to warm museum parchment
    } catch {
      return false;
    }
  });

  const [cloudSyncStatus, setCloudSyncStatus] = useState(() => getCloudSyncStatus());

  useEffect(() => {
    if (isDarkMode) {
      document.documentElement.classList.add('dark');
      document.body.className = 'apple-canvas-bg text-[#e8ede9] antialiased selection:bg-[#2d5a3f] selection:text-[#faf8f5] transition-colors duration-300';
      localStorage.setItem('cyber_theme_mode', 'dark');
    } else {
      document.documentElement.classList.remove('dark');
      document.body.className = 'apple-canvas-bg text-[#1f2421] antialiased selection:bg-[#2d5a3f] selection:text-[#faf8f5] transition-colors duration-300';
      localStorage.setItem('cyber_theme_mode', 'light');
    }
  }, [isDarkMode]);

  const toggleTheme = () => {
    setIsDarkMode(prev => !prev);
  };

  const currentUserId = useMemo(() => {
    return operator?.email || operator?.id || 'guest';
  }, [operator]);

  // Track the user whose data is actively loaded into React state
  const activeUserRef = useRef(currentUserId);
  const isInitialMountRef = useRef(true);
  const isRemoteUpdatingRef = useRef(false);

  // Core Data scoped to the currently signed-in user account
  const [plants, setPlants] = useState(() => loadPlants(currentUserId));
  const [activityLogs, setActivityLogs] = useState(() => loadActivityLogs(currentUserId));
  const [settings, setSettings] = useState(() => loadSettings(currentUserId));

  // Persistent Notifications, Schedules & Preferences scoped to current user
  const [notifications, setNotifications] = useState(() => getCachedNotifications(currentUserId));
  const [schedules, setSchedules] = useState(() => getCachedSchedules(currentUserId));
  const [notifPreferences, setNotifPreferences] = useState(() => getCachedPreferences(currentUserId, operator?.email));
  const [schedulerMeta, setSchedulerMeta] = useState(null);
  const [emailStatus, setEmailStatus] = useState(null);
  const [emailRemindersData, setEmailRemindersData] = useState(null);

  const handleLoginSuccess = (operatorData) => {
    const newUserId = operatorData?.email || operatorData?.id || 'guest';
    activeUserRef.current = newUserId;
    isRemoteUpdatingRef.current = true;

    // Load target user's isolated data from storage
    const userPlants = loadPlants(newUserId);
    const userLogs = loadActivityLogs(newUserId);
    const userSettings = loadSettings(newUserId);

    setPlants(userPlants);
    setActivityLogs(userLogs);
    setSettings(userSettings);
    setNotifications(getCachedNotifications(newUserId));
    setSchedules(getCachedSchedules(newUserId));
    setNotifPreferences(getCachedPreferences(newUserId, operatorData?.email));
    setEmailStatus(null);
    setEmailRemindersData(null);
    setOperator(operatorData);

    // Fetch cloud state specifically for this user
    fetchLatestCloudState(newUserId).then((remoteData) => {
      if (remoteData?.plants && remoteData.plants.length > 0) {
        const { plants: repairedPlants } = migratePlantImages(remoteData.plants);
        setPlants(repairedPlants);
        if (remoteData.activityLogs) setActivityLogs(remoteData.activityLogs);
        if (remoteData.settings) setSettings(prev => ({ ...prev, ...remoteData.settings }));
      }
      setTimeout(() => {
        isRemoteUpdatingRef.current = false;
      }, 400);
    }).catch(() => {
      isRemoteUpdatingRef.current = false;
    });
  };

  const handleLogout = () => {
    signOutGoogle();
    activeUserRef.current = 'guest';
    isRemoteUpdatingRef.current = true;

    // Reset state to isolated guest data
    const guestPlants = loadPlants('guest');
    const guestLogs = loadActivityLogs('guest');
    const guestSettings = loadSettings('guest');

    setPlants(guestPlants);
    setActivityLogs(guestLogs);
    setSettings(guestSettings);
    setNotifications(getCachedNotifications('guest'));
    setSchedules(getCachedSchedules('guest'));
    setNotifPreferences(getCachedPreferences('guest'));
    setEmailStatus(null);
    setEmailRemindersData(null);
    setOperator(null);

    setTimeout(() => {
      isRemoteUpdatingRef.current = false;
    }, 400);
  };
  
  // Navigation & Search
  const [activeTab, setActiveTab] = useState('garden');
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');

  // Modals state
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [editingPlant, setEditingPlant] = useState(null);
  const [inspectingPlant, setInspectingPlant] = useState(null);
  const [isEncyclopediaOpen, setIsEncyclopediaOpen] = useState(false);
  const [isHistoryOpen, setIsHistoryOpen] = useState(false);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);

  // In-app toasts
  const [toasts, setToasts] = useState([]);

  useEffect(() => {
    setSoundEnabled(settings.soundEnabled);
  }, [settings.soundEnabled]);

  const addToast = useCallback((toast) => {
    setToasts((prev) => [toast, ...prev.slice(0, 4)]);
  }, []);

  const dismissToast = useCallback((id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  // Real-Time Cloud Synchronization Lifecycle
  useEffect(() => {
    const unsubStatus = onSyncStatusChange((status) => {
      setCloudSyncStatus(status);
    });

    const unsubRemote = onRemoteCloudUpdate((remoteData) => {
      if (remoteData) {
        isRemoteUpdatingRef.current = true;
        if (remoteData.plants) {
          const { plants: repairedPlants } = migratePlantImages(remoteData.plants);
          setPlants(repairedPlants);
        }
        if (remoteData.activityLogs) setActivityLogs(remoteData.activityLogs);
        if (remoteData.settings) setSettings(prev => ({ ...prev, ...remoteData.settings }));
        addToast({
          id: `toast-sync-${Date.now()}`,
          type: 'info',
          title: '☁️ Real-Time Cloud Synced',
          message: 'Garden updated live from your connected device.',
          timestamp: new Date().toISOString()
        });
        setTimeout(() => {
          isRemoteUpdatingRef.current = false;
        }, 800);
      }
    });

    const cleanupSync = initRealTimeCloudSync(() => currentUserId);

    const unsubNotifs = onRemoteNotificationEvent((incomingNotifs) => {
      if (!Array.isArray(incomingNotifs) || incomingNotifs.length === 0) return;
      setNotifications((prev) => {
        const merged = [
          ...incomingNotifs,
          ...prev.filter((item) => !incomingNotifs.some((n) => n.id === item.id))
        ];
        return merged;
      });
      dispatchGeneratedNotifications(incomingNotifs, currentUserId, addToast, (pid) => {
        const target = plants.find((p) => p.id === pid);
        if (target) setInspectingPlant(target);
      });
    });

    return () => {
      unsubStatus();
      unsubRemote();
      unsubNotifs();
      cleanupSync?.();
    };
  }, [addToast, currentUserId]);

  const gardenTasks = useMemo(() => {
    return collectGardenTasks(plants, settings.winterMode);
  }, [plants, settings.winterMode]);

  const openPlantById = useCallback((plantId) => {
    const target = plants.find((p) => p.id === plantId);
    if (target) {
      setInspectingPlant(target);
    }
  }, [plants]);

  // Deep-link support from system notifications (?plant=<id> or Service Worker postMessage)
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const plantIdParam = params.get('plant');
    if (plantIdParam) {
      openPlantById(plantIdParam);
    }

    const handleSwMessage = (event) => {
      if (event.data?.type === 'NOTIFICATION_NAVIGATE' && event.data?.actionUrl) {
        try {
          const url = new URL(event.data.actionUrl, window.location.origin);
          const pid = url.searchParams.get('plant');
          if (pid) openPlantById(pid);
        } catch {}
      }
    };

    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.addEventListener('message', handleSwMessage);
    }
    return () => {
      if ('serviceWorker' in navigator) {
        navigator.serviceWorker.removeEventListener('message', handleSwMessage);
      }
    };
  }, [openPlantById]);

  // Sync schedules & hydrate persistent notifications on login, plant edits, or online reconnection
  const refreshNotificationCenter = useCallback(async () => {
    if (!operator) return;
    await syncSchedulesWithBackend(currentUserId, plants, settings.winterMode, operator?.email || '');
    const data = await fetchNotificationCenterData(currentUserId, plants, settings.winterMode, operator?.email || '');
    setNotifications(data.notifications || []);
    setSchedules(data.schedules || []);
    if (data.preferences) setNotifPreferences(data.preferences);
    if (data.schedulerMeta) setSchedulerMeta(data.schedulerMeta);
    if (data.emailStatus) setEmailStatus(data.emailStatus);
    if (data.emailRemindersData) setEmailRemindersData(data.emailRemindersData);
    dispatchGeneratedNotifications(data.notifications || [], currentUserId, addToast, openPlantById);
  }, [operator, currentUserId, plants, settings.winterMode, addToast, openPlantById]);

  useEffect(() => {
    if (!operator) return;
    refreshNotificationCenter();

    const handleOnline = async () => {
      await flushOfflineQueue(currentUserId);
      await refreshNotificationCenter();
    };
    window.addEventListener('online', handleOnline);

    // Periodic foreground sync every 60s to catch any offline/background reminders
    const interval = setInterval(() => {
      refreshNotificationCenter();
    }, 60000);

    return () => {
      window.removeEventListener('online', handleOnline);
      clearInterval(interval);
    };
  }, [operator, currentUserId, refreshNotificationCenter]);

  // Persist locally for current user ONLY when plants belong to activeUserRef
  useEffect(() => {
    if (isRemoteUpdatingRef.current) return;
    if (activeUserRef.current !== currentUserId) return;
    savePlants(plants, currentUserId);
  }, [plants]);

  useEffect(() => {
    if (isRemoteUpdatingRef.current) return;
    if (activeUserRef.current !== currentUserId) return;
    saveActivityLogs(activityLogs, currentUserId);
  }, [activityLogs]);

  useEffect(() => {
    if (isRemoteUpdatingRef.current) return;
    if (activeUserRef.current !== currentUserId) return;
    saveSettings(settings, currentUserId);
  }, [settings]);

  // Debounced push to cloud for current user account
  useEffect(() => {
    if (isInitialMountRef.current) {
      isInitialMountRef.current = false;
      return;
    }
    if (isRemoteUpdatingRef.current) return;
    if (activeUserRef.current !== currentUserId) return;

    const timer = setTimeout(() => {
      pushStateToCloud({ plants, activityLogs, settings, user: operator });
    }, 600);

    return () => clearTimeout(timer);
  }, [plants, activityLogs, settings]);

  const triggerConfetti = () => {
    try {
      confetti({
        particleCount: 40,
        spread: 60,
        origin: { y: 0.8 },
        colors: ['#2d5a3f', '#447b59', '#659d79', '#8bbfa0', '#e9c46a']
      });
    } catch (e) {}
  };

  const handleCompleteTask = (plantId, activity) => {
    const plant = plants.find((p) => p.id === plantId);
    if (!plant) return;

    if (activity === 'water') {
      playWaterSound();
    } else if (activity === 'prune') {
      playSnipSound();
    } else {
      playSuccessSound();
    }

    triggerConfetti();

    const timestamp = new Date().toISOString();
    const actInfo = CARE_ACTIVITY_TYPES[activity] || { name: activity };

    const updatedPlants = plants.map((p) => {
      if (p.id !== plantId) return p;

      const newLastCare = {
        ...(p.lastCare || {}),
        [activity]: timestamp
      };

      const newSnooze = { ...(p.snoozedUntil || {}) };
      delete newSnooze[activity];

      return {
        ...p,
        lastCare: newLastCare,
        snoozedUntil: newSnooze
      };
    });

    setPlants(updatedPlants);

    const newLog = {
      id: `log-${Date.now()}`,
      plantId: plant.id,
      plantName: plant.name,
      activity,
      timestamp,
      notes: `Care action: ${actInfo.name} completed.`
    };

    setActivityLogs((prev) => [newLog, ...prev]);

    addToast({
      id: `toast-done-${Date.now()}`,
      type: 'info',
      title: `🌱 ${plant.name} ${activity.charAt(0).toUpperCase() + activity.slice(1)} Completed`,
      message: `Next reminder scheduled based on your care frequency. Great job!`,
      timestamp
    });

    if (inspectingPlant && inspectingPlant.id === plantId) {
      const updatedInspecting = updatedPlants.find((p) => p.id === plantId);
      setInspectingPlant(updatedInspecting);
    }

    // Update persistent notification status & recalculate next schedule timestamp
    recordCareCompletion(currentUserId, plantId, activity, settings.winterMode).then((res) => {
      if (res?.notifications) setNotifications(res.notifications);
      if (res?.schedules) setSchedules(res.schedules);
    });
  };

  const handleSnoozeTask = (plantId, activity, amount, unit) => {
    const plant = plants.find((p) => p.id === plantId);
    if (!plant) return;

    const baseDate = new Date();
    const newSnoozeDate = unit === 'hours' ? addHours(baseDate, amount) : addDays(baseDate, amount);

    const updatedPlants = plants.map((p) => {
      if (p.id !== plantId) return p;
      return {
        ...p,
        snoozedUntil: {
          ...(p.snoozedUntil || {}),
          [activity]: newSnoozeDate.toISOString()
        }
      };
    });

    setPlants(updatedPlants);

    addToast({
      id: `toast-snooze-${Date.now()}`,
      type: 'info',
      title: `Reminder Snoozed`,
      message: `${plant.name}'s ${activity} reminder snoozed until ${newSnoozeDate.toLocaleDateString()}.`,
      timestamp: new Date().toISOString()
    });
  };

  const handleBatchWaterDue = () => {
    const waterDue = gardenTasks.filter(
      (t) => t.activity === 'water' && (t.status === 'overdue' || t.status === 'due-today')
    );

    if (waterDue.length === 0) return;

    playWaterSound();
    triggerConfetti();

    const timestamp = new Date().toISOString();
    const newLogs = [];

    const updatedPlants = plants.map((plant) => {
      const needsWater = waterDue.some((t) => t.plantId === plant.id);
      if (!needsWater) return plant;

      newLogs.push({
        id: `log-batch-${plant.id}-${Date.now()}`,
        plantId: plant.id,
        plantName: plant.name,
        activity: 'water',
        timestamp,
        notes: 'Watered during batch care queue.'
      });

      return {
        ...plant,
        lastCare: {
          ...(plant.lastCare || {}),
          water: timestamp
        },
        snoozedUntil: {
          ...(plant.snoozedUntil || {}),
          water: null
        }
      };
    });

    setPlants(updatedPlants);
    setActivityLogs((prev) => [...newLogs, ...prev]);

    Promise.all(
      waterDue.map((t) => recordCareCompletion(currentUserId, t.plantId, 'water', settings.winterMode))
    ).then((results) => {
      const last = results[results.length - 1];
      if (last?.notifications) setNotifications(last.notifications);
      if (last?.schedules) setSchedules(last.schedules);
    });

    addToast({
      id: `toast-batch-water-${Date.now()}`,
      type: 'info',
      title: `💧 Hydrated ${waterDue.length} Plants`,
      message: `All thirsty plants have been marked as watered and scheduled for their next cycle.`,
      timestamp
    });
  };

  const handleBatchCompleteAllDue = () => {
    const dueTasks = gardenTasks.filter((t) => t.status === 'overdue' || t.status === 'due-today');
    if (dueTasks.length === 0) return;

    playSuccessSound();
    triggerConfetti();

    const timestamp = new Date().toISOString();
    const newLogs = [];

    let updatedPlants = [...plants];
    dueTasks.forEach((task) => {
      newLogs.push({
        id: `log-batch-all-${task.plantId}-${task.activity}-${Date.now()}`,
        plantId: task.plantId,
        plantName: task.plantName,
        activity: task.activity,
        timestamp,
        notes: 'Completed in care checklist.'
      });

      updatedPlants = updatedPlants.map((p) => {
        if (p.id !== task.plantId) return p;
        return {
          ...p,
          lastCare: {
            ...(p.lastCare || {}),
            [task.activity]: timestamp
          },
          snoozedUntil: {
            ...(p.snoozedUntil || {}),
            [task.activity]: null
          }
        };
      });
    });

    setPlants(updatedPlants);
    setActivityLogs((prev) => [...newLogs, ...prev]);

    Promise.all(
      dueTasks.map((t) => recordCareCompletion(currentUserId, t.plantId, t.activity, settings.winterMode))
    ).then((results) => {
      const last = results[results.length - 1];
      if (last?.notifications) setNotifications(last.notifications);
      if (last?.schedules) setSchedules(last.schedules);
    });

    addToast({
      id: `toast-batch-all-${Date.now()}`,
      type: 'info',
      title: `🌟 Completed ${dueTasks.length} Care Tasks`,
      message: `All due and overdue reminders have been completed.`,
      timestamp
    });
  };

  const handleSavePlant = (plantData) => {
    if (editingPlant) {
      setPlants((prev) => prev.map((p) => (p.id === plantData.id ? plantData : p)));
      setEditingPlant(null);
    } else {
      setPlants((prev) => [plantData, ...prev]);
    }
  };

  const handleDeletePlant = (plantId) => {
    setPlants((prev) => prev.filter((p) => p.id !== plantId));
    if (inspectingPlant && inspectingPlant.id === plantId) {
      setInspectingPlant(null);
    }
  };

  const handleAddFromEncyclopedia = (species) => {
    const newPlantTemplate = {
      name: species.commonName.split(' ')[0],
      species: species.commonName,
      room: 'Living Room',
      potSize: '8 inch Ceramic',
      light: species.light,
      health: 'Thriving',
      petSafe: species.petSafe,
      imageUrl: species.imageUrl,
      notes: species.description,
      intervals: {
        water: species.waterIntervalDays || 7,
        fertilize: species.fertilizeIntervalDays || 28,
        prune: species.pruneIntervalDays || 45,
        mist: species.mistIntervalDays || 0,
        rotate: species.rotateIntervalDays || 14,
        repot: species.repotIntervalDays || 365
      }
    };
    setEditingPlant(newPlantTemplate);
    setIsAddModalOpen(true);
  };

  // If user is NOT logged in, show the clean, elegant sign-in page
  if (!operator) {
    return (
      <LoginPage
        onLoginSuccess={handleLoginSuccess}
        isDarkMode={isDarkMode}
        onToggleTheme={toggleTheme}
      />
    );
  }

  const urgentCount = gardenTasks.filter(t => t.status === 'overdue' || t.status === 'due-today').length;

  return (
    <div className={`min-h-screen apple-canvas-bg ${
      isDarkMode ? 'text-[#e8ede9]' : 'text-[#1f2421]'
    } flex flex-col font-sans selection:bg-[#2d5a3f] selection:text-[#faf8f5] transition-colors duration-300 relative`}>
      
      {/* Navigation Header */}
      <Navbar
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        searchQuery={searchQuery}
        setSearchQuery={setSearchQuery}
        onOpenAddModal={() => {
          setEditingPlant(null);
          setIsAddModalOpen(true);
        }}
        onOpenSettingsModal={() => setIsSettingsOpen(true)}
        onOpenEncyclopediaModal={() => setIsEncyclopediaOpen(true)}
        onOpenHistoryModal={() => setIsHistoryOpen(true)}
        gardenTasks={gardenTasks}
        notifications={notifications}
        plants={plants}
        preferences={notifPreferences}
        onMarkNotificationRead={async (notifId, isRead) => {
          const updated = await markNotificationRead(currentUserId, notifId, isRead);
          setNotifications(updated);
        }}
        onMarkAllNotificationsRead={async () => {
          const updated = await markAllNotificationsRead(currentUserId);
          setNotifications(updated);
        }}
        onDeleteNotification={async (notifId) => {
          const updated = await deleteNotificationById(currentUserId, notifId);
          setNotifications(updated);
        }}
        onClearAllNotifications={async () => {
          await clearAllNotifications(currentUserId);
          setNotifications([]);
        }}
        onCompleteFromNotification={(notif) => {
          if (notif.plant_id && notif.care_activity) {
            handleCompleteTask(notif.plant_id, notif.care_activity);
          }
        }}
        onOpenPlantFromNotification={openPlantById}
        onSnoozeTask={handleSnoozeTask}
        soundEnabled={settings.soundEnabled}
        onToggleSound={() => {
          const next = !settings.soundEnabled;
          const newSettings = { ...settings, soundEnabled: next };
          setSettings(newSettings);
          saveSettings(newSettings, currentUserId);
        }}
        isDarkMode={isDarkMode}
        onToggleTheme={toggleTheme}
        currentOperator={operator}
        onLogout={handleLogout}
        cloudSyncStatus={cloudSyncStatus}
      />

      {/* Main Content */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-3 sm:px-8 pt-4 sm:pt-8 pb-28 lg:pb-8">
        
        {/* Hero Section: Blossom & Stratified Soil Display */}
        {activeTab === 'garden' && (
          <HeroTelemetry
            onExploreWork={() => setActiveTab('garden')}
            onViewQueue={() => setActiveTab('queue')}
            urgentCount={urgentCount}
            isDarkMode={isDarkMode}
          />
        )}

        {/* Stats Overview */}
        <StatsOverview
          plants={plants}
          gardenTasks={gardenTasks}
          isWinterMode={settings.winterMode}
          onFilterByStatus={(status) => {
            if (status === 'overdue' || status === 'today') {
              setActiveTab('queue');
            }
          }}
          onBatchWaterDue={handleBatchWaterDue}
          isDarkMode={isDarkMode}
        />

        {/* Tab 1: Plants Grid */}
        {activeTab === 'garden' && (
          <section className="space-y-4">
            <div className="flex items-center justify-between pb-2 border-b border-[#e8e4dc] dark:border-[#232a25]">
              <div>
                <h3 className="text-xl font-serif font-bold text-[#1a3324] dark:text-[#faf8f5]">
                  My Plant Collection
                </h3>
                <p className="text-xs text-[#706a5e] dark:text-[#9ea39a]">
                  Browse and tend to your indoor plants
                </p>
              </div>

              <span className="text-xs text-[#2d5a3f] dark:text-[#74c69d] font-medium">
                {plants.length} Plants in Garden
              </span>
            </div>

            <PlantGrid
              plants={plants}
              searchQuery={searchQuery}
              isWinterMode={settings.winterMode}
              statusFilter={statusFilter}
              setStatusFilter={setStatusFilter}
              onCompleteTask={handleCompleteTask}
              onSnoozeTask={handleSnoozeTask}
              onOpenDetails={(plant) => setInspectingPlant(plant)}
              onEditPlant={(plant) => {
                setEditingPlant(plant);
                setIsAddModalOpen(true);
              }}
              onDeletePlant={handleDeletePlant}
              onOpenAddModal={() => {
                setEditingPlant(null);
                setIsAddModalOpen(true);
              }}
              isDarkMode={isDarkMode}
            />
          </section>
        )}

        {/* Tab 2: Care Checklist Queue */}
        {activeTab === 'queue' && (
          <CareQueue
            tasks={gardenTasks}
            onCompleteTask={handleCompleteTask}
            onSnoozeTask={handleSnoozeTask}
            onSelectPlant={(plantId) => {
              const p = plants.find((item) => item.id === plantId);
              if (p) setInspectingPlant(p);
            }}
            onBatchWaterDue={handleBatchWaterDue}
            onBatchCompleteAllDue={handleBatchCompleteAllDue}
            isDarkMode={isDarkMode}
          />
        )}

        {/* Tab 3: Timeline Calendar */}
        {activeTab === 'calendar' && (
          <CareCalendar
            plants={plants}
            isWinterMode={settings.winterMode}
            onCompleteTask={handleCompleteTask}
            isDarkMode={isDarkMode}
          />
        )}

        {/* Tab 4: Notification Center & Schedule History */}
        {activeTab === 'notifications' && (
          <NotificationsCenter
            notifications={notifications}
            schedules={schedules}
            plants={plants}
            preferences={notifPreferences}
            schedulerMeta={schedulerMeta}
            emailStatus={emailStatus}
            emailRemindersData={emailRemindersData}
            userEmail={operator?.email || notifPreferences?.email_address || ''}
            onMarkRead={async (notifId, isRead) => {
              const updated = await markNotificationRead(currentUserId, notifId, isRead);
              setNotifications(updated);
            }}
            onMarkAllRead={async () => {
              const updated = await markAllNotificationsRead(currentUserId);
              setNotifications(updated);
            }}
            onDeleteNotification={async (notifId) => {
              const updated = await deleteNotificationById(currentUserId, notifId);
              setNotifications(updated);
            }}
            onClearAll={async () => {
              await clearAllNotifications(currentUserId);
              setNotifications([]);
            }}
            onCompleteFromNotification={(notif) => {
              if (notif.plant_id && notif.care_activity) {
                handleCompleteTask(notif.plant_id, notif.care_activity);
              }
            }}
            onSnoozeTask={handleSnoozeTask}
            onOpenPlant={openPlantById}
            onOpenNotificationSettings={() => setActiveTab('notification-settings')}
            onToggleSchedule={async (schedId, isActive) => {
              const updated = await toggleScheduleStatus(currentUserId, schedId, isActive);
              setSchedules(updated);
            }}
            onDeleteSchedule={async (schedId) => {
              const updated = await deleteCustomSchedule(currentUserId, schedId);
              setSchedules(updated);
            }}
            onCreateCustomReminder={async (payload) => {
              await createCustomReminderForPlant(currentUserId, payload);
              await refreshNotificationCenter();
            }}
            onCreateCustomEmailReminder={async (payload) => {
              const res = await createCustomEmailReminder(currentUserId, {
                ...payload,
                recipientEmail: operator?.email || notifPreferences?.email_address || '',
                timezone: notifPreferences?.timezone || 'Asia/Kolkata'
              });
              await refreshNotificationCenter();
              return res;
            }}
            onEditCustomEmailReminder={async (reminderId, payload) => {
              const res = await updateCustomEmailReminder(currentUserId, reminderId, payload);
              await refreshNotificationCenter();
              return res;
            }}
            onCancelEmailReminder={async (reminderId) => {
              const res = await cancelEmailReminderById(currentUserId, reminderId);
              await refreshNotificationCenter();
              return res;
            }}
            onDeleteEmailReminder={async (reminderId) => {
              const res = await deleteEmailReminderById(currentUserId, reminderId);
              await refreshNotificationCenter();
              return res;
            }}
            onToggleAutoDailyEmails={async (enabled) => {
              const saved = await saveUserPreferences(currentUserId, {
                ...notifPreferences,
                auto_daily_emails_enabled: Boolean(enabled)
              });
              setNotifPreferences(saved);
              await refreshNotificationCenter();
              return saved;
            }}
            onRunSchedulerNow={async (bypassQuiet = false) => {
              await runSchedulerCheckNow(currentUserId, bypassQuiet);
              await refreshNotificationCenter();
            }}
            onSendPendingEmail={async () => {
              const res = await sendPendingTasksEmail(currentUserId, operator?.email || notifPreferences?.email_address);
              await refreshNotificationCenter();
              return res;
            }}
          />
        )}

        {/* Tab 5: Dedicated Notification Settings Page */}
        {activeTab === 'notification-settings' && (
          <NotificationSettingsView
            preferences={notifPreferences}
            userId={currentUserId}
            userEmail={operator?.email || ''}
            emailStatus={emailStatus}
            onSavePreferences={async (prefsPayload) => {
              const saved = await saveUserPreferences(currentUserId, prefsPayload);
              setNotifPreferences(saved);
              await syncSchedulesWithBackend(currentUserId, plants, settings.winterMode, operator?.email || '');
              await refreshNotificationCenter();
              return saved;
            }}
            onRunSchedulerNow={async (bypassQuiet = false) => {
              await runSchedulerCheckNow(currentUserId, bypassQuiet);
              await refreshNotificationCenter();
            }}
            onSendPendingEmail={async (emailOverride) => {
              const res = await sendPendingTasksEmail(currentUserId, emailOverride || operator?.email || notifPreferences?.email_address);
              await refreshNotificationCenter();
              return res;
            }}
            onBackToNotifications={() => setActiveTab('notifications')}
          />
        )}

      </main>

      {/* Footer */}
      <footer className="mt-6 pb-24 lg:pb-8 px-3 sm:px-8 text-xs font-sans">
        <div className="max-w-7xl mx-auto apple-glass-subtle rounded-2xl px-5 py-4 flex flex-col sm:flex-row items-center justify-between gap-3 text-center sm:text-left">
          
          <div className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-[#2d5a3f] dark:bg-[#74c69d] shadow-xs"></span>
            <span className="font-serif font-bold text-sm text-[#1a3324] dark:text-[#faf8f5]">C H È N E &nbsp; T</span>
            <span className="text-[#a49f94]">|</span>
            <span className="text-[#635d51] dark:text-[#9ea39a]">Plant Care Atelier & Living Collection</span>
          </div>

          <div className="text-[#6e685c] dark:text-[#9ea39a]">
            Signed in as <strong className="text-[#1a3324] dark:text-[#faf8f5]">{operator.name}</strong>
          </div>

        </div>
      </footer>

      {/* iOS Home Screen Install Guidance */}
      <IOSInstallPrompt isDarkMode={isDarkMode} />

      {/* Interactive Toast Notifications */}
      <ToastContainer
        toasts={toasts}
        onDismiss={dismissToast}
        onAction={handleCompleteTask}
      />

      {/* Modals */}
      <AddPlantModal
        isOpen={isAddModalOpen}
        onClose={() => {
          setIsAddModalOpen(false);
          setEditingPlant(null);
        }}
        onSavePlant={handleSavePlant}
        initialData={editingPlant}
      />

      <PlantDetailsModal
        plant={inspectingPlant}
        isOpen={!!inspectingPlant}
        onClose={() => setInspectingPlant(null)}
        activityLogs={activityLogs}
        plantSchedules={schedules.filter((s) => inspectingPlant && s.plant_id === inspectingPlant.id)}
        preferences={notifPreferences}
        isWinterMode={settings.winterMode}
        onCompleteTask={handleCompleteTask}
        onCreateCustomReminder={async (payload) => {
          await createCustomReminderForPlant(currentUserId, payload);
          await refreshNotificationCenter();
        }}
        onEditPlant={(plant) => {
          setEditingPlant(plant);
          setIsAddModalOpen(true);
        }}
        onDeletePlant={handleDeletePlant}
      />

      <PlantEncyclopediaModal
        isOpen={isEncyclopediaOpen}
        onClose={() => setIsEncyclopediaOpen(false)}
        onAddFromEncyclopedia={handleAddFromEncyclopedia}
      />

      <CareHistoryModal
        isOpen={isHistoryOpen}
        onClose={() => setIsHistoryOpen(false)}
        activityLogs={activityLogs}
        plants={plants}
        onClearLogs={() => setActivityLogs([])}
      />

      <SettingsModal
        isOpen={isSettingsOpen}
        onClose={() => setIsSettingsOpen(false)}
        settings={settings}
        currentOperator={operator}
        onUserUpdate={(u) => setOperator(u)}
        onLogout={handleLogout}
        cloudSyncStatus={cloudSyncStatus}
        onTriggerSync={async () => {
          await pushStateToCloud({ plants, activityLogs, settings, user: operator });
          const remote = await fetchLatestCloudState(currentUserId);
          if (remote?.plants) {
            const { plants: repairedPlants } = migratePlantImages(remote.plants);
            setPlants(repairedPlants);
          }
        }}
        onUpdateSettings={(newSettings) => {
          setSettings(newSettings);
          saveSettings(newSettings, currentUserId);
        }}
        onRestoreData={() => {
          setPlants(loadPlants(currentUserId));
          setActivityLogs(loadActivityLogs(currentUserId));
          setSettings(loadSettings(currentUserId));
        }}
        onOpenNotificationSettings={() => setActiveTab('notification-settings')}
      />

    </div>
  );
}
