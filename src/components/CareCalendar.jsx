import React, { useState, useMemo } from 'react';
import { 
  ChevronLeft, 
  ChevronRight, 
  Calendar as CalendarIcon, 
  Droplets, 
  Zap, 
  Scissors, 
  CloudRain, 
  Check, 
  Sparkles,
  ArrowRight
} from 'lucide-react';
import { CARE_ACTIVITY_TYPES } from '../data/plantCareEncyclopedia';
import { calculateNextDueDate, isSameDay } from '../utils/dateUtils';
import { playWaterSound, playGentleTap } from '../utils/audioUtils';
import { resolvePlantImageUrl, handlePlantImageError } from '../utils/imageUtils';

export default function CareCalendar({ 
  plants, 
  isWinterMode, 
  onCompleteTask,
  isDarkMode 
}) {
  const [currentDate, setCurrentDate] = useState(new Date());
  const [selectedDayDate, setSelectedDayDate] = useState(new Date());

  const scheduledEvents = useMemo(() => {
    const events = [];
    const activities = ['water', 'fertilize', 'prune', 'mist', 'rotate', 'repot'];

    plants.forEach(plant => {
      activities.forEach(act => {
        const interval = plant.intervals?.[act];
        if (!interval || interval <= 0) return;

        const lastCare = plant.lastCare?.[act];
        const snoozedUntil = plant.snoozedUntil?.[act];
        const dueDate = calculateNextDueDate(lastCare, interval, act, isWinterMode, snoozedUntil);
        if (!dueDate) return;

        events.push({
          plantId: plant.id,
          plantName: plant.name,
          plantSpecies: plant.species,
          plantImage: plant.imageUrl,
          room: plant.room,
          activity: act,
          dueDate
        });
      });
    });

    return events;
  }, [plants, isWinterMode]);

  const year = currentDate.getFullYear();
  const month = currentDate.getMonth();

  const firstDayOfMonth = new Date(year, month, 1);
  const startingDayOfWeek = firstDayOfMonth.getDay();
  const totalDaysInMonth = new Date(year, month + 1, 0).getDate();

  const prevMonth = () => {
    playGentleTap();
    setCurrentDate(new Date(year, month - 1, 1));
  };

  const nextMonth = () => {
    playGentleTap();
    setCurrentDate(new Date(year, month + 1, 1));
  };

  const goToToday = () => {
    playGentleTap();
    const today = new Date();
    setCurrentDate(today);
    setSelectedDayDate(today);
  };

  const selectedDayEvents = useMemo(() => {
    if (!selectedDayDate) return [];
    return scheduledEvents.filter(ev => isSameDay(ev.dueDate, selectedDayDate));
  }, [scheduledEvents, selectedDayDate]);

  const monthNames = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December'
  ];

  return (
    <div className="space-y-6 font-sans">
      
      {/* Calendar Header */}
      <div className={`p-6 rounded-2xl border ${
        isDarkMode ? 'border-[#263128] bg-[#161c18]' : 'border-[#e8e4dc] bg-white'
      } flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 shadow-xs`}>
        
        <div>
          <h2 className="text-2xl font-serif font-bold text-[#1a3324] dark:text-[#faf8f5] flex items-center gap-2">
            <CalendarIcon className="w-6 h-6 text-[#2d5a3f] dark:text-[#74c69d]" />
            Care Schedule Calendar
          </h2>
          <p className="text-xs text-[#736c5f] dark:text-[#9ea39a] mt-1">
            Visual month overview of watering, fertilizing, and pruning dates across your collection
          </p>
        </div>

        {/* Month Navigator */}
        <div className="flex items-center gap-2">
          <button
            onClick={goToToday}
            className="px-3 py-1.5 rounded-full border border-[#ded8cc] dark:border-[#2a342d] hover:border-[#2d5a3f] text-xs font-medium transition-colors cursor-pointer"
          >
            Today
          </button>
          
          <div className="flex items-center border border-[#ded8cc] dark:border-[#2a342d] rounded-full p-0.5">
            <button
              onClick={prevMonth}
              className="p-1.5 rounded-full hover:bg-[#faf8f5] dark:hover:bg-[#202722] transition-colors cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <span className="px-3.5 text-xs font-semibold min-w-[130px] text-center">
              {monthNames[month]} {year}
            </span>
            <button
              onClick={nextMonth}
              className="p-1.5 rounded-full hover:bg-[#faf8f5] dark:hover:bg-[#202722] transition-colors cursor-pointer"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Main Grid: Calendar Grid + Day Details Panel */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        
        {/* Calendar Grid (8 Cols) */}
        <div className={`lg:col-span-8 p-3 sm:p-6 rounded-2xl border ${
          isDarkMode ? 'border-[#263128] bg-[#161c18]' : 'border-[#e8e4dc] bg-white'
        } space-y-3 sm:space-y-4 shadow-xs`}>
          
          {/* Day of week headers */}
          <div className="grid grid-cols-7 gap-1 text-center text-[11px] sm:text-xs font-medium text-[#736c5f] dark:text-[#9ea39a] pb-2 border-b border-[#eee9df] dark:border-[#232a25]">
            <span>Sun</span>
            <span>Mon</span>
            <span>Tue</span>
            <span>Wed</span>
            <span>Thu</span>
            <span>Fri</span>
            <span>Sat</span>
          </div>

          {/* Days */}
          <div className="grid grid-cols-7 gap-1 sm:gap-1.5">
            {Array.from({ length: startingDayOfWeek }).map((_, i) => (
              <div key={`empty-${i}`} className="h-14 sm:h-20 rounded-xl bg-transparent"></div>
            ))}

            {Array.from({ length: totalDaysInMonth }).map((_, i) => {
              const dayNum = i + 1;
              const cellDate = new Date(year, month, dayNum);
              const isToday = isSameDay(cellDate, new Date());
              const isSelected = selectedDayDate && isSameDay(cellDate, selectedDayDate);

              const dayEvents = scheduledEvents.filter(ev => isSameDay(ev.dueDate, cellDate));

              return (
                <div
                  key={dayNum}
                  onClick={() => {
                    playGentleTap();
                    setSelectedDayDate(cellDate);
                  }}
                  className={`h-14 sm:h-20 p-1 sm:p-2 rounded-xl border transition-all cursor-pointer flex flex-col justify-between ${
                    isSelected
                      ? 'border-[#2d5a3f] bg-[#2d5a3f]/10 shadow-xs ring-1 ring-[#2d5a3f]'
                      : isToday
                        ? 'border-[#2d5a3f] bg-[#f4f8f5] dark:bg-[#1c241e]'
                        : 'border-[#eee9df] dark:border-[#232a25] hover:border-[#2d5a3f] bg-[#faf8f5] dark:bg-[#121614]'
                  }`}
                >
                  <div className="flex items-center justify-between text-xs">
                    <span className={`w-4 h-4 sm:w-5 sm:h-5 text-[10px] sm:text-xs rounded-full flex items-center justify-center font-medium ${
                      isToday 
                        ? 'bg-[#2d5a3f] text-white font-bold' 
                        : isSelected ? 'text-[#2d5a3f] dark:text-[#74c69d] font-bold' : 'text-[#4d483f] dark:text-[#c2ccbf]'
                    }`}>
                      {dayNum}
                    </span>

                    {dayEvents.length > 0 && (
                      <span className="text-[9px] sm:text-[10px] text-[#2d5a3f] dark:text-[#74c69d] font-bold">
                        {dayEvents.length}
                      </span>
                    )}
                  </div>

                  {/* Activity dots */}
                  <div className="flex flex-wrap gap-0.5 sm:gap-1 mt-0.5 sm:mt-1 overflow-hidden">
                    {dayEvents.slice(0, 3).map((ev, idx) => (
                      <span
                        key={idx}
                        className={`w-1.5 h-1.5 rounded-full ${
                          ev.activity === 'water' ? 'bg-sky-500' :
                          ev.activity === 'fertilize' ? 'bg-amber-500' :
                          ev.activity === 'prune' ? 'bg-[#2d5a3f]' :
                          'bg-teal-500'
                        }`}
                        title={`${ev.plantName}: ${ev.activity}`}
                      ></span>
                    ))}
                    {dayEvents.length > 3 && (
                      <span className="text-[8px] sm:text-[9px] text-[#736c5f] leading-none">+{dayEvents.length - 3}</span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Activity Legend */}
          <div className="pt-3 border-t border-[#eee9df] dark:border-[#232a25] flex flex-wrap items-center gap-4 text-xs text-[#736c5f] dark:text-[#9ea39a]">
            <span className="font-semibold text-[#1a3324] dark:text-[#faf8f5]">Activity Legend:</span>
            <div className="flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-sky-500"></span>
              <span>Watering</span>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-amber-500"></span>
              <span>Fertilizing</span>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-[#2d5a3f]"></span>
              <span>Pruning</span>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-teal-500"></span>
              <span>Misting</span>
            </div>
          </div>
        </div>

        {/* Selected Day Panel (4 Cols) */}
        <div className={`lg:col-span-4 p-5 sm:p-6 rounded-2xl border ${
          isDarkMode ? 'border-[#263128] bg-[#161c18]' : 'border-[#e8e4dc] bg-white'
        } flex flex-col justify-between shadow-xs`}>
          <div>
            <div className="flex items-center justify-between pb-3 border-b border-[#eee9df] dark:border-[#232a25]">
              <div>
                <span className="text-xs text-[#736c5f] dark:text-[#9ea39a]">Scheduled for</span>
                <h3 className="font-serif text-lg font-bold text-[#1a3324] dark:text-[#faf8f5]">
                  {selectedDayDate ? selectedDayDate.toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' }) : 'Select Date'}
                </h3>
              </div>

              {isSameDay(selectedDayDate, new Date()) && (
                <span className="px-2.5 py-0.5 bg-[#2d5a3f]/10 text-[#2d5a3f] dark:text-[#74c69d] font-semibold text-xs rounded-full">
                  Today
                </span>
              )}
            </div>

            {/* List of events for selected day */}
            <div className="mt-4 space-y-2.5 max-h-96 overflow-y-auto pr-1">
              {selectedDayEvents.length === 0 ? (
                <div className="p-8 text-center text-[#736c5f] rounded-xl bg-[#faf8f5] dark:bg-[#121614]">
                  <p className="text-xs font-medium">No actions scheduled for this day</p>
                  <p className="text-[11px] text-[#878071] mt-0.5">Enjoy your peaceful garden.</p>
                </div>
              ) : (
                selectedDayEvents.map((ev, i) => {
                  const activityInfo = CARE_ACTIVITY_TYPES[ev.activity] || { name: ev.activity, verb: 'Mark Done' };
                  return (
                    <div
                      key={i}
                      className="p-3 rounded-xl border border-[#eee9df] dark:border-[#232a25] bg-[#faf8f5] dark:bg-[#121614] flex items-center justify-between gap-3 text-xs"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <img
                          src={resolvePlantImageUrl(ev.plantImage)}
                          onError={handlePlantImageError}
                          alt={ev.plantName}
                          className="w-10 h-10 rounded-lg object-cover border border-[#2d5a3f]/20 shrink-0"
                        />
                        <div className="min-w-0">
                          <p className="font-serif font-bold text-[#1a3324] dark:text-[#faf8f5] truncate">{ev.plantName}</p>
                          <p className="text-[11px] text-[#736c5f] truncate">{ev.room}</p>
                          <span className="text-[11px] font-semibold text-[#2d5a3f] dark:text-[#74c69d] capitalize block mt-0.5">
                            {activityInfo.name}
                          </span>
                        </div>
                      </div>

                      <button
                        onClick={() => onCompleteTask(ev.plantId, ev.activity)}
                        className="px-3 py-1.5 bg-[#2d5a3f] text-[#faf8f5] hover:bg-[#234731] font-semibold text-xs rounded-lg shadow-xs transition-colors cursor-pointer shrink-0"
                      >
                        Done
                      </button>
                    </div>
                  );
                })
              )}
            </div>
          </div>

          <div className="mt-4 pt-3 border-t border-[#eee9df] dark:border-[#232a25] text-xs text-[#736c5f] text-center font-serif italic">
            Chène Botanical Care Scheduler
          </div>
        </div>

      </div>

    </div>
  );
}
