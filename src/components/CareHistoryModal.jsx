import React, { useState, useMemo } from 'react';
import { 
  X, 
  History, 
  Droplets, 
  Zap, 
  Scissors, 
  CloudRain, 
  Sun, 
  RefreshCw, 
  Sparkles, 
  Trash2 
} from 'lucide-react';
import { CARE_ACTIVITY_TYPES } from '../data/plantCareEncyclopedia';
import { formatDateFull, formatTime } from '../utils/dateUtils';
import { playGentleTap } from '../utils/audioUtils';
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

export default function CareHistoryModal({
  isOpen,
  onClose,
  activityLogs,
  plants,
  onClearLogs
}) {
  const [filterPlant, setFilterPlant] = useState('all');
  const [filterActivity, setFilterActivity] = useState('all');

  const filteredLogs = useMemo(() => {
    return activityLogs.filter(log => {
      if (filterPlant !== 'all' && log.plantId !== filterPlant) return false;
      if (filterActivity !== 'all' && log.activity !== filterActivity) return false;
      return true;
    }).sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));
  }, [activityLogs, filterPlant, filterActivity]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs font-sans animate-in fade-in duration-200">
      <div 
        className="bg-white dark:bg-[#18201a] border border-[#e8e4dc] dark:border-[#2a342d] rounded-3xl w-full max-w-2xl max-h-[85vh] overflow-y-auto shadow-2xl text-[#242622] dark:text-[#faf8f5] flex flex-col relative"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="p-5 sm:p-6 border-b border-[#eee9df] dark:border-[#263128] flex items-center justify-between sticky top-0 bg-white/95 dark:bg-[#18201a]/95 backdrop-blur-md z-10">
          <div>
            <h2 className="text-xl sm:text-2xl font-serif font-bold text-[#1a3324] dark:text-[#faf8f5]">
              Care Activity Logbook
            </h2>
            <p className="text-xs text-[#736c5f] dark:text-[#9ea39a] mt-0.5">
              Complete chronological record of all watering, fertilizing, and pruning
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-full border border-[#ded8cc] dark:border-[#2a342d] hover:border-[#2d5a3f] text-[#736c5f] hover:text-[#1a3324] transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Filter Toolbar */}
        <div className="p-4 bg-[#faf8f5] dark:bg-[#141816] border-b border-[#eee9df] dark:border-[#263128] flex items-center justify-between gap-3 text-xs flex-wrap">
          <div className="flex items-center gap-2 flex-wrap">
            <select
              value={filterPlant}
              onChange={(e) => {
                playGentleTap();
                setFilterPlant(e.target.value);
              }}
              className="rounded-full border border-[#ded8cc] dark:border-[#2a342d] bg-white dark:bg-[#18201a] px-3.5 py-1.5 cursor-pointer text-xs focus:outline-none"
            >
              <option value="all">All Plants ({plants.length})</option>
              {plants.map(p => (
                <option key={p.id} value={p.id}>{p.name} ({p.species})</option>
              ))}
            </select>

            <select
              value={filterActivity}
              onChange={(e) => {
                playGentleTap();
                setFilterActivity(e.target.value);
              }}
              className="rounded-full border border-[#ded8cc] dark:border-[#2a342d] bg-white dark:bg-[#18201a] px-3.5 py-1.5 cursor-pointer text-xs focus:outline-none"
            >
              <option value="all">All Activities</option>
              <option value="water">💧 Watering</option>
              <option value="fertilize">⚡ Fertilizing</option>
              <option value="prune">✂️ Pruning</option>
              <option value="mist">🌫️ Misting</option>
              <option value="rotate">☀️ Sunlight Rotation</option>
              <option value="repot">🪴 Repotting</option>
            </select>
          </div>

          {activityLogs.length > 0 && onClearLogs && (
            <button
              onClick={() => {
                if (confirm('Clear entire care history log?')) {
                  onClearLogs();
                }
              }}
              className="flex items-center gap-1 text-xs font-medium text-[#736c5f] hover:text-rose-600 transition-colors cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Clear History</span>
            </button>
          )}
        </div>

        {/* Log Entries */}
        <div className="p-6 space-y-3 flex-1 overflow-y-auto text-xs">
          {filteredLogs.length === 0 ? (
            <div className="p-8 text-center text-[#736c5f] rounded-2xl border border-dashed border-[#ded8cc] dark:border-[#2a342d]">
              <p className="text-xs font-medium">No activity records match your filter criteria.</p>
            </div>
          ) : (
            filteredLogs.map(log => {
              const plant = plants.find(p => p.id === log.plantId);
              const Icon = iconMap[log.activity] || Droplets;
              const activityInfo = CARE_ACTIVITY_TYPES[log.activity] || { name: log.activity };

              return (
                <div
                  key={log.id}
                  className="p-3.5 rounded-2xl border border-[#eee9df] dark:border-[#263128] bg-white dark:bg-[#161c18] flex items-center justify-between gap-3 text-xs"
                >
                  <div className="flex items-center gap-3.5 min-w-0">
                    {plant?.imageUrl ? (
                      <img
                        src={resolvePlantImageUrl(plant.imageUrl)}
                        onError={handlePlantImageError}
                        alt={log.plantName}
                        className="w-10 h-10 rounded-xl object-cover border border-[#2d5a3f]/20 shrink-0"
                      />
                    ) : (
                      <div className="w-10 h-10 rounded-xl bg-[#2d5a3f]/10 text-[#2d5a3f] flex items-center justify-center shrink-0">
                        <Icon className="w-4 h-4" />
                      </div>
                    )}

                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-serif font-bold text-sm text-[#1a3324] dark:text-[#faf8f5] truncate">
                          {log.plantName}
                        </span>
                        <span className="px-2 py-0.5 bg-[#2d5a3f]/10 text-[#2d5a3f] dark:text-[#74c69d] text-[11px] font-semibold rounded-full capitalize">
                          {activityInfo.name}
                        </span>
                      </div>

                      {log.notes && (
                        <p className="text-xs text-[#736c5f] dark:text-[#9ea39a] mt-0.5">{log.notes}</p>
                      )}
                    </div>
                  </div>

                  <div className="text-right shrink-0">
                    <span className="text-xs text-[#1a3324] dark:text-[#faf8f5] block font-medium">
                      {formatDateFull(log.timestamp)}
                    </span>
                    <span className="text-[11px] text-[#736c5f] block">
                      {formatTime(log.timestamp)}
                    </span>
                  </div>
                </div>
              );
            })
          )}
        </div>

      </div>
    </div>
  );
}
