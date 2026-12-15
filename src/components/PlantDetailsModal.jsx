import React, { useState } from 'react';
import { 
  X, 
  Droplets, 
  Zap, 
  Scissors, 
  CloudRain, 
  Sun, 
  RefreshCw, 
  AlertTriangle, 
  ShieldCheck, 
  ShieldAlert, 
  Edit3, 
  Trash2, 
  Calendar, 
  CheckCircle, 
  Info,
  Clock,
  Sparkles,
  Bell,
  Plus
} from 'lucide-react';
import { CARE_ACTIVITY_TYPES, PLANT_SPECIES_LIBRARY } from '../data/plantCareEncyclopedia';
import { calculateNextDueDate, evaluateTaskUrgency, formatDateFull } from '../utils/dateUtils';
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

export default function PlantDetailsModal({
  plant,
  isOpen,
  onClose,
  activityLogs = [],
  plantSchedules = [],
  preferences,
  isWinterMode = false,
  onCompleteTask,
  onCreateCustomReminder,
  onEditPlant,
  onDeletePlant
}) {
  const [customTitle, setCustomTitle] = useState('');
  const [customDate, setCustomDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [customTime, setCustomTime] = useState(preferences?.preferred_time || '09:00');
  const [customSavedMsg, setCustomSavedMsg] = useState('');

  if (!isOpen || !plant) return null;

  const customPlantSchedules = plantSchedules.filter((s) => s.is_custom);

  const handleAddPlantCustomReminder = async (e) => {
    e.preventDefault();
    if (!customTitle.trim() || !onCreateCustomReminder) return;
    const scheduledIso = new Date(`${customDate}T${customTime || '09:00'}:00`).toISOString();
    await onCreateCustomReminder({
      plantId: plant.id,
      plantName: plant.name,
      careType: 'custom',
      customLabel: customTitle.trim(),
      nextReminderAt: scheduledIso,
      frequency: 0
    });
    setCustomTitle('');
    setCustomSavedMsg('Custom reminder scheduled!');
    setTimeout(() => setCustomSavedMsg(''), 3000);
  };

  const matchedSpecies = PLANT_SPECIES_LIBRARY.find(
    s => s.commonName.toLowerCase() === plant.species.toLowerCase() ||
         s.scientificName.toLowerCase() === plant.species.toLowerCase()
  );

  const plantLogs = activityLogs.filter(log => log.plantId === plant.id);
  const activities = ['water', 'fertilize', 'prune', 'mist', 'rotate', 'repot'];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/45 backdrop-blur-md font-sans animate-in fade-in duration-200">
      <div 
        className="apple-glass-modal rounded-[28px] w-full max-w-2xl max-h-[92vh] overflow-y-auto text-[#1f2421] dark:text-[#faf8f5] flex flex-col relative"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Hero Banner */}
        <div className="relative h-64 w-full bg-[#f4f0e7] shrink-0 overflow-hidden">
          <img
            src={resolvePlantImageUrl(plant.imageUrl)}
            onError={handlePlantImageError}
            alt={plant.name}
            className="w-full h-full object-cover filter contrast-105"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/20 to-transparent"></div>

          {/* Close button */}
          <button
            onClick={onClose}
            className="absolute top-4 right-4 p-2 rounded-full bg-black/50 text-white hover:bg-black/75 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>

          {/* Top badges */}
          <div className="absolute top-4 left-4 flex items-center gap-2">
            <span className="px-3 py-1 bg-white/90 dark:bg-[#18201a]/90 backdrop-blur-md text-[#1a3324] dark:text-[#faf8f5] text-xs font-semibold rounded-full shadow-xs">
              {plant.health}
            </span>

            <span className={`px-3 py-1 text-xs font-medium rounded-full backdrop-blur-md flex items-center gap-1.5 shadow-xs ${
              plant.petSafe ? 'bg-black/60 text-[#8bbfa0]' : 'bg-black/60 text-[#fca5a5]'
            }`}>
              {plant.petSafe ? <ShieldCheck className="w-3.5 h-3.5" /> : <ShieldAlert className="w-3.5 h-3.5" />}
              <span>{plant.petSafe ? 'Pet Friendly' : 'Toxic to Pets'}</span>
            </span>
          </div>

          {/* Bottom Title */}
          <div className="absolute bottom-4 left-5 right-5 flex items-end justify-between text-white">
            <div>
              <h2 className="text-3xl font-serif font-bold tracking-tight leading-tight">{plant.name}</h2>
              <p className="text-sm text-white/90 italic font-serif">{plant.species}</p>
              <div className="flex items-center gap-2 mt-1 text-xs text-white/80">
                <span>📍 {plant.room}</span>
                <span>•</span>
                <span>🪴 {plant.potSize || 'Standard Planter'}</span>
                <span>•</span>
                <span>☀️ {plant.light}</span>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                onClick={() => {
                  playGentleTap();
                  onClose();
                  onEditPlant(plant);
                }}
                className="p-2 rounded-full bg-white/20 backdrop-blur-md hover:bg-white/30 text-white transition-colors cursor-pointer"
                title="Edit plant"
              >
                <Edit3 className="w-4 h-4" />
              </button>
              <button
                onClick={() => {
                  if (confirm(`Remove ${plant.name} from your collection?`)) {
                    onClose();
                    onDeletePlant(plant.id);
                  }
                }}
                className="p-2 rounded-full bg-rose-600/80 backdrop-blur-md hover:bg-rose-600 text-white transition-colors cursor-pointer"
                title="Delete plant"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>

        {/* Modal Body */}
        <div className="p-6 sm:p-8 space-y-6 flex-1 text-xs">
          
          {plant.notes && (
            <div className="p-4 rounded-2xl border border-[#eee9df] dark:border-[#263128] bg-[#faf8f5] dark:bg-[#141816]">
              <span className="font-semibold text-[#1a3324] dark:text-[#faf8f5] block text-xs mb-1">
                Care Notes:
              </span>
              <p className="leading-relaxed text-[#5a5448] dark:text-[#9ea39a]">{plant.notes}</p>
            </div>
          )}

          {/* Action Grid */}
          <div>
            <div className="flex items-center justify-between border-b pb-2 mb-3 border-[#eee9df] dark:border-[#263128]">
              <h3 className="font-serif font-bold text-base text-[#1a3324] dark:text-[#faf8f5] flex items-center gap-1.5">
                <Sparkles className="w-4 h-4 text-[#2d5a3f]" /> Care Schedules & Actions
              </h3>
              <span className="text-xs text-[#736c5f]">Tap any action to record care</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {activities.map((act) => {
                const interval = plant.intervals?.[act];
                if (!interval || interval <= 0) return null;

                const lastCare = plant.lastCare?.[act];
                const snoozedUntil = plant.snoozedUntil?.[act];
                const dueDate = calculateNextDueDate(lastCare, interval, act, isWinterMode, snoozedUntil);
                const urgency = evaluateTaskUrgency(dueDate);
                const Icon = iconMap[act] || Droplets;
                const activityInfo = CARE_ACTIVITY_TYPES[act] || { name: act, verb: 'Mark Done' };

                const isOverdue = urgency.status === 'overdue';
                const isDueToday = urgency.status === 'due-today';

                return (
                  <div
                    key={act}
                    className={`p-3.5 rounded-xl border flex items-center justify-between gap-3 ${
                      isOverdue
                        ? 'border-[#c2410c]/30 bg-[#fff9f5] dark:bg-[#201712]'
                        : isDueToday
                          ? 'border-[#2d5a3f]/30 bg-[#f4f8f5] dark:bg-[#18241b]'
                          : 'border-[#eee9df] dark:border-[#263128] bg-[#faf8f5] dark:bg-[#141816]'
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className={`p-2 rounded-lg shrink-0 ${
                        act === 'water' ? 'bg-sky-50 dark:bg-sky-950 text-sky-600' :
                        act === 'fertilize' ? 'bg-amber-50 dark:bg-amber-950 text-amber-600' :
                        act === 'prune' ? 'bg-[#2d5a3f]/10 text-[#2d5a3f]' :
                        'bg-teal-50 dark:bg-teal-950 text-teal-600'
                      }`}>
                        <Icon className="w-4 h-4" />
                      </div>

                      <div className="min-w-0">
                        <span className="font-semibold text-xs text-[#1a3324] dark:text-[#faf8f5] block capitalize">
                          {activityInfo.name}
                        </span>
                        <span className="text-[11px] text-[#736c5f] dark:text-[#9ea39a] block">
                          Every {interval} days • Last: {lastCare ? new Date(lastCare).toLocaleDateString() : 'Never'}
                        </span>
                        <span className={`text-[11px] font-medium ${
                          isOverdue ? 'text-[#c2410c] font-semibold' :
                          isDueToday ? 'text-[#2d5a3f] dark:text-[#74c69d] font-semibold' : 'text-[#736c5f]'
                        }`}>
                          {urgency.text}
                        </span>
                      </div>
                    </div>

                    <button
                      onClick={() => onCompleteTask(plant.id, act)}
                      className="px-3 py-1.5 bg-[#2d5a3f] text-[#faf8f5] hover:bg-[#234731] font-semibold text-xs rounded-lg shadow-xs transition-colors cursor-pointer shrink-0"
                    >
                      {activityInfo.verb}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Expert botanical tips if matched */}
          {matchedSpecies?.careTips && (
            <div className="p-4 rounded-2xl border border-[#2d5a3f]/20 bg-[#f4f8f5] dark:bg-[#121614] space-y-2">
              <h4 className="font-serif font-bold text-sm text-[#1a3324] dark:text-[#faf8f5] flex items-center gap-1.5">
                <Info className="w-4 h-4 text-[#2d5a3f]" /> Botanical Species Care Tips
              </h4>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs text-[#524c41] dark:text-[#9ea39a] pt-1">
                <div>
                  <span className="font-semibold text-sky-700 dark:text-sky-400 block">💧 Watering:</span>
                  <p className="mt-0.5">{matchedSpecies.careTips.watering}</p>
                </div>
                <div>
                  <span className="font-semibold text-amber-700 dark:text-amber-400 block">⚡ Fertilizing:</span>
                  <p className="mt-0.5">{matchedSpecies.careTips.fertilizing}</p>
                </div>
                <div>
                  <span className="font-semibold text-[#2d5a3f] dark:text-[#74c69d] block">✂️ Pruning:</span>
                  <p className="mt-0.5">{matchedSpecies.careTips.pruning}</p>
                </div>
                <div>
                  <span className="font-semibold text-teal-700 dark:text-teal-400 block">☀️ Sunlight & Air:</span>
                  <p className="mt-0.5">{matchedSpecies.careTips.sunlight}</p>
                </div>
              </div>
            </div>
          )}

          {/* Custom Plant Reminder Creator */}
          {onCreateCustomReminder && (
            <div className="p-4 rounded-2xl apple-glass-subtle space-y-2.5">
              <div className="flex items-center justify-between">
                <h4 className="font-serif font-bold text-sm text-[#1a3324] dark:text-[#faf8f5] flex items-center gap-1.5">
                  <Bell className="w-4 h-4 text-[#2d5a3f] dark:text-[#74c69d]" />
                  <span>Custom Reminder for {plant.name}</span>
                </h4>
                {customSavedMsg && (
                  <span className="text-[11px] font-semibold text-[#2d5a3f] dark:text-[#74c69d]">
                    ✓ {customSavedMsg}
                  </span>
                )}
              </div>

              <form onSubmit={handleAddPlantCustomReminder} className="flex flex-col sm:flex-row gap-2">
                <input
                  type="text"
                  required
                  value={customTitle}
                  onChange={(e) => setCustomTitle(e.target.value)}
                  placeholder="e.g. Check bottom roots or wipe leaves"
                  className="flex-1 p-2 rounded-xl apple-glass-subtle text-xs"
                />
                <input
                  type="date"
                  value={customDate}
                  onChange={(e) => setCustomDate(e.target.value)}
                  className="p-2 rounded-xl apple-glass-subtle text-xs"
                />
                <input
                  type="time"
                  value={customTime}
                  onChange={(e) => setCustomTime(e.target.value)}
                  className="p-2 rounded-xl apple-glass-subtle text-xs"
                />
                <button
                  type="submit"
                  className="px-3.5 py-2 rounded-xl apple-btn-primary text-xs font-semibold flex items-center justify-center gap-1 cursor-pointer shrink-0"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add</span>
                </button>
              </form>

              {customPlantSchedules.length > 0 && (
                <div className="space-y-1 pt-1">
                  {customPlantSchedules.map((cs) => (
                    <div key={cs.id} className="text-[11px] text-[#524c41] dark:text-[#9ea39a] flex items-center justify-between">
                      <span>• {cs.custom_label}</span>
                      <span>{new Date(cs.next_reminder_at).toLocaleString()}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Care History Log */}
          <div className="space-y-2 pt-2">
            <h4 className="font-serif font-bold text-sm text-[#1a3324] dark:text-[#faf8f5] flex items-center gap-1.5">
              <Clock className="w-4 h-4 text-[#2d5a3f]" /> Recent Activity History ({plantLogs.length})
            </h4>

            {plantLogs.length === 0 ? (
              <p className="text-xs text-[#736c5f] italic p-3 rounded-xl bg-[#faf8f5] dark:bg-[#141816]">
                No care activities logged yet for this plant. Tap any care button above to record your first action!
              </p>
            ) : (
              <div className="space-y-2 max-h-40 overflow-y-auto pr-1">
                {plantLogs.map(log => (
                  <div key={log.id} className="p-2.5 rounded-xl border border-[#eee9df] dark:border-[#263128] bg-[#faf8f5] dark:bg-[#141816] flex items-center justify-between text-xs">
                    <div className="flex items-center gap-2">
                      <span className="font-semibold capitalize text-[#1a3324] dark:text-[#faf8f5]">{log.activity} performed</span>
                      <span className="text-[#736c5f]">• {log.notes}</span>
                    </div>
                    <span className="text-[#878071] text-[11px]">{formatDateFull(log.timestamp)}</span>
                  </div>
                ))}
              </div>
            )}
          </div>

        </div>

      </div>
    </div>
  );
}
