import React, { useState, useMemo } from 'react';
import { 
  Filter, 
  Sprout, 
  Plus, 
  MapPin, 
  ArrowRight 
} from 'lucide-react';
import PlantCard from './PlantCard';
import { playGentleTap } from '../utils/audioUtils';

export default function PlantGrid({
  plants,
  searchQuery,
  isWinterMode,
  statusFilter,
  setStatusFilter,
  onCompleteTask,
  onSnoozeTask,
  onOpenDetails,
  onEditPlant,
  onDeletePlant,
  onOpenAddModal,
  isDarkMode
}) {
  const [selectedRoom, setSelectedRoom] = useState('all');
  const [selectedHealth, setSelectedHealth] = useState('all');

  const rooms = useMemo(() => {
    const set = new Set();
    plants.forEach(p => {
      if (p.room) set.add(p.room);
    });
    return Array.from(set);
  }, [plants]);

  const filteredPlants = useMemo(() => {
    return plants.filter(plant => {
      if (searchQuery) {
        const q = searchQuery.toLowerCase();
        const matchName = plant.name?.toLowerCase().includes(q);
        const matchSpecies = plant.species?.toLowerCase().includes(q);
        const matchRoom = plant.room?.toLowerCase().includes(q);
        if (!matchName && !matchSpecies && !matchRoom) return false;
      }

      if (selectedRoom !== 'all' && plant.room !== selectedRoom) {
        return false;
      }

      if (selectedHealth !== 'all' && plant.health !== selectedHealth) {
        return false;
      }

      return true;
    });
  }, [plants, searchQuery, selectedRoom, selectedHealth]);

  return (
    <div className="space-y-6 font-sans">
      
      {/* Apple Liquid Glass Filter Bar */}
      <div className="p-3.5 sm:p-4 rounded-[24px] apple-glass flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
        
        {/* Room Filter Pills */}
        <div className="flex items-center gap-1.5 overflow-x-auto text-xs pb-1 md:pb-0">
          <span className="text-[#6e675b] dark:text-[#9ea39a] font-medium shrink-0 mr-1 flex items-center gap-1">
            <MapPin className="w-3.5 h-3.5" /> Room:
          </span>
          
          <button
            onClick={() => {
              playGentleTap();
              setSelectedRoom('all');
            }}
            className={`px-3.5 py-1.5 rounded-full font-medium shrink-0 transition-all cursor-pointer ${
              selectedRoom === 'all'
                ? 'apple-btn-primary'
                : 'apple-glass-subtle text-[#5b5549] dark:text-[#a8b3aa] hover:scale-[1.02]'
            }`}
          >
            All Plants ({plants.length})
          </button>

          {rooms.map(room => {
            const count = plants.filter(p => p.room === room).length;
            return (
              <button
                key={room}
                onClick={() => {
                  playGentleTap();
                  setSelectedRoom(room);
                }}
                className={`px-3.5 py-1.5 rounded-full font-medium shrink-0 transition-all cursor-pointer ${
                  selectedRoom === room
                    ? 'apple-btn-primary'
                    : 'apple-glass-subtle text-[#5b5549] dark:text-[#a8b3aa] hover:scale-[1.02]'
                }`}
              >
                {room} ({count})
              </button>
            );
          })}
        </div>

        {/* Health Filter Dropdown */}
        <div className="flex items-center gap-2 shrink-0">
          <select
            value={selectedHealth}
            onChange={(e) => {
              playGentleTap();
              setSelectedHealth(e.target.value);
            }}
            className="rounded-full apple-glass-subtle px-3.5 py-1.5 text-xs text-[#1f2421] dark:text-[#e8ede9] focus:outline-none focus:ring-2 focus:ring-[#2d5a3f]/30 cursor-pointer"
          >
            <option value="all">Health: All Statuses</option>
            <option value="Thriving">Thriving (Vigorous)</option>
            <option value="Healthy">Healthy (Normal)</option>
            <option value="Needs Attention">Needs Attention</option>
          </select>
        </div>

      </div>

      {/* Grid of Specimen Cards */}
      {filteredPlants.length === 0 ? (
        <div className={`p-12 text-center rounded-3xl border ${
          isDarkMode ? 'border-[#263128] bg-[#161c18]' : 'border-[#e8e4dc] bg-white'
        }`}>
          <div className="w-12 h-12 rounded-full bg-[#2d5a3f]/10 text-[#2d5a3f] dark:text-[#74c69d] flex items-center justify-center mx-auto mb-3">
            <Sprout className="w-6 h-6" />
          </div>
          <h3 className="text-lg font-serif font-bold text-[#1a3324] dark:text-[#faf8f5]">
            No plants found
          </h3>
          <p className="text-xs text-[#736c5f] dark:text-[#9ea39a] mt-1 max-w-sm mx-auto">
            Try resetting your active filters or add a new plant to your collection.
          </p>

          <div className="mt-4 flex items-center justify-center gap-3">
            <button
              onClick={() => {
                playGentleTap();
                setSelectedRoom('all');
                setSelectedHealth('all');
              }}
              className="px-4 py-2 rounded-xl border border-[#ded8cc] dark:border-[#2a342d] text-xs font-medium cursor-pointer hover:border-[#2d5a3f]"
            >
              Reset Filters
            </button>
            <button
              onClick={() => {
                playGentleTap();
                onOpenAddModal();
              }}
              className="px-4 py-2 bg-[#2d5a3f] hover:bg-[#234731] text-[#faf8f5] text-xs font-semibold rounded-xl shadow-xs flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Add a Plant</span>
            </button>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredPlants.map(plant => (
            <PlantCard
              key={plant.id}
              plant={plant}
              isWinterMode={isWinterMode}
              onCompleteTask={onCompleteTask}
              onSnoozeTask={onSnoozeTask}
              onOpenDetails={onOpenDetails}
              onEditPlant={onEditPlant}
              onDeletePlant={onDeletePlant}
              isDarkMode={isDarkMode}
            />
          ))}
        </div>
      )}

    </div>
  );
}
