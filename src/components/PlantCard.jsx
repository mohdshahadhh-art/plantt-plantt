import React, { useState } from 'react';
import { 
  Droplets, 
  Zap, 
  Scissors, 
  CloudRain, 
  Sun, 
  RefreshCw, 
  MoreVertical, 
  ShieldCheck, 
  ShieldAlert, 
  Check
} from 'lucide-react';
import { CARE_ACTIVITY_TYPES } from '../data/plantCareEncyclopedia';
import { calculateNextDueDate, evaluateTaskUrgency } from '../utils/dateUtils';
import { playWaterSound, playGentleTap } from '../utils/audioUtils';
import { resolvePlantImageUrl, handlePlantImageError } from '../utils/imageUtils';

const iconMap = {
  water: Droplets,
  fertilize: Zap,
  prune: Scissors,
  mist: CloudRain,
  rotate: Sun,
  repot: RefreshCw
};

export default function PlantCard({ 
  plant, 
  isWinterMode, 
  onCompleteTask, 
  onSnoozeTask, 
  onOpenDetails, 
  onEditPlant, 
  onDeletePlant,
  isDarkMode
}) {
  const [menuOpen, setMenuOpen] = useState(false);

  const primaryActivities = ['water', 'fertilize', 'prune', 'mist'];

  const activityStatuses = primaryActivities.map(act => {
    const interval = plant.intervals?.[act];
    if (!interval || interval <= 0) return null;

    const lastCare = plant.lastCare?.[act];
    const snoozedUntil = plant.snoozedUntil?.[act];
    const dueDate = calculateNextDueDate(lastCare, interval, act, isWinterMode, snoozedUntil);
    const urgency = evaluateTaskUrgency(dueDate);

    return {
      activity: act,
      interval,
      dueDate,
      ...urgency
    };
  }).filter(Boolean);

  const waterStatus = activityStatuses.find(a => a.activity === 'water');
  const hasOverdue = activityStatuses.some(a => a.status === 'overdue');
  const hasDueToday = activityStatuses.some(a => a.status === 'due-today');

  return (
    <div className={`relative rounded-[26px] transition-all duration-300 flex flex-col justify-between group font-sans apple-glass atelier-card-hover overflow-hidden ${
      hasOverdue
        ? 'ring-1 ring-[#c2410c]/45'
        : hasDueToday
          ? 'ring-1 ring-[#2d5a3f]/35'
          : ''
    }`}>
      
      {/* Top Plant Photo with Overlays */}
      <div 
        className="relative h-48 w-full bg-[#f4f0e7] overflow-hidden cursor-pointer" 
        onClick={() => onOpenDetails(plant)}
      >
        <img
          src={resolvePlantImageUrl(plant.imageUrl)}
          onError={handlePlantImageError}
          alt={plant.name}
          className="w-full h-full object-cover filter contrast-105 brightness-95 group-hover:scale-105 transition-transform duration-700"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/10 to-transparent"></div>

        {/* Top Floating Badges */}
        <div className="absolute top-3 left-3 flex items-center gap-2">
          {/* Health Pill */}
          <span className={`px-2.5 py-1 text-xs font-semibold rounded-full shadow-xs backdrop-blur-md ${
            plant.health === 'Thriving'
              ? 'bg-[#2d5a3f]/90 text-[#faf8f5]'
              : plant.health === 'Healthy'
                ? 'bg-[#447b59]/90 text-white'
                : 'bg-[#c2410c]/90 text-white'
          }`}>
            {plant.health}
          </span>

          {/* Pet Friendly Pill */}
          <span className={`px-2.5 py-1 text-xs font-medium rounded-full backdrop-blur-md flex items-center gap-1 shadow-xs ${
            plant.petSafe ? 'bg-black/60 text-[#8bbfa0]' : 'bg-black/60 text-[#fca5a5]'
          }`}>
            {plant.petSafe ? <ShieldCheck className="w-3.5 h-3.5" /> : <ShieldAlert className="w-3.5 h-3.5" />}
            <span>{plant.petSafe ? 'Pet Friendly' : 'Toxic to Pets'}</span>
          </span>
        </div>

        {/* Context Menu Button */}
        <div className="absolute top-3 right-3">
          <button
            onClick={(e) => {
              e.stopPropagation();
              playGentleTap();
              setMenuOpen(!menuOpen);
            }}
            className="p-1.5 rounded-full bg-black/50 backdrop-blur-md text-white hover:bg-black/75 cursor-pointer transition-colors shadow-xs"
            title="Options"
          >
            <MoreVertical className="w-4 h-4" />
          </button>

          {/* Context Menu Dropdown */}
          {menuOpen && (
            <div 
              className="absolute right-0 top-9 w-40 apple-glass-elevated rounded-2xl py-1.5 text-xs text-[#1f2421] dark:text-[#faf8f5] z-30"
              onClick={(e) => e.stopPropagation()}
            >
              <button
                onClick={() => {
                  setMenuOpen(false);
                  onOpenDetails(plant);
                }}
                className="w-full text-left px-3.5 py-2 hover:bg-[#faf8f5] dark:hover:bg-[#232d26] cursor-pointer font-medium"
              >
                View Plant Details
              </button>
              <button
                onClick={() => {
                  setMenuOpen(false);
                  onEditPlant(plant);
                }}
                className="w-full text-left px-3.5 py-2 hover:bg-[#faf8f5] dark:hover:bg-[#232d26] cursor-pointer"
              >
                Edit Plant
              </button>
              <button
                onClick={() => {
                  setMenuOpen(false);
                  if (confirm(`Remove ${plant.name} from your collection?`)) {
                    onDeletePlant(plant.id);
                  }
                }}
                className="w-full text-left px-3.5 py-2 hover:bg-rose-50 dark:hover:bg-rose-950/40 text-rose-600 cursor-pointer"
              >
                Delete Plant
              </button>
            </div>
          )}
        </div>

        {/* Plant Name and Species Over Image */}
        <div className="absolute bottom-3 left-4 right-4 flex items-end justify-between text-white">
          <div>
            <h3 className="font-serif text-2xl font-bold tracking-wide drop-shadow-sm leading-tight">
              {plant.name}
            </h3>
            <p className="text-xs text-white/90 italic font-serif mt-0.5">
              {plant.species}
            </p>
          </div>

          <span className="text-[11px] bg-black/50 backdrop-blur-md px-2.5 py-0.5 rounded-full text-white/90">
            {plant.room}
          </span>
        </div>
      </div>

      {/* Body: Care Schedules */}
      <div className="p-4 space-y-3 flex-1 flex flex-col justify-between">
        
        {/* Care Tasks List */}
        <div className="space-y-2 text-xs">
          {activityStatuses.map((item) => {
            const Icon = iconMap[item.activity] || Droplets;
            const activityInfo = CARE_ACTIVITY_TYPES[item.activity] || { name: item.activity };
            const isOverdue = item.status === 'overdue';
            const isDueToday = item.status === 'due-today';

            return (
              <div 
                key={item.activity}
                className={`p-2.5 rounded-2xl flex items-center justify-between transition-all ${
                  isOverdue
                    ? 'border border-[#c2410c]/30 bg-[#fff5ee]/75 dark:bg-[#2a1812]/70'
                    : isDueToday
                      ? 'border border-[#2d5a3f]/25 bg-[#eef7f1]/75 dark:bg-[#18281d]/70'
                      : 'apple-glass-subtle'
                }`}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className={`p-1.5 rounded-lg shrink-0 ${
                    item.activity === 'water' ? 'bg-sky-50 dark:bg-sky-950 text-sky-600' :
                    item.activity === 'fertilize' ? 'bg-amber-50 dark:bg-amber-950 text-amber-600' :
                    item.activity === 'prune' ? 'bg-[#2d5a3f]/10 text-[#2d5a3f]' :
                    'bg-teal-50 dark:bg-teal-950 text-teal-600'
                  }`}>
                    <Icon className="w-3.5 h-3.5" />
                  </div>

                  <div className="min-w-0">
                    <span className="text-xs font-semibold block capitalize text-[#1a3324] dark:text-[#faf8f5]">
                      {activityInfo.name}
                    </span>
                    <span className={`text-[11px] block ${
                      isOverdue ? 'text-[#c2410c] font-semibold' : 
                      isDueToday ? 'text-[#2d5a3f] dark:text-[#74c69d] font-semibold' : 'text-[#787265] dark:text-[#9ea39a]'
                    }`}>
                      {item.text}
                    </span>
                  </div>
                </div>

                <button
                  onClick={() => onCompleteTask(plant.id, item.activity)}
                  className={`p-1.5 rounded-lg transition-all cursor-pointer ${
                    isOverdue || isDueToday
                      ? 'bg-[#2d5a3f] text-[#faf8f5] hover:bg-[#234731] shadow-xs'
                      : 'border border-[#ded8cc] dark:border-[#2a342d] hover:border-[#2d5a3f] text-[#787265] hover:text-[#2d5a3f]'
                  }`}
                  title={`Mark ${activityInfo.name} as done`}
                >
                  <Check className="w-3.5 h-3.5" />
                </button>
              </div>
            );
          })}
        </div>

        {/* Primary Water Action Button */}
        {waterStatus && (
          <div className="pt-2 border-t border-black/5 dark:border-white/10">
            <button
              onClick={() => onCompleteTask(plant.id, 'water')}
              className={`w-full py-2.5 px-4 rounded-2xl text-xs font-semibold flex items-center justify-center gap-2 transition-all cursor-pointer ${
                waterStatus.status === 'overdue'
                  ? 'bg-gradient-to-b from-[#d14912] to-[#ad390a] text-white shadow-md hover:brightness-105 active:scale-[0.98]'
                  : waterStatus.status === 'due-today'
                    ? 'apple-btn-primary'
                    : 'apple-glass-subtle text-[#2d5a3f] dark:text-[#e8ede9] hover:scale-[1.01] active:scale-[0.98]'
              }`}
            >
              <Droplets className="w-4 h-4" />
              <span>
                {waterStatus.status === 'overdue' ? 'Water Urgently' : waterStatus.status === 'due-today' ? 'Water Today' : 'Water Plant'}
              </span>
            </button>
          </div>
        )}

      </div>
    </div>
  );
}
