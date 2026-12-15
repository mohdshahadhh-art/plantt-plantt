import React, { useState } from 'react';
import { 
  Bell, 
  Check, 
  Clock, 
  CheckCheck, 
  Droplets, 
  Zap, 
  Scissors, 
  CloudRain, 
  Sun, 
  RefreshCw,
  Sparkles
} from 'lucide-react';
import { CARE_ACTIVITY_TYPES } from '../data/plantCareEncyclopedia';
import { getNotificationPermission, requestNotificationPermission, sendTestNotification } from '../utils/notificationManager';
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

export default function NotificationDropdown({ 
  tasks, 
  onClose, 
  onCompleteTask, 
  onSnoozeTask, 
  onCompleteAllDue 
}) {
  const [permission, setPermission] = useState(getNotificationPermission());
  const [testResult, setTestResult] = useState(null);
  const [snoozeMenuOpenFor, setSnoozeMenuOpenFor] = useState(null);

  const dueTasks = tasks.filter(t => t.status === 'overdue' || t.status === 'due-today');

  const handleRequestPermission = async () => {
    playGentleTap();
    const result = await requestNotificationPermission();
    setPermission(result);
  };

  const handleTestAlert = async () => {
    playWaterSound();
    const res = await sendTestNotification();
    setTestResult(res.reason);
    setTimeout(() => setTestResult(null), 4000);
  };

  return (
    <div className="fixed inset-x-3 top-18 sm:absolute sm:inset-auto sm:right-0 sm:top-full sm:mt-2 sm:w-96 max-w-[calc(100vw-1.5rem)] bg-white dark:bg-[#18201a] border border-[#e8e4dc] dark:border-[#2d3a30] rounded-2xl shadow-2xl z-50 overflow-hidden text-[#242622] dark:text-[#faf8f5] font-sans">
      
      {/* Header */}
      <div className="p-4 border-b border-[#eee9df] dark:border-[#263128] bg-[#faf8f5] dark:bg-[#141816] flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-full bg-[#2d5a3f]/10 text-[#2d5a3f] dark:text-[#74c69d] flex items-center justify-center">
            <Bell className="w-4 h-4" />
          </div>
          <div>
            <h3 className="font-serif font-bold text-base text-[#1a3324] dark:text-[#faf8f5] leading-tight">
              Care Reminders
            </h3>
            <p className="text-xs text-[#736c5f] dark:text-[#9ea39a]">
              {dueTasks.length === 0 ? 'All plants are healthy and hydrated' : `${dueTasks.length} tasks ready for care`}
            </p>
          </div>
        </div>

        {dueTasks.length > 0 && onCompleteAllDue && (
          <button
            onClick={() => {
              playWaterSound();
              onCompleteAllDue();
            }}
            className="flex items-center gap-1 px-3 py-1 bg-[#2d5a3f] text-[#faf8f5] text-xs font-semibold rounded-full hover:bg-[#234731] transition-colors cursor-pointer"
            title="Mark all due tasks as completed"
          >
            <CheckCheck className="w-3.5 h-3.5" />
            <span>Mark All Done</span>
          </button>
        )}
      </div>

      {/* Permission banner */}
      <div className="px-4 py-2.5 bg-[#f4f8f5] dark:bg-[#121614] border-b border-[#eee9df] dark:border-[#263128] flex items-center justify-between text-xs">
        <div className="flex items-center gap-2">
          <span className="w-2 h-2 rounded-full bg-[#2d5a3f]"></span>
          <span className="text-[#635d51] dark:text-[#9ea39a]">Desktop alerts:</span>
          <strong className="text-[#1a3324] dark:text-[#74c69d] capitalize font-semibold">{permission}</strong>
        </div>

        <div className="flex items-center gap-2">
          {permission !== 'granted' ? (
            <button
              onClick={handleRequestPermission}
              className="px-2.5 py-0.5 bg-[#2d5a3f] text-white font-medium text-[11px] rounded-full cursor-pointer"
            >
              Enable
            </button>
          ) : (
            <button
              onClick={handleTestAlert}
              className="px-2 py-0.5 border border-[#ded8cc] dark:border-[#2a342d] hover:border-[#2d5a3f] text-[11px] font-medium text-[#635d51] dark:text-[#9ea39a] rounded-full cursor-pointer"
            >
              Test Notification
            </button>
          )}
        </div>
      </div>

      {testResult && (
        <div className="px-4 py-1.5 bg-[#2d5a3f]/10 text-[#2d5a3f] dark:text-[#74c69d] text-xs font-medium border-b border-[#2d5a3f]/20">
          ✓ {testResult}
        </div>
      )}

      {/* List of Tasks */}
      <div className="max-h-80 overflow-y-auto divide-y divide-[#eee9df] dark:divide-[#263128]">
        {dueTasks.length === 0 ? (
          <div className="p-8 text-center text-[#736c5f]">
            <div className="w-10 h-10 rounded-full bg-[#2d5a3f]/10 text-[#2d5a3f] flex items-center justify-center mx-auto mb-2 font-serif text-lg font-bold">
              ✓
            </div>
            <p className="text-sm font-serif font-bold text-[#1a3324] dark:text-[#faf8f5]">
              No pending reminders
            </p>
            <p className="text-xs text-[#878071] mt-0.5">
              Your plants are well cared for today.
            </p>
          </div>
        ) : (
          dueTasks.map((task) => {
            const Icon = iconMap[task.activity] || Droplets;
            const activityInfo = CARE_ACTIVITY_TYPES[task.activity] || { name: task.activity, verb: 'Done' };
            const isOverdue = task.status === 'overdue';
            const taskId = `${task.plantId}-${task.activity}`;
            const isSnoozing = snoozeMenuOpenFor === taskId;

            return (
              <div 
                key={taskId} 
                className={`p-3.5 flex items-start gap-3 transition-colors ${
                  isOverdue ? 'bg-[#fff8f5] dark:bg-[#201712]' : 'hover:bg-[#faf8f5] dark:hover:bg-[#1a201c]'
                }`}
              >
                <img
                  src={resolvePlantImageUrl(task.plantImage)}
                  onError={handlePlantImageError}
                  alt={task.plantName}
                  className="w-10 h-10 rounded-lg object-cover border border-[#2d5a3f]/20 shrink-0"
                />

                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="font-serif font-bold text-sm text-[#1a3324] dark:text-[#faf8f5] truncate max-w-[140px]">
                      {task.plantName}
                    </span>
                    <span className="text-xs text-[#736c5f] dark:text-[#9ea39a]">• {task.room}</span>
                  </div>

                  <div className="flex items-center gap-2 mt-1">
                    <span className={`inline-flex items-center gap-1 px-2 py-0.2 rounded-full text-[11px] font-medium ${
                      task.activity === 'water' ? 'bg-sky-50 dark:bg-sky-950 text-sky-700' :
                      task.activity === 'prune' ? 'bg-[#2d5a3f]/10 text-[#2d5a3f]' :
                      task.activity === 'fertilize' ? 'bg-amber-50 dark:bg-amber-950 text-amber-700' :
                      'bg-teal-50 dark:bg-teal-950 text-teal-700'
                    }`}>
                      <Icon className="w-2.5 h-2.5" />
                      {activityInfo.name}
                    </span>

                    <span className={`text-xs font-medium ${
                      isOverdue ? 'text-[#c2410c] font-semibold' : 'text-[#2d5a3f] dark:text-[#74c69d]'
                    }`}>
                      {task.urgencyText}
                    </span>
                  </div>
                </div>

                {/* Actions */}
                <div className="flex items-center gap-1 shrink-0 relative">
                  <button
                    onClick={() => onCompleteTask(task.plantId, task.activity)}
                    className="p-1.5 rounded-lg bg-[#2d5a3f] text-[#faf8f5] hover:bg-[#234731] transition-colors cursor-pointer"
                    title={`Mark ${activityInfo.name} done`}
                  >
                    <Check className="w-3.5 h-3.5" />
                  </button>

                  <button
                    onClick={() => {
                      playGentleTap();
                      setSnoozeMenuOpenFor(isSnoozing ? null : taskId);
                    }}
                    className="p-1.5 rounded-lg border border-[#ded8cc] dark:border-[#2a342d] text-[#736c5f] hover:text-[#2d5a3f] transition-colors cursor-pointer"
                    title="Snooze"
                  >
                    <Clock className="w-3.5 h-3.5" />
                  </button>

                  {/* Snooze options */}
                  {isSnoozing && (
                    <div className="absolute right-0 top-9 w-36 bg-white dark:bg-[#1a201c] border border-[#ded8cc] dark:border-[#2d3a30] rounded-xl shadow-xl py-1 text-xs z-30">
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
          })
        )}
      </div>

      {/* Footer */}
      <div className="p-3 bg-[#faf8f5] dark:bg-[#141816] border-t border-[#eee9df] dark:border-[#263128] text-center">
        <button
          onClick={onClose}
          className="text-xs font-medium text-[#736c5f] hover:text-[#1a3324] dark:hover:text-white transition-colors cursor-pointer"
        >
          Close panel
        </button>
      </div>

    </div>
  );
}
