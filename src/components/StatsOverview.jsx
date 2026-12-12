import React from 'react';
import { 
  AlertTriangle, 
  Droplets, 
  Sprout, 
  Snowflake, 
  Clock, 
  Sparkles, 
  Check, 
  ArrowRight 
} from 'lucide-react';
import { playWaterSound, playGentleTap } from '../utils/audioUtils';

export default function StatsOverview({ 
  plants, 
  gardenTasks, 
  isWinterMode, 
  onFilterByStatus,
  onBatchWaterDue,
  isDarkMode 
}) {
  const overdueTasks = gardenTasks.filter(t => t.status === 'overdue');
  const todayTasks = gardenTasks.filter(t => t.status === 'due-today');
  const waterDueTasks = gardenTasks.filter(t => t.activity === 'water' && (t.status === 'overdue' || t.status === 'due-today'));
  const healthyCount = plants.filter(p => p.health === 'Thriving' || p.health === 'Healthy').length;

  return (
    <div className="space-y-4 mb-8 font-sans">
      
      {/* Section Header */}
      <div className="flex items-center justify-between pb-2 border-b border-[#e8e4dc] dark:border-[#232a25]">
        <div>
          <h2 className="text-xl sm:text-2xl font-serif font-bold text-[#1a3324] dark:text-[#faf8f5]">
            Plant Care Overview
          </h2>
          <p className="text-xs text-[#706a5e] dark:text-[#9ea39a] mt-0.5">
            Real-time status across all {plants.length} houseplants in your collection
          </p>
        </div>

        <span className="text-xs text-[#2d5a3f] dark:text-[#74c69d] font-serif italic hidden sm:inline">
          {healthyCount} of {plants.length} plants flourishing
        </span>
      </div>

      {/* 4 Apple Liquid Glass Metric Tiles */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        
        {/* 1. Overdue Attention */}
        <div 
          onClick={() => {
            playGentleTap();
            onFilterByStatus && onFilterByStatus('overdue');
          }}
          className={`p-4 sm:p-5 rounded-[24px] atelier-card-hover transition-all cursor-pointer relative overflow-hidden group ${
            overdueTasks.length > 0
              ? 'apple-glass border-[#c2410c]/45 bg-[#fff5ee]/75 dark:bg-[#2a1710]/70'
              : 'apple-glass'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-[10px] sm:text-xs font-semibold uppercase tracking-wider text-[#6e675b] dark:text-[#9ea39a]">
              Needs Attention
            </span>
            <div className={`p-1.5 sm:p-2 rounded-full backdrop-blur-md ${
              overdueTasks.length > 0 ? 'bg-[#c2410c]/15 text-[#c2410c]' : 'apple-glass-subtle text-[#736c5f] dark:text-[#9ea39a]'
            }`}>
              <AlertTriangle className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
            </div>
          </div>

          <div className="mt-2 sm:mt-3 flex items-baseline gap-1.5 sm:gap-2">
            <span className={`text-2xl sm:text-3xl font-serif font-bold ${overdueTasks.length > 0 ? 'text-[#c2410c]' : 'text-[#1a3324] dark:text-[#faf8f5]'}`}>
              {overdueTasks.length}
            </span>
            <span className="text-[10px] sm:text-xs text-[#736c5f] dark:text-[#9ea39a]">
              overdue
            </span>
          </div>

          <p className="mt-1.5 sm:mt-2 text-[10px] sm:text-xs text-[#7d7669] dark:text-[#9ea39a] truncate">
            {overdueTasks.length > 0 ? 'Attention needed' : 'All up to date'}
          </p>
        </div>

        {/* 2. Due Today */}
        <div 
          onClick={() => {
            playGentleTap();
            onFilterByStatus && onFilterByStatus('today');
          }}
          className="p-4 sm:p-5 rounded-[24px] apple-glass atelier-card-hover transition-all cursor-pointer"
        >
          <div className="flex items-center justify-between">
            <span className="text-[10px] sm:text-xs font-semibold uppercase tracking-wider text-[#6e675b] dark:text-[#9ea39a]">
              Due Today
            </span>
            <div className="p-1.5 sm:p-2 rounded-full bg-[#2d5a3f]/15 text-[#2d5a3f] dark:text-[#74c69d]">
              <Clock className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
            </div>
          </div>

          <div className="mt-2 sm:mt-3 flex items-baseline gap-1.5 sm:gap-2">
            <span className="text-2xl sm:text-3xl font-serif font-bold text-[#1a3324] dark:text-[#faf8f5]">
              {todayTasks.length}
            </span>
            <span className="text-[10px] sm:text-xs text-[#736c5f] dark:text-[#9ea39a]">
              actions
            </span>
          </div>

          <p className="mt-1.5 sm:mt-2 text-[10px] sm:text-xs text-[#7d7669] dark:text-[#9ea39a] truncate">
            {todayTasks.length === 0 ? 'None today' : 'Ready for care'}
          </p>
        </div>

        {/* 3. Watering Queue & Quick Water */}
        <div className="p-4 sm:p-5 rounded-[24px] apple-glass atelier-card-hover transition-all flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-[10px] sm:text-xs font-semibold uppercase tracking-wider text-[#6e675b] dark:text-[#9ea39a]">
              Water Queue
            </span>
            <div className="p-1.5 sm:p-2 rounded-full bg-sky-500/15 text-sky-600 dark:text-sky-400">
              <Droplets className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
            </div>
          </div>

          <div className="mt-2 sm:mt-3 flex items-baseline justify-between gap-1">
            <div className="flex items-baseline gap-1.5 sm:gap-2">
              <span className="text-2xl sm:text-3xl font-serif font-bold text-[#1a3324] dark:text-[#faf8f5]">
                {waterDueTasks.length}
              </span>
              <span className="text-[10px] sm:text-xs text-[#736c5f] dark:text-[#9ea39a]">
                pots
              </span>
            </div>

            {waterDueTasks.length > 0 && onBatchWaterDue && (
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  onBatchWaterDue();
                }}
                className="px-2.5 sm:px-3 py-1 apple-btn-primary text-[10px] sm:text-xs font-semibold rounded-full flex items-center gap-1 cursor-pointer shrink-0"
                title="Water all thirsty plants"
              >
                <span>Water</span>
              </button>
            )}
          </div>

          <p className="mt-1.5 sm:mt-2 text-[10px] sm:text-xs text-[#7d7669] dark:text-[#9ea39a] truncate">
            {waterDueTasks.length === 0 ? 'Hydrated' : 'Tap to hydrate'}
          </p>
        </div>

        {/* 4. Garden Health Progress */}
        <div className="p-4 sm:p-5 rounded-[24px] apple-glass atelier-card-hover transition-all flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-[10px] sm:text-xs font-semibold uppercase tracking-wider text-[#6e675b] dark:text-[#9ea39a]">
              Garden Health
            </span>
            <div className="p-1.5 sm:p-2 rounded-full bg-[#2d5a3f]/15 text-[#2d5a3f] dark:text-[#74c69d]">
              <Sprout className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
            </div>
          </div>

          <div className="mt-1.5 sm:mt-2 space-y-1.5 text-xs">
            <div className="flex items-center justify-between text-[11px] sm:text-xs">
              <span className="text-[#736c5f] dark:text-[#9ea39a]">Flourishing</span>
              <span className="font-semibold text-[#1a3324] dark:text-[#faf8f5]">{healthyCount}/{plants.length}</span>
            </div>
            
            {/* Elegant Specular Progress Bar */}
            <div className="w-full apple-glass-subtle h-2 sm:h-2.5 rounded-full overflow-hidden">
              <div 
                className="h-full rounded-full bg-gradient-to-r from-[#2d5a3f] to-[#57946f] dark:from-[#447b59] dark:to-[#74c69d] transition-all duration-500"
                style={{ width: `${(healthyCount / (plants.length || 1)) * 100}%` }}
              ></div>
            </div>
          </div>

          <p className="mt-1.5 sm:mt-2 text-[10px] sm:text-xs text-[#7d7669] dark:text-[#9ea39a] truncate">
            {isWinterMode ? 'Winter Dormancy' : 'Active Growth'}
          </p>
        </div>

      </div>

    </div>
  );
}
