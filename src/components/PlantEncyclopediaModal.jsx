import React, { useState, useMemo } from 'react';
import { 
  X, 
  Search, 
  BookOpen, 
  Plus, 
  Droplets, 
  Zap, 
  Scissors, 
  ShieldCheck, 
  ShieldAlert, 
  ArrowRight 
} from 'lucide-react';
import { PLANT_SPECIES_LIBRARY } from '../data/plantCareEncyclopedia';
import { playWaterSound, playGentleTap } from '../utils/audioUtils';
import { resolvePlantImageUrl, handlePlantImageError } from '../utils/imageUtils';

export default function PlantEncyclopediaModal({
  isOpen,
  onClose,
  onAddFromEncyclopedia
}) {
  const [search, setSearch] = useState('');
  const [filterDifficulty, setFilterDifficulty] = useState('all');
  const [onlyPetSafe, setOnlyPetSafe] = useState(false);

  const filteredSpecies = useMemo(() => {
    return PLANT_SPECIES_LIBRARY.filter(sp => {
      if (search) {
        const q = search.toLowerCase();
        const matchName = sp.commonName.toLowerCase().includes(q);
        const matchSci = sp.scientificName.toLowerCase().includes(q);
        const matchCat = sp.category.toLowerCase().includes(q);
        if (!matchName && !matchSci && !matchCat) return false;
      }

      if (filterDifficulty !== 'all' && sp.difficulty !== filterDifficulty) {
        return false;
      }

      if (onlyPetSafe && !sp.petSafe) {
        return false;
      }

      return true;
    });
  }, [search, filterDifficulty, onlyPetSafe]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs font-sans animate-in fade-in duration-200">
      <div 
        className="bg-white dark:bg-[#18201a] border border-[#e8e4dc] dark:border-[#2a342d] rounded-3xl w-full max-w-4xl max-h-[90vh] overflow-y-auto shadow-2xl text-[#242622] dark:text-[#faf8f5] flex flex-col relative"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="p-5 sm:p-6 border-b border-[#eee9df] dark:border-[#263128] flex items-center justify-between sticky top-0 bg-white/95 dark:bg-[#18201a]/95 backdrop-blur-md z-10">
          <div>
            <h2 className="text-xl sm:text-2xl font-serif font-bold text-[#1a3324] dark:text-[#faf8f5]">
              Plant Species Library & Encyclopedia
            </h2>
            <p className="text-xs text-[#736c5f] dark:text-[#9ea39a] mt-0.5">
              Explore houseplant profiles and add pre-configured care reminders to your collection in 1 click
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-full border border-[#ded8cc] dark:border-[#2a342d] hover:border-[#2d5a3f] text-[#736c5f] hover:text-[#1a3324] transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Filter Bar */}
        <div className="p-4 bg-[#faf8f5] dark:bg-[#141816] border-b border-[#eee9df] dark:border-[#263128] flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 text-xs">
          
          <div className="relative flex-1 max-w-sm">
            <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-[#9a9488]" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search Monstera, Pothos, Fern..."
              className="w-full pl-9 pr-3.5 py-2 rounded-full border border-[#ded8cc] dark:border-[#2a342d] bg-white dark:bg-[#18201a] text-xs focus:outline-none focus:border-[#2d5a3f]"
            />
          </div>

          <div className="flex items-center gap-3 flex-wrap">
            <select
              value={filterDifficulty}
              onChange={(e) => {
                playGentleTap();
                setFilterDifficulty(e.target.value);
              }}
              className="rounded-full border border-[#ded8cc] dark:border-[#2a342d] bg-white dark:bg-[#18201a] px-3.5 py-1.5 text-xs cursor-pointer focus:outline-none"
            >
              <option value="all">All Difficulties</option>
              <option value="Very Easy">Very Easy</option>
              <option value="Easy">Easy</option>
              <option value="Moderate">Moderate</option>
            </select>

            <label className="flex items-center gap-2 cursor-pointer select-none text-xs font-medium">
              <input
                type="checkbox"
                checked={onlyPetSafe}
                onChange={(e) => setOnlyPetSafe(e.target.checked)}
                className="accent-[#2d5a3f] rounded cursor-pointer"
              />
              <span>🐾 Pet Friendly Only</span>
            </label>
          </div>

        </div>

        {/* Species Cards Grid */}
        <div className="p-6 grid grid-cols-1 md:grid-cols-2 gap-4 flex-1">
          {filteredSpecies.map(sp => (
            <div
              key={sp.id}
              className="p-4 rounded-2xl border border-[#eee9df] dark:border-[#263128] hover:border-[#2d5a3f] bg-white dark:bg-[#161c18] transition-all flex flex-col justify-between gap-3 group"
            >
              <div className="flex items-start gap-3.5">
                <img
                  src={resolvePlantImageUrl(sp.imageUrl)}
                  onError={handlePlantImageError}
                  alt={sp.commonName}
                  className="w-20 h-20 rounded-xl object-cover border border-[#2d5a3f]/20 shrink-0 group-hover:scale-105 transition-transform"
                />

                <div className="min-w-0 flex-1">
                  <div className="flex items-start justify-between gap-1">
                    <div>
                      <h4 className="font-serif font-bold text-base text-[#1a3324] dark:text-[#faf8f5] group-hover:underline truncate">
                        {sp.commonName}
                      </h4>
                      <p className="text-xs text-[#736c5f] italic font-serif truncate">{sp.scientificName}</p>
                    </div>

                    <span className="text-[11px] font-medium px-2 py-0.5 rounded-full bg-[#f4f8f5] dark:bg-[#18241b] text-[#2d5a3f] dark:text-[#74c69d] shrink-0">
                      {sp.difficulty}
                    </span>
                  </div>

                  <p className="text-xs text-[#524c41] dark:text-[#9ea39a] mt-2 line-clamp-2 leading-relaxed">
                    {sp.description}
                  </p>
                </div>
              </div>

              {/* Intervals summary pills */}
              <div className="pt-2 border-t border-[#eee9df] dark:border-[#263128] flex items-center justify-between gap-2 text-xs">
                <div className="flex items-center gap-2 text-xs text-[#736c5f] font-medium">
                  <span className="text-sky-700 dark:text-sky-400 flex items-center gap-0.5">
                    <Droplets className="w-3 h-3" /> Every {sp.waterIntervalDays}d
                  </span>
                  <span>•</span>
                  <span className="text-amber-700 dark:text-amber-400 flex items-center gap-0.5">
                    <Zap className="w-3 h-3" /> Feed {sp.fertilizeIntervalDays}d
                  </span>
                </div>

                <button
                  onClick={() => {
                    playWaterSound();
                    onAddFromEncyclopedia(sp);
                    onClose();
                  }}
                  className="flex items-center gap-1 px-3 py-1.5 bg-[#2d5a3f] hover:bg-[#234731] text-[#faf8f5] font-semibold text-xs rounded-lg shadow-xs transition-all cursor-pointer shrink-0"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add Plant</span>
                </button>
              </div>

            </div>
          ))}
        </div>

      </div>
    </div>
  );
}
