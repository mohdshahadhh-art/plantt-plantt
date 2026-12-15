import React, { useState } from 'react';
import { 
  Check, 
  Clock, 
  Droplets, 
  Zap, 
  Scissors, 
  CloudRain, 
  Sun, 
  RefreshCw, 
  Sparkles, 
  AlertTriangle, 
  Calendar, 
  CheckCheck,
  ArrowRight
} from 'lucide-react';
import { CARE_ACTIVITY_TYPES } from '../data/plantCareEncyclopedia';
import { playWaterSound, playGentleTap } from '../utils/audioUtils';
import { resolvePlantImageUrl, handlePlantImageError } from '../utils/imageUtils';

const iconMap = {
  water: Droplets,
  fertilize: Zap,
  prune: Scissors,
  mist: CloudRain,
  rotate: Sun,
  repot: RefreshCw,
  clean: Sparkles
};

export default function CareQueue({
  tasks,
  onCompleteTask,
  onSnoozeTask,
  onSelectPlant,
  onBatchWaterDue,
  onBatchCompleteAllDue,
  isDarkMode
}) {
  const [activityFilter, setActivityFilter] = useState('all');
  const [snoozeMenuOpenFor, setSnoozeMenuOpenFor] = useState(null);

  const filteredTasks = tasks.filter(t => {
    if (activityFilter !== 'all' && t.activity !== activityFilter) return false;
    return true;
  });

  const overdueTasks = filteredTasks.filter(t => t.status === 'overdue');
  const todayTasks = filteredTasks.filter(t => t.status === 'due-today');
  const tomorrowTasks = filteredTasks.filter(t => t.status === 'due-tomorrow');
  const upcomingTasks = filteredTasks.filter(t => t.status === 'upcoming');

  const totalActionable = overdueTasks.length + todayTasks.length;

  return (
    <div className="space-y-6 font-sans">
      
      {/* Queue Header & Filters */}
      <div className={`p-6 rounded-2xl border ${
        isDarkMode ? 'border-[#263128] bg-[#161c18]' : 'border-[#e8e4dc] bg-white'
      } flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 shadow-xs`}>
        
        <div>
          <h2 className="text-2xl font-serif font-bold text-[#1a3324] dark:text-[#faf8f5]">
            Plant Care Checklist
          </h2>
          <p className="text-xs text-[#736c5f] dark:text-[#9ea39a] mt-1">
            Timely watering, feeding, and pruning actions for your indoor plants
          </p>
        </div>

        {/* Batch actions & Activity filter */}
        <div className="flex flex-wrap items-center gap-2.5 w-full sm:w-auto">
          {totalActionable > 0 && (
            <button
              onClick={() => {
                playWaterSound();
                onBatchCompleteAllDue();
              }}
              className="flex items-center gap-1.5 px-4 py-2 bg-[#2d5a3f] hover:bg-[#234731] text-[#faf8f5] text-xs font-semibold rounded-full shadow-xs transition-all cursor-pointer"
            >
              <CheckCheck className="w-4 h-4" />
              <span>Complete All Due ({totalActionable})</span>
            </button>
          )}

          {/* Activity Filter pills */}
          <div className="flex items-center gap-1 bg-[#faf8f5] dark:bg-[#121614] p-1 rounded-full border border-[#ded8cc] dark:border-[#2a342d] text-xs">
            <button
              onClick={() => {
                playGentleTap();
                setActivityFilter('all');
              }}
              className={`px-3 py-1 rounded-full font-medium transition-colors cursor-pointer ${
                activityFilter === 'all' 
                  ? 'bg-[#2d5a3f] text-[#faf8f5]' 
                  : 'text-[#635d51] hover:text-[#1a3324] dark:hover:text-[#faf8f5]'
              }`}
            >
              All
            </button>
            <button
              onClick={() => {
                playGentleTap();
                setActivityFilter('water');
              }}
              className={`px-3 py-1 rounded-full font-medium flex items-center gap-1 transition-colors cursor-pointer ${
                activityFilter === 'water' ? 'bg-sky-600 text-white' : 'text-[#635d51] hover:text-sky-600'
              }`}
            >
              <Droplets className="w-3 h-3" /> Water
            </button>
            <button
              onClick={() => {
                playGentleTap();
                setActivityFilter('fertilize');
              }}
              className={`px-3 py-1 rounded-full font-medium flex items-center gap-1 transition-colors cursor-pointer ${
                activityFilter === 'fertilize' ? 'bg-amber-600 text-white' : 'text-[#635d51] hover:text-amber-600'
              }`}
            >
              <Zap className="w-3 h-3" /> Fertilize
            </button>
            <button
              onClick={() => {
                playGentleTap();
                setActivityFilter('prune');
              }}
              className={`px-3 py-1 rounded-full font-medium flex items-center gap-1 transition-colors cursor-pointer ${
                activityFilter === 'prune' ? 'bg-[#2d5a3f] text-white' : 'text-[#635d51] hover:text-[#2d5a3f]'
              }`}
            >
              <Scissors className="w-3 h-3" /> Prune
            </button>
          </div>
        </div>

      </div>

      {/* SECTION 1: Overdue Attention */}
      {overdueTasks.length > 0 && (
        <section className="space-y-3">
          <div className="flex items-center gap-2 text-[#c2410c] font-semibold text-sm">
            <AlertTriangle className="w-4 h-4" />
            <span>Overdue Tasks ({overdueTasks.length})</span>
            <span className="text-xs text-[#878071] font-normal">— Needs prompt attention</span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {overdueTasks.map(task => renderTaskCard(task, true))}
          </div>
        </section>
      )}

      {/* SECTION 2: Today's Tasks */}
      <section className="space-y-3">
        <div className="flex items-center gap-2 text-[#1a3324] dark:text-[#faf8f5] font-semibold text-sm">
          <Clock className="w-4 h-4 text-[#2d5a3f] dark:text-[#74c69d]" />
          <span>Scheduled for Today ({todayTasks.length})</span>
          {todayTasks.length === 0 && (
            <span className="text-xs text-[#878071] font-normal">— No actions remaining today</span>
          )}
        </div>

        {todayTasks.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {todayTasks.map(task => renderTaskCard(task, false))}
          </div>
        ) : overdueTasks.length === 0 ? (
          <div className={`p-8 text-center rounded-2xl border ${
            isDarkMode ? 'border-[#263128] bg-[#161c18]' : 'border-[#e8e4dc] bg-white'
          }`}>
            <div className="w-10 h-10 rounded-full bg-[#2d5a3f]/10 text-[#2d5a3f] dark:text-[#74c69d] flex items-center justify-center mx-auto mb-2 font-serif text-lg font-bold">
              ✓
            </div>
            <p className="text-base font-serif font-bold text-[#1a3324] dark:text-[#faf8f5]">
              You're all caught up!
            </p>
            <p className="text-xs text-[#736c5f] dark:text-[#9ea39a] mt-1">
              All plants are watered, fertilized, and thriving.
            </p>
          </div>
        ) : null}
      </section>

      {/* SECTION 3: Tomorrow's Preview */}
      {tomorrowTasks.length > 0 && (
        <section className="space-y-3">
          <div className="flex items-center gap-2 text-[#635d51] dark:text-[#9ea39a] font-medium text-sm">
            <Calendar className="w-4 h-4 text-[#2d5a3f]" />
            <span>Tomorrow's Preview ({tomorrowTasks.length})</span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {tomorrowTasks.map(task => renderTaskCard(task, false, true))}
          </div>
        </section>
      )}

      {/* SECTION 4: Upcoming This Week */}
      {upcomingTasks.length > 0 && (
        <details className={`rounded-2xl border ${
          isDarkMode ? 'border-[#263128] bg-[#161c18]' : 'border-[#e8e4dc] bg-white'
        } p-4 text-xs`}>
          <summary className="cursor-pointer font-medium text-[#635d51] hover:text-[#1a3324] dark:hover:text-[#faf8f5] flex items-center justify-between">
            <span className="flex items-center gap-2">
              <Calendar className="w-4 h-4 text-[#2d5a3f]" />
              Later this week & next 7 days ({upcomingTasks.length} upcoming actions)
            </span>
            <span className="text-xs text-[#2d5a3f] dark:text-[#74c69d] font-semibold">View</span>
          </summary>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-4 pt-3 border-t border-[#eee9df] dark:border-[#263128]">
            {upcomingTasks.slice(0, 8).map(task => renderTaskCard(task, false, true))}
          </div>
        </details>
      )}

    </div>
  );

  function renderTaskCard(task, isUrgent, isFuture = false) {
    const Icon = iconMap[task.activity] || Droplets;
    const activityInfo = CARE_ACTIVITY_TYPES[task.activity] || { name: task.activity, verb: 'Mark Done' };
    const taskId = `${task.plantId}-${task.activity}`;
    const isSnoozing = snoozeMenuOpenFor === taskId;

    return (
      <div
        key={taskId}
        className={`p-4 rounded-2xl border transition-all flex items-center justify-between gap-3.5 relative ${
          isUrgent
            ? 'border-[#c2410c]/30 bg-[#fff9f5] dark:bg-[#201712]'
            : isFuture
              ? 'border-[#eee9df] dark:border-[#263128] bg-[#faf8f5]/60 dark:bg-[#121614]'
              : 'border-[#e8e4dc] dark:border-[#263128] bg-white dark:bg-[#161c18] hover:border-[#2d5a3f]'
        }`}
      >
        <div 
          onClick={() => onSelectPlant && onSelectPlant(task.plantId)}
          className="flex items-center gap-3.5 min-w-0 cursor-pointer group flex-1"
        >
          <img
            src={resolvePlantImageUrl(task.plantImage)}
            onError={handlePlantImageError}
            alt={task.plantName}
            className="w-12 h-12 rounded-xl object-cover border border-[#2d5a3f]/20 shrink-0 group-hover:scale-105 transition-transform"
          />

          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2 flex-wrap">
              <h4 className="text-sm font-serif font-bold text-[#1a3324] dark:text-[#faf8f5] group-hover:underline truncate">
                {task.plantName}
              </h4>
              <span className="text-xs text-[#736c5f] dark:text-[#9ea39a] truncate">• {task.room}</span>
            </div>

            <p className="text-xs text-[#736c5f] dark:text-[#9ea39a] truncate italic font-serif">{task.plantSpecies}</p>

            <div className="flex items-center gap-2 mt-1">
              <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium ${
                task.activity === 'water' ? 'bg-sky-50 dark:bg-sky-950 text-sky-700' :
                task.activity === 'prune' ? 'bg-[#2d5a3f]/10 text-[#2d5a3f]' :
                task.activity === 'fertilize' ? 'bg-amber-50 dark:bg-amber-950 text-amber-700' :
                'bg-teal-50 dark:bg-teal-950 text-teal-700'
              }`}>
                <Icon className="w-3 h-3" />
                {activityInfo.verb}
              </span>

              <span className={`text-xs font-medium ${
                isUrgent ? 'text-[#c2410c] font-semibold' : 
                isFuture ? 'text-[#736c5f]' : 'text-[#2d5a3f] dark:text-[#74c69d]'
              }`}>
                {task.urgencyText}
              </span>
            </div>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex items-center gap-1.5 shrink-0 relative">
          <button
            onClick={() => onCompleteTask(task.plantId, task.activity)}
            className="flex items-center gap-1 px-3 py-1.5 bg-[#2d5a3f] hover:bg-[#234731] text-[#faf8f5] text-xs font-semibold rounded-lg shadow-xs transition-all cursor-pointer"
            title={`Complete ${activityInfo.name}`}
          >
            <Check className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Done</span>
          </button>

          <button
            onClick={() => {
              playGentleTap();
              setSnoozeMenuOpenFor(isSnoozing ? null : taskId);
            }}
            className="p-1.5 rounded-lg border border-[#ded8cc] dark:border-[#2a342d] hover:border-[#2d5a3f] text-[#736c5f] hover:text-[#2d5a3f] transition-colors cursor-pointer"
            title="Snooze reminder"
          >
            <Clock className="w-3.5 h-3.5" />
          </button>

          {/* Snooze Popup */}
          {isSnoozing && (
            <div className="absolute right-0 top-10 w-36 bg-white dark:bg-[#1a201c] border border-[#ded8cc] dark:border-[#2d3a30] rounded-xl shadow-xl py-1 text-xs z-30">
              <div className="px-3 py-1 text-[11px] font-semibold text-[#878071] border-b border-[#eee9df] dark:border-[#263128]">
                Snooze for:
              </div>
              <button
                onClick={() => {
                  onSnoozeTask(task.plantId, task.activity, 1, 'hours');
                  setSnoozeMenuOpenFor(null);
                }}
                className="w-full text-left px-3 py-1.5 hover:bg-[#faf8f5] dark:hover:bg-[#232d26] cursor-pointer"
              >
                + 1 hour
              </button>
              <button
                onClick={() => {
                  onSnoozeTask(task.plantId, task.activity, 1, 'days');
                  setSnoozeMenuOpenFor(null);
                }}
                className="w-full text-left px-3 py-1.5 hover:bg-[#faf8f5] dark:hover:bg-[#232d26] cursor-pointer"
              >
                Tomorrow
              </button>
              <button
                onClick={() => {
                  onSnoozeTask(task.plantId, task.activity, 3, 'days');
                  setSnoozeMenuOpenFor(null);
                }}
                className="w-full text-left px-3 py-1.5 hover:bg-[#faf8f5] dark:hover:bg-[#232d26] cursor-pointer"
              >
                + 3 days
              </button>
            </div>
          )}
        </div>
      </div>
    );
  }
}
