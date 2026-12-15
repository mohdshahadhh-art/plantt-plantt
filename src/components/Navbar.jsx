import React, { useState, useRef, useEffect } from 'react';
import { 
  Sprout, 
  Bell, 
  Search, 
  Plus, 
  BookOpen, 
  Calendar as CalendarIcon, 
  History, 
  Settings, 
  Volume2, 
  VolumeX, 
  Sun, 
  Moon, 
  LogOut, 
  CheckCheck,
  Leaf,
  X
} from 'lucide-react';
import NotificationDropdown from './NotificationDropdown';
import { playWaterSound, playGentleTap } from '../utils/audioUtils';

export default function Navbar({
  activeTab,
  setActiveTab,
  searchQuery,
  setSearchQuery,
  onOpenAddModal,
  onOpenSettingsModal,
  onOpenEncyclopediaModal,
  onOpenHistoryModal,
  gardenTasks,
  notifications = [],
  plants = [],
  preferences,
  onMarkNotificationRead,
  onMarkAllNotificationsRead,
  onDeleteNotification,
  onClearAllNotifications,
  onCompleteFromNotification,
  onOpenPlantFromNotification,
  onSnoozeTask,
  soundEnabled,
  onToggleSound,
  isDarkMode,
  onToggleTheme,
  currentOperator,
  onLogout,
  cloudSyncStatus = 'synced'
}) {
  const [showNotifications, setShowNotifications] = useState(false);
  const [isMobileSearchOpen, setIsMobileSearchOpen] = useState(false);
  const dropdownRef = useRef(null);

  const dueTasks = gardenTasks.filter(t => t.status === 'overdue' || t.status === 'due-today');
  const overdueCount = dueTasks.filter(t => t.status === 'overdue').length;
  const unreadNotifications = notifications.filter(n => !n.is_read);
  const unreadCount = unreadNotifications.length;
  const hasOverdueUnread = unreadNotifications.some(n => n.status === 'overdue');

  useEffect(() => {
    function handleClickOutside(event) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setShowNotifications(false);
      }
    }
    if (showNotifications) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [showNotifications]);

  const handleTabChange = (tab) => {
    playGentleTap();
    setActiveTab(tab);
  };

  return (
    <>
      <header className="sticky top-2 sm:top-3 z-40 px-2.5 sm:px-6 transition-all font-sans pointer-events-none">
        
        <div className="max-w-7xl mx-auto apple-glass-elevated rounded-2xl sm:rounded-[26px] px-3 sm:px-6 pointer-events-auto">
          <div className="flex items-center justify-between h-14 sm:h-16 gap-2 sm:gap-4">
            
            {/* Brand Logo & Name */}
            <div 
              className="flex items-center gap-2.5 sm:gap-3 shrink-0 cursor-pointer group select-none" 
              onClick={() => handleTabChange('garden')}
            >
              <div className="w-9 h-9 rounded-full apple-btn-primary flex items-center justify-center font-serif text-base font-bold transition-transform group-hover:scale-105 shrink-0">
                葉
              </div>
              <div>
                <span className="font-serif text-lg sm:text-xl tracking-[0.2em] font-semibold text-[#1a3324] dark:text-[#74c69d] flex items-center gap-1.5 leading-none">
                  C H È N E &nbsp; T
                </span>
                <p className="text-[10px] sm:text-[11px] text-[#6d675c] dark:text-[#9ea39a] mt-0.5 tracking-wider font-normal">
                  Botanical Atelier
                </p>
              </div>
            </div>

            {/* Apple Segmented Glass Navigation */}
            <nav className="hidden lg:flex items-center gap-1 p-1 rounded-full apple-glass-subtle text-xs font-medium">
              <button
                onClick={() => handleTabChange('garden')}
                className={`px-3.5 py-1.5 rounded-full transition-all cursor-pointer ${
                  activeTab === 'garden' 
                    ? 'apple-btn-primary font-semibold' 
                    : 'text-[#5b5549] dark:text-[#a8b3aa] hover:text-[#1a3324] dark:hover:text-[#faf8f5] hover:bg-white/40 dark:hover:bg-white/5'
                }`}
              >
                My Plants
              </button>

              <button
                onClick={() => handleTabChange('queue')}
                className={`px-3.5 py-1.5 rounded-full transition-all cursor-pointer flex items-center gap-1.5 ${
                  activeTab === 'queue' 
                    ? 'apple-btn-primary font-semibold' 
                    : 'text-[#5b5549] dark:text-[#a8b3aa] hover:text-[#1a3324] dark:hover:text-[#faf8f5] hover:bg-white/40 dark:hover:bg-white/5'
                }`}
              >
                <span>Care Tasks</span>
                {dueTasks.length > 0 && (
                  <span className={`px-1.5 py-0.2 rounded-full text-[11px] font-bold ${
                    overdueCount > 0
                      ? 'bg-[#c2410c] text-white'
                      : activeTab === 'queue'
                        ? 'bg-white/25 text-white'
                        : 'bg-[#2d5a3f]/15 text-[#1a3324] dark:text-[#8bbfa0]'
                  }`}>
                    {dueTasks.length}
                  </span>
                )}
              </button>

              <button
                onClick={() => handleTabChange('calendar')}
                className={`px-3.5 py-1.5 rounded-full transition-all cursor-pointer ${
                  activeTab === 'calendar' 
                    ? 'apple-btn-primary font-semibold' 
                    : 'text-[#5b5549] dark:text-[#a8b3aa] hover:text-[#1a3324] dark:hover:text-[#faf8f5] hover:bg-white/40 dark:hover:bg-white/5'
                }`}
              >
                Calendar
              </button>

              <button
                onClick={() => handleTabChange('notifications')}
                className={`px-3.5 py-1.5 rounded-full transition-all cursor-pointer flex items-center gap-1.5 ${
                  activeTab === 'notifications' || activeTab === 'notification-settings'
                    ? 'apple-btn-primary font-semibold' 
                    : 'text-[#5b5549] dark:text-[#a8b3aa] hover:text-[#1a3324] dark:hover:text-[#faf8f5] hover:bg-white/40 dark:hover:bg-white/5'
                }`}
              >
                <span>Alerts</span>
                {unreadCount > 0 && (
                  <span className={`px-1.5 py-0.2 rounded-full text-[11px] font-bold ${
                    hasOverdueUnread ? 'bg-[#c2410c] text-white' : 'bg-[#2d5a3f]/15 text-[#1a3324] dark:text-[#8bbfa0]'
                  }`}>
                    {unreadCount}
                  </span>
                )}
              </button>

              <button
                onClick={() => {
                  playGentleTap();
                  onOpenEncyclopediaModal();
                }}
                className="px-3.5 py-1.5 rounded-full text-[#5b5549] dark:text-[#a8b3aa] hover:text-[#1a3324] dark:hover:text-[#faf8f5] hover:bg-white/40 dark:hover:bg-white/5 transition-all cursor-pointer"
              >
                Library
              </button>

              <button
                onClick={() => {
                  playGentleTap();
                  onOpenHistoryModal();
                }}
                className="px-3.5 py-1.5 rounded-full text-[#5b5549] dark:text-[#a8b3aa] hover:text-[#1a3324] dark:hover:text-[#faf8f5] hover:bg-white/40 dark:hover:bg-white/5 transition-all cursor-pointer"
              >
                History
              </button>
            </nav>

            {/* Desktop Search Input */}
            <div className="flex-1 max-w-xs relative hidden md:block">
              <Search className="w-3.5 h-3.5 absolute left-3.5 top-1/2 -translate-y-1/2 text-[#7d776b] dark:text-[#8f9b92] pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search plants, room..."
                className="w-full pl-9 pr-3.5 py-1.5 text-xs rounded-full apple-glass-subtle text-[#1f2421] dark:text-[#e8ede9] placeholder:text-[#868074] focus:outline-none focus:ring-2 focus:ring-[#2d5a3f]/30 transition-all"
              />
            </div>

            {/* Action Controls */}
            <div className="flex items-center gap-1.5 sm:gap-2">
              
              {/* Cloud Sync Status Indicator */}
              <div 
                className="hidden xl:flex items-center gap-1.5 px-2.5 py-1 rounded-full apple-glass-subtle text-[10px] text-[#5b5549] dark:text-[#a8b3aa] select-none"
                title={cloudSyncStatus === 'synced' ? 'Real-time cloud sync active across all devices' : cloudSyncStatus === 'syncing' ? 'Syncing changes...' : 'Offline local mode'}
              >
                <span className={`w-2 h-2 rounded-full ${
                  cloudSyncStatus === 'synced' ? 'bg-[#2d5a3f] dark:bg-[#74c69d]' :
                  cloudSyncStatus === 'syncing' ? 'bg-amber-500 animate-pulse' :
                  'bg-zinc-400'
                }`}></span>
                <span className="font-medium">
                  {cloudSyncStatus === 'synced' ? 'Synced' : cloudSyncStatus === 'syncing' ? 'Syncing...' : 'Local'}
                </span>
              </div>

              {/* User Avatar & Google Badge */}
              {currentOperator && (
                <button
                  onClick={() => {
                    playGentleTap();
                    onOpenSettingsModal();
                  }}
                  className="flex items-center gap-1.5 p-1 sm:px-2.5 sm:py-1 rounded-full apple-glass-subtle hover:scale-[1.02] transition-all cursor-pointer text-xs"
                  title={`Signed in as ${currentOperator.name} (${currentOperator.email})`}
                >
                  <img
                    src={currentOperator.picture || '/default-avatar.jpg'}
                    onError={(e) => { e.currentTarget.src = '/default-avatar.jpg'; }}
                    alt={currentOperator.name}
                    className="w-6 h-6 rounded-full object-cover shrink-0 border border-white/60 dark:border-white/20 shadow-xs"
                  />
                  <span className="hidden xl:inline text-[#1a3324] dark:text-[#faf8f5] font-medium max-w-[90px] truncate">
                    {currentOperator.name?.split(' ')[0]}
                  </span>
                  {currentOperator.authProvider === 'google' && (
                    <span className="hidden xl:inline px-1 py-0.2 bg-blue-500/15 text-blue-700 dark:text-blue-300 text-[9px] font-bold rounded-sm">
                      G
                    </span>
                  )}
                </button>
              )}

              {/* Mobile Search Toggle */}
              <button
                onClick={() => {
                  playGentleTap();
                  setIsMobileSearchOpen(!isMobileSearchOpen);
                }}
                className={`p-2 rounded-full transition-all cursor-pointer md:hidden ${
                  isMobileSearchOpen
                    ? 'apple-btn-primary'
                    : 'apple-glass-subtle text-[#525a4f] dark:text-[#c2ccbf]'
                }`}
                title="Search plants"
              >
                {isMobileSearchOpen ? <X className="w-4 h-4" /> : <Search className="w-4 h-4" />}
              </button>

              {/* Theme Toggle */}
              <button
                onClick={() => {
                  playGentleTap();
                  onToggleTheme();
                }}
                className="p-2 rounded-full apple-glass-subtle text-[#525a4f] dark:text-[#c2ccbf] hover:scale-105 active:scale-95 transition-all cursor-pointer"
                title="Toggle Light / Dark mode"
              >
                {isDarkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
              </button>

              {/* Sound Toggle */}
              <button
                onClick={() => {
                  onToggleSound();
                  playWaterSound();
                }}
                className={`p-2 rounded-full transition-all cursor-pointer hidden sm:block ${
                  soundEnabled 
                    ? 'bg-[#2d5a3f]/15 border border-[#2d5a3f]/30 text-[#2d5a3f] dark:text-[#74c69d]' 
                    : 'apple-glass-subtle text-[#8c867a]'
                }`}
                title={soundEnabled ? 'Mute gentle water sounds' : 'Enable gentle water sounds'}
              >
                {soundEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
              </button>

              {/* Notifications Bell */}
              <div className="relative" ref={dropdownRef}>
                <button
                  onClick={() => {
                    playGentleTap();
                    setShowNotifications(!showNotifications);
                  }}
                  className={`p-2 rounded-full relative transition-all cursor-pointer ${
                    showNotifications 
                      ? 'apple-btn-primary' 
                      : unreadCount > 0 
                        ? 'bg-[#2d5a3f]/15 border border-[#2d5a3f]/30 text-[#2d5a3f] dark:text-[#74c69d]' 
                        : 'apple-glass-subtle text-[#5b5549] dark:text-[#a8b3aa]'
                  }`}
                  title="Plant Care Notifications"
                >
                  <Bell className="w-4 h-4" />
                  
                  {unreadCount > 0 && (
                    <span className={`absolute -top-1 -right-1 px-1.5 py-0.2 text-white text-[10px] font-bold rounded-full shadow-xs ${
                      hasOverdueUnread ? 'bg-[#c2410c]' : 'bg-[#2d5a3f]'
                    }`}>
                      {unreadCount}
                    </span>
                  )}
                </button>

                {showNotifications && (
                  <NotificationDropdown
                    notifications={notifications}
                    plants={plants}
                    preferences={preferences}
                    onClose={() => setShowNotifications(false)}
                    onMarkRead={onMarkNotificationRead}
                    onMarkAllRead={onMarkAllNotificationsRead}
                    onDeleteNotification={onDeleteNotification}
                    onClearAll={onClearAllNotifications}
                    onCompleteFromNotification={onCompleteFromNotification}
                    onSnoozeTask={onSnoozeTask}
                    onOpenPlant={onOpenPlantFromNotification}
                    onOpenFullHistory={() => handleTabChange('notifications')}
                    onOpenNotificationSettings={() => handleTabChange('notification-settings')}
                  />
                )}
              </div>

              {/* Add Plant Button */}
              <button
                onClick={() => {
                  playWaterSound();
                  onOpenAddModal();
                }}
                className="flex items-center gap-1.5 px-3 sm:px-4 py-2 apple-btn-primary text-xs font-semibold rounded-full cursor-pointer"
                title="Add new plant"
              >
                <Plus className="w-4 h-4" />
                <span className="hidden sm:inline">Add Plant</span>
              </button>

              {/* Settings (Desktop) */}
              <button
                onClick={() => {
                  playGentleTap();
                  onOpenSettingsModal();
                }}
                className="p-2 rounded-full apple-glass-subtle text-[#5b5549] dark:text-[#a8b3aa] hover:text-[#1a3324] dark:hover:text-[#faf8f5] hover:scale-105 transition-all cursor-pointer hidden sm:block"
                title="Settings & Preferences"
              >
                <Settings className="w-4 h-4" />
              </button>

              {/* Logout (Desktop) */}
              {onLogout && (
                <button
                  onClick={() => {
                    playGentleTap();
                    onLogout();
                  }}
                  className="p-2 rounded-full apple-glass-subtle text-[#878071] hover:text-[#c2410c] hover:scale-105 transition-all cursor-pointer hidden md:block"
                  title="Sign out"
                >
                  <LogOut className="w-4 h-4" />
                </button>
              )}

            </div>

          </div>

          {/* Mobile Collapsible Search Row */}
          {isMobileSearchOpen && (
            <div className="md:hidden pb-3 pt-2 border-t border-white/40 dark:border-white/10 animate-in slide-in-from-top-2 duration-150">
              <div className="relative">
                <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-[#868074] pointer-events-none" />
                <input
                  type="text"
                  autoFocus
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search plants by name, species, or room..."
                  className="w-full pl-9 pr-8 py-2 text-base rounded-2xl apple-glass-subtle text-[#1f2421] dark:text-[#e8ede9] focus:outline-none focus:ring-2 focus:ring-[#2d5a3f]/30 transition-all"
                />
                {searchQuery && (
                  <button
                    onClick={() => setSearchQuery('')}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#9a9488] p-1"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>
          )}

        </div>
      </header>

      {/* Mobile iOS Liquid Glass Floating Dock */}
      <nav 
        aria-label="Mobile Navigation" 
        className="lg:hidden fixed bottom-3 inset-x-3 z-40 apple-glass-elevated rounded-[28px] bottom-nav-safe flex items-center justify-around py-1.5 px-2 select-none"
      >
        {/* Tab 1: Plants */}
        <button
          onClick={() => handleTabChange('garden')}
          className={`flex flex-col items-center justify-center flex-1 py-1 rounded-2xl transition-all active:scale-95 cursor-pointer min-h-[44px] ${
            activeTab === 'garden' 
              ? 'text-[#2d5a3f] dark:text-[#74c69d] font-semibold' 
              : 'text-[#6c665a] dark:text-[#9ea39a] hover:text-[#1a3324]'
          }`}
        >
          <div className={`px-3 py-1 rounded-full transition-colors ${activeTab === 'garden' ? 'bg-[#2d5a3f]/15 dark:bg-[#74c69d]/20' : ''}`}>
            <Sprout className="w-5 h-5" />
          </div>
          <span className="text-[10px] mt-0.5">Plants</span>
        </button>

        {/* Tab 2: Care Tasks with Badge */}
        <button
          onClick={() => handleTabChange('queue')}
          className={`flex flex-col items-center justify-center flex-1 py-1 rounded-2xl transition-all active:scale-95 cursor-pointer relative min-h-[44px] ${
            activeTab === 'queue' 
              ? 'text-[#2d5a3f] dark:text-[#74c69d] font-semibold' 
              : 'text-[#6c665a] dark:text-[#9ea39a] hover:text-[#1a3324]'
          }`}
        >
          <div className={`px-3 py-1 rounded-full relative transition-colors ${activeTab === 'queue' ? 'bg-[#2d5a3f]/15 dark:bg-[#74c69d]/20' : ''}`}>
            <CheckCheck className="w-5 h-5" />
            {dueTasks.length > 0 && (
              <span className={`absolute -top-0.5 right-0.5 px-1.5 py-0.2 rounded-full text-[9px] font-bold text-white shadow-xs ${
                overdueCount > 0 ? 'bg-[#c2410c]' : 'bg-[#2d5a3f]'
              }`}>
                {dueTasks.length}
              </span>
            )}
          </div>
          <span className="text-[10px] mt-0.5">Tasks</span>
        </button>

        {/* Tab 3: Calendar */}
        <button
          onClick={() => handleTabChange('calendar')}
          className={`flex flex-col items-center justify-center flex-1 py-1 rounded-2xl transition-all active:scale-95 cursor-pointer min-h-[44px] ${
            activeTab === 'calendar' 
              ? 'text-[#2d5a3f] dark:text-[#74c69d] font-semibold' 
              : 'text-[#6c665a] dark:text-[#9ea39a] hover:text-[#1a3324]'
          }`}
        >
          <div className={`px-3 py-1 rounded-full transition-colors ${activeTab === 'calendar' ? 'bg-[#2d5a3f]/15 dark:bg-[#74c69d]/20' : ''}`}>
            <CalendarIcon className="w-5 h-5" />
          </div>
          <span className="text-[10px] mt-0.5">Calendar</span>
        </button>

        {/* Tab 4: Alerts / Notification Center */}
        <button
          onClick={() => handleTabChange('notifications')}
          className={`flex flex-col items-center justify-center flex-1 py-1 rounded-2xl transition-all active:scale-95 cursor-pointer relative min-h-[44px] ${
            activeTab === 'notifications' || activeTab === 'notification-settings'
              ? 'text-[#2d5a3f] dark:text-[#74c69d] font-semibold' 
              : 'text-[#6c665a] dark:text-[#9ea39a] hover:text-[#1a3324]'
          }`}
        >
          <div className={`px-3 py-1 rounded-full relative transition-colors ${activeTab === 'notifications' || activeTab === 'notification-settings' ? 'bg-[#2d5a3f]/15 dark:bg-[#74c69d]/20' : ''}`}>
            <Bell className="w-5 h-5" />
            {unreadCount > 0 && (
              <span className={`absolute -top-0.5 right-0.5 px-1.5 py-0.2 rounded-full text-[9px] font-bold text-white shadow-xs ${
                hasOverdueUnread ? 'bg-[#c2410c]' : 'bg-[#2d5a3f]'
              }`}>
                {unreadCount}
              </span>
            )}
          </div>
          <span className="text-[10px] mt-0.5">Alerts</span>
        </button>

        {/* Tab 5: Settings / More */}
        <button
          onClick={() => {
            playGentleTap();
            onOpenSettingsModal();
          }}
          className="flex flex-col items-center justify-center flex-1 py-1 rounded-2xl transition-all active:scale-95 cursor-pointer text-[#6c665a] dark:text-[#9ea39a] hover:text-[#1a3324] min-h-[44px]"
        >
          <div className="px-3 py-1 rounded-full">
            <Settings className="w-5 h-5" />
          </div>
          <span className="text-[10px] mt-0.5">Settings</span>
        </button>
      </nav>
    </>
  );
}
