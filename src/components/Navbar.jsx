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
  onCompleteTask,
  onSnoozeTask,
  onCompleteAllDue,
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
  const todayCount = dueTasks.filter(t => t.status === 'due-today').length;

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
      <header className={`sticky top-0 z-40 border-b ${
        isDarkMode 
          ? 'border-[#232a25] bg-[#141816]/95 text-[#e8e5dc]' 
          : 'border-[#e8e4dc] bg-[#faf8f5]/95 text-[#242622]'
      } backdrop-blur-md transition-colors font-sans`}>
        
        <div className="max-w-7xl mx-auto px-3 sm:px-8">
          <div className="flex items-center justify-between h-16 sm:h-18 gap-2 sm:gap-4">
            
            {/* Brand Logo & Name */}
            <div 
              className="flex items-center gap-2.5 sm:gap-3 shrink-0 cursor-pointer group select-none" 
              onClick={() => handleTabChange('garden')}
            >
              <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-full bg-[#2d5a3f] text-[#faf8f5] flex items-center justify-center font-serif text-base sm:text-lg font-bold shadow-xs transition-transform group-hover:scale-105 shrink-0">
                葉
              </div>
              <div>
                <span className="font-serif text-xl sm:text-2xl tracking-[0.2em] font-semibold text-[#1a3324] dark:text-[#74c69d] flex items-center gap-1.5 leading-none">
                  C H È N E &nbsp; T
                </span>
                <p className="text-[10px] sm:text-[11px] text-[#787265] dark:text-[#9ea39a] mt-0.5 tracking-wider font-normal">
                  Botanical Atelier
                </p>
              </div>
            </div>

            {/* Desktop Navigation Links */}
            <nav className="hidden lg:flex items-center gap-1.5 text-sm font-medium">
              <button
                onClick={() => handleTabChange('garden')}
                className={`px-3.5 py-1.5 rounded-full transition-colors cursor-pointer ${
                  activeTab === 'garden' 
                    ? 'bg-[#2d5a3f] text-[#faf8f5]' 
                    : 'text-[#635d51] dark:text-[#9ea39a] hover:text-[#1a3324] dark:hover:text-[#faf8f5]'
                }`}
              >
                My Plants
              </button>

              <button
                onClick={() => handleTabChange('queue')}
                className={`px-3.5 py-1.5 rounded-full transition-colors cursor-pointer flex items-center gap-1.5 ${
                  activeTab === 'queue' 
                    ? 'bg-[#2d5a3f] text-[#faf8f5]' 
                    : 'text-[#635d51] dark:text-[#9ea39a] hover:text-[#1a3324] dark:hover:text-[#faf8f5]'
                }`}
              >
                <span>Care Tasks</span>
                {dueTasks.length > 0 && (
                  <span className={`px-2 py-0.5 rounded-full text-xs font-semibold ${
                    overdueCount > 0 ? 'bg-[#c2410c] text-white' : 'bg-[#e2edd8] text-[#1a3324]'
                  }`}>
                    {dueTasks.length}
                  </span>
                )}
              </button>

              <button
                onClick={() => handleTabChange('calendar')}
                className={`px-3.5 py-1.5 rounded-full transition-colors cursor-pointer ${
                  activeTab === 'calendar' 
                    ? 'bg-[#2d5a3f] text-[#faf8f5]' 
                    : 'text-[#635d51] dark:text-[#9ea39a] hover:text-[#1a3324] dark:hover:text-[#faf8f5]'
                }`}
              >
                Calendar
              </button>

              <button
                onClick={() => {
                  playGentleTap();
                  onOpenEncyclopediaModal();
                }}
                className="px-3.5 py-1.5 rounded-full text-[#635d51] dark:text-[#9ea39a] hover:text-[#1a3324] dark:hover:text-[#faf8f5] transition-colors cursor-pointer"
              >
                Plant Library
              </button>

              <button
                onClick={() => {
                  playGentleTap();
                  onOpenHistoryModal();
                }}
                className="px-3.5 py-1.5 rounded-full text-[#635d51] dark:text-[#9ea39a] hover:text-[#1a3324] dark:hover:text-[#faf8f5] transition-colors cursor-pointer"
              >
                History Log
              </button>
            </nav>

            {/* Desktop Search Input */}
            <div className="flex-1 max-w-xs relative hidden md:block">
              <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-[#9a9488] pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search plants, room..."
                className={`w-full pl-9 pr-3.5 py-2 text-xs rounded-full border ${
                  isDarkMode 
                    ? 'bg-[#18201a] border-[#29352c] text-[#e8e5dc] focus:border-[#74c69d]' 
                    : 'bg-white border-[#ded8cc] text-[#242622] focus:border-[#2d5a3f]'
                } focus:outline-none transition-colors shadow-xs`}
              />
            </div>

            {/* Action Controls */}
            <div className="flex items-center gap-1.5 sm:gap-2">
              
              {/* Cloud Sync Status Indicator */}
              <div 
                className="hidden xl:flex items-center gap-1.5 px-2.5 py-1 rounded-full border border-[#ded8cc] dark:border-[#29352c] text-[10px] text-[#635d51] dark:text-[#9ea39a] select-none"
                title={cloudSyncStatus === 'synced' ? 'Real-time cloud sync active across all devices' : cloudSyncStatus === 'syncing' ? 'Syncing changes...' : 'Offline local mode'}
              >
                <span className={`w-2 h-2 rounded-full ${
                  cloudSyncStatus === 'synced' ? 'bg-[#2d5a3f] dark:bg-[#74c69d]' :
                  cloudSyncStatus === 'syncing' ? 'bg-amber-500 animate-pulse' :
                  'bg-zinc-400'
                }`}></span>
                <span className="font-medium">
                  {cloudSyncStatus === 'synced' ? 'Cloud Synced' : cloudSyncStatus === 'syncing' ? 'Syncing...' : 'Local'}
                </span>
              </div>

              {/* User Avatar & Google Badge */}
              {currentOperator && (
                <button
                  onClick={() => {
                    playGentleTap();
                    onOpenSettingsModal();
                  }}
                  className="flex items-center gap-1.5 p-1 sm:px-2.5 sm:py-1 rounded-full border border-[#ded8cc] dark:border-[#29352c] hover:border-[#2d5a3f] transition-colors cursor-pointer text-xs"
                  title={`Signed in as ${currentOperator.name} (${currentOperator.email})`}
                >
                  <img
                    src={currentOperator.picture || '/default-avatar.jpg'}
                    onError={(e) => { e.currentTarget.src = '/default-avatar.jpg'; }}
                    alt={currentOperator.name}
                    className="w-6 h-6 rounded-full object-cover shrink-0 border border-[#2d5a3f]/20"
                  />
                  <span className="hidden xl:inline text-[#1a3324] dark:text-[#faf8f5] font-medium max-w-[90px] truncate">
                    {currentOperator.name?.split(' ')[0]}
                  </span>
                  {currentOperator.authProvider === 'google' && (
                    <span className="hidden xl:inline px-1 py-0.2 bg-blue-50 dark:bg-blue-950/40 text-blue-600 dark:text-blue-400 text-[9px] font-bold rounded-sm">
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
                className={`p-2 rounded-full border transition-colors cursor-pointer md:hidden ${
                  isMobileSearchOpen
                    ? 'border-[#2d5a3f] bg-[#2d5a3f] text-white'
                    : isDarkMode 
                      ? 'border-[#29352c] bg-[#18201a] text-[#c2ccbf]' 
                      : 'border-[#ded8cc] bg-white text-[#525a4f]'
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
                className={`p-2 rounded-full border transition-colors cursor-pointer ${
                  isDarkMode 
                    ? 'border-[#29352c] bg-[#18201a] text-[#c2ccbf] hover:border-[#447b59]' 
                    : 'border-[#ded8cc] bg-white text-[#525a4f] hover:border-[#2d5a3f]'
                }`}
                title="Toggle Light / Dark mode"
              >
                {isDarkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
              </button>

              {/* Sound Toggle (hidden on very small screens, accessible via settings) */}
              <button
                onClick={() => {
                  onToggleSound();
                  playWaterSound();
                }}
                className={`p-2 rounded-full border transition-colors cursor-pointer hidden sm:block ${
                  soundEnabled 
                    ? 'border-[#2d5a3f] bg-[#2d5a3f]/10 text-[#2d5a3f] dark:text-[#74c69d]' 
                    : 'border-[#ded8cc] dark:border-[#29352c] text-[#9a9488]'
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
                  className={`p-2 rounded-full border relative transition-all cursor-pointer ${
                    showNotifications 
                      ? 'border-[#2d5a3f] bg-[#2d5a3f] text-white' 
                      : dueTasks.length > 0 
                        ? 'border-[#2d5a3f] bg-[#2d5a3f]/10 text-[#2d5a3f] dark:text-[#74c69d]' 
                        : 'border-[#ded8cc] dark:border-[#29352c] text-[#635d51] dark:text-[#9ea39a]'
                  }`}
                  title="Plant Care Notifications"
                >
                  <Bell className="w-4 h-4" />
                  
                  {overdueCount > 0 ? (
                    <span className="absolute -top-1 -right-1 px-1.5 py-0.2 bg-[#c2410c] text-white text-[10px] font-bold rounded-full shadow-xs">
                      {overdueCount}
                    </span>
                  ) : todayCount > 0 ? (
                    <span className="absolute -top-1 -right-1 px-1.5 py-0.2 bg-[#2d5a3f] text-white text-[10px] font-bold rounded-full shadow-xs">
                      {todayCount}
                    </span>
                  ) : null}
                </button>

                {showNotifications && (
                  <NotificationDropdown
                    tasks={gardenTasks}
                    onClose={() => setShowNotifications(false)}
                    onCompleteTask={onCompleteTask}
                    onSnoozeTask={onSnoozeTask}
                    onCompleteAllDue={onCompleteAllDue}
                  />
                )}
              </div>

              {/* Add Plant Button */}
              <button
                onClick={() => {
                  playWaterSound();
                  onOpenAddModal();
                }}
                className="flex items-center gap-1.5 px-3 sm:px-4 py-2 bg-[#2d5a3f] hover:bg-[#234731] text-[#faf8f5] text-xs font-semibold rounded-full shadow-xs transition-all cursor-pointer"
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
                className="p-2 rounded-full border border-[#ded8cc] dark:border-[#29352c] text-[#635d51] dark:text-[#9ea39a] hover:text-[#1a3324] dark:hover:text-[#faf8f5] transition-colors cursor-pointer hidden sm:block"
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
                  className="p-2 rounded-full text-[#878071] hover:text-[#c2410c] transition-colors cursor-pointer hidden md:block"
                  title="Sign out"
                >
                  <LogOut className="w-4 h-4" />
                </button>
              )}

            </div>

          </div>

          {/* Mobile Collapsible Search Row */}
          {isMobileSearchOpen && (
            <div className="md:hidden pb-3 pt-1 border-t border-[#eee9df] dark:border-[#222a24] animate-in slide-in-from-top-2 duration-150">
              <div className="relative">
                <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-[#9a9488] pointer-events-none" />
                <input
                  type="text"
                  autoFocus
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search plants by name, species, or room..."
                  className={`w-full pl-9 pr-8 py-2 text-base rounded-xl border ${
                    isDarkMode 
                      ? 'bg-[#18201a] border-[#29352c] text-[#e8e5dc] focus:border-[#74c69d]' 
                      : 'bg-white border-[#ded8cc] text-[#242622] focus:border-[#2d5a3f]'
                  } focus:outline-none transition-colors shadow-xs`}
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

      {/* Mobile iOS & Android Bottom Navigation Dock */}
      <nav 
        aria-label="Mobile Navigation" 
        className={`lg:hidden fixed bottom-0 inset-x-0 z-40 border-t ${
          isDarkMode 
            ? 'border-[#232a25] bg-[#141816]/95 text-[#e8e5dc]' 
            : 'border-[#e8e4dc] bg-[#faf8f5]/95 text-[#242622]'
        } backdrop-blur-lg bottom-nav-safe flex items-center justify-around py-1.5 px-2 select-none`}
      >
        {/* Tab 1: Plants */}
        <button
          onClick={() => handleTabChange('garden')}
          className={`flex flex-col items-center justify-center flex-1 py-1 rounded-xl transition-all cursor-pointer min-h-[44px] ${
            activeTab === 'garden' 
              ? 'text-[#2d5a3f] dark:text-[#74c69d] font-semibold' 
              : 'text-[#736c5f] dark:text-[#9ea39a] hover:text-[#1a3324]'
          }`}
        >
          <div className={`p-1 rounded-full ${activeTab === 'garden' ? 'bg-[#2d5a3f]/10 dark:bg-[#74c69d]/15' : ''}`}>
            <Sprout className="w-5 h-5" />
          </div>
          <span className="text-[10px] mt-0.5">Plants</span>
        </button>

        {/* Tab 2: Care Tasks with Badge */}
        <button
          onClick={() => handleTabChange('queue')}
          className={`flex flex-col items-center justify-center flex-1 py-1 rounded-xl transition-all cursor-pointer relative min-h-[44px] ${
            activeTab === 'queue' 
              ? 'text-[#2d5a3f] dark:text-[#74c69d] font-semibold' 
              : 'text-[#736c5f] dark:text-[#9ea39a] hover:text-[#1a3324]'
          }`}
        >
          <div className={`p-1 rounded-full relative ${activeTab === 'queue' ? 'bg-[#2d5a3f]/10 dark:bg-[#74c69d]/15' : ''}`}>
            <CheckCheck className="w-5 h-5" />
            {dueTasks.length > 0 && (
              <span className={`absolute -top-1 -right-2 px-1.5 py-0.2 rounded-full text-[9px] font-bold text-white ${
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
          className={`flex flex-col items-center justify-center flex-1 py-1 rounded-xl transition-all cursor-pointer min-h-[44px] ${
            activeTab === 'calendar' 
              ? 'text-[#2d5a3f] dark:text-[#74c69d] font-semibold' 
              : 'text-[#736c5f] dark:text-[#9ea39a] hover:text-[#1a3324]'
          }`}
        >
          <div className={`p-1 rounded-full ${activeTab === 'calendar' ? 'bg-[#2d5a3f]/10 dark:bg-[#74c69d]/15' : ''}`}>
            <CalendarIcon className="w-5 h-5" />
          </div>
          <span className="text-[10px] mt-0.5">Calendar</span>
        </button>

        {/* Tab 4: Library Modal */}
        <button
          onClick={() => {
            playGentleTap();
            onOpenEncyclopediaModal();
          }}
          className="flex flex-col items-center justify-center flex-1 py-1 rounded-xl transition-all cursor-pointer text-[#736c5f] dark:text-[#9ea39a] hover:text-[#1a3324] min-h-[44px]"
        >
          <div className="p-1 rounded-full">
            <BookOpen className="w-5 h-5" />
          </div>
          <span className="text-[10px] mt-0.5">Library</span>
        </button>

        {/* Tab 5: Settings / More */}
        <button
          onClick={() => {
            playGentleTap();
            onOpenSettingsModal();
          }}
          className="flex flex-col items-center justify-center flex-1 py-1 rounded-xl transition-all cursor-pointer text-[#736c5f] dark:text-[#9ea39a] hover:text-[#1a3324] min-h-[44px]"
        >
          <div className="p-1 rounded-full">
            <Settings className="w-5 h-5" />
          </div>
          <span className="text-[10px] mt-0.5">Settings</span>
        </button>
      </nav>
    </>
  );
}
