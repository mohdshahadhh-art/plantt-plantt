import React, { useState } from 'react';
import { ArrowRight, Droplets, Leaf } from 'lucide-react';
import { playWaterSound, playSuccessSound } from '../utils/audioUtils';

export default function HeroTelemetry({ 
  onExploreWork, 
  onViewQueue, 
  urgentCount, 
  isDarkMode 
}) {
  const [hydrationLevel, setHydrationLevel] = useState(84);
  const [isWatering, setIsWatering] = useState(false);

  const handleTestWater = () => {
    playWaterSound();
    setIsWatering(true);
    setHydrationLevel(prev => Math.min(100, prev + 10));
    setTimeout(() => {
      setIsWatering(false);
      playSuccessSound();
    }, 600);
  };

  return (
    <section className="mb-10 font-sans">
      
      {/* Outer Card with Art Monograph Aesthetic */}
      <div className={`relative border ${
        isDarkMode ? 'border-[#263129] bg-[#161c18]' : 'border-[#e4ded2] bg-[#ffffff]'
      } rounded-3xl p-5 sm:p-10 shadow-lg relative overflow-hidden transition-colors`}>
        
        {/* Subtle architectural vertical lines */}
        <div className="absolute top-0 bottom-0 left-24 w-[1px] bg-[#2d5a3f]/10 pointer-events-none hidden md:block"></div>
        <div className="absolute top-0 bottom-0 right-28 w-[1px] bg-[#2d5a3f]/10 pointer-events-none hidden md:block"></div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 sm:gap-8 items-center relative z-10">
          
          {/* Left Column: Refined Editorial Typography */}
          <div className="lg:col-span-7 space-y-3.5 sm:space-y-4">
            
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#2d5a3f]/10 text-[#2d5a3f] dark:text-[#74c69d] text-xs font-medium">
              <Leaf className="w-3.5 h-3.5" />
              <span>Chène Botanical Atelier // Est. 2026</span>
            </div>

            {/* Editorial Heading */}
            <h1 className="text-3xl sm:text-5xl font-serif font-bold tracking-tight leading-tight text-[#1a3324] dark:text-[#faf8f5]">
              Living Botanical Art <br />
              <span className="italic font-light text-[#2d5a3f] dark:text-[#74c69d]">
                & Timely Plant Care
              </span>
            </h1>

            <p className="text-xs sm:text-sm text-[#5a5448] dark:text-[#9ea39a] max-w-lg leading-relaxed">
              Every houseplant has its own natural rhythm. Chène generates timely, gentle notifications for watering, fertilizing, misting, and pruning so your indoor sanctuary stays lush and vibrant.
            </p>

            {/* Action Buttons */}
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 sm:gap-3 pt-2 sm:pt-3">
              <button
                onClick={onExploreWork}
                className="px-5 py-3 bg-[#2d5a3f] hover:bg-[#234731] text-[#faf8f5] font-semibold text-xs rounded-xl shadow-sm transition-all flex items-center justify-center gap-2 cursor-pointer min-h-[44px]"
              >
                <span>View Plant Collection</span>
                <ArrowRight className="w-4 h-4" />
              </button>

              <button
                onClick={onViewQueue}
                className={`px-5 py-3 rounded-xl border font-semibold text-xs transition-all flex items-center justify-center gap-2 cursor-pointer min-h-[44px] ${
                  isDarkMode 
                    ? 'border-[#2c382f] hover:border-[#74c69d] text-[#e8e5dc] hover:bg-[#1b221d]' 
                    : 'border-[#ded8cc] hover:border-[#2d5a3f] text-[#2d5a3f] hover:bg-[#faf8f5]'
                }`}
              >
                <span>Care Schedule</span>
                <span className="px-2 py-0.5 rounded-full bg-[#2d5a3f]/10 text-[#2d5a3f] dark:text-[#74c69d] text-[11px] font-bold">
                  {urgentCount} Due Today
                </span>
              </button>
            </div>

          </div>

          {/* Right Column: Poster-Style Specimen Exhibition with Blossom & Stratified Jade Bars */}
          <div className="lg:col-span-5">
            
            <div className={`relative border ${
              isDarkMode ? 'border-[#28342c] bg-[#121614]' : 'border-[#e8e4dc] bg-[#faf8f5]'
            } rounded-2xl p-4 shadow-sm overflow-hidden group`}>
              
              {/* Top Label */}
              <div className="flex items-center justify-between text-xs mb-2.5 pb-2 border-b border-[#eee9df] dark:border-[#222b25]">
                <div className="flex items-center gap-2 font-medium text-[#1a3324] dark:text-[#74c69d]">
                  <span className="font-serif italic">Botanical Monograph</span>
                  <span className="text-[#a49f94] font-normal">| Flora Specimen 01</span>
                </div>
                <span className="text-[11px] font-japanese text-[#4e5e52] dark:text-[#889b8c]">
                  草木水景
                </span>
              </div>

              {/* Composition Window: Blossom Branch + Horizon + Jade Layered Strata */}
              <div className="relative h-64 w-full bg-[#faf8f5] dark:bg-[#141816] rounded-xl border border-[#ded8cc] dark:border-[#263128] overflow-hidden flex flex-col justify-between">
                
                {/* Vertical Japanese Side annotation */}
                <div className="absolute top-3 right-3 z-20 text-[11px] font-japanese text-[#4e5e52] dark:text-[#889b8c] vertical-text select-none opacity-80 leading-loose">
                  春花咲き誇る水脈循環
                </div>

                {/* Top Half: Blossom Branch and Garden Mound */}
                <div className="relative h-[55%] w-full overflow-hidden flex items-end justify-center">
                  <img
                    src="/plants/cherry-blossom.jpg"
                    onError={(e) => {
                      e.currentTarget.onerror = null;
                      e.currentTarget.src = '/plants/fallback-plant.svg';
                    }}
                    alt="Botanical Blossom Specimen"
                    className="w-full h-full object-cover filter contrast-105 opacity-90 group-hover:scale-102 transition-transform duration-700"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#1a3324]/50 via-transparent to-transparent"></div>

                  <div className="absolute top-2.5 left-2.5 bg-white/90 dark:bg-[#18201a]/90 backdrop-blur-md px-3 py-0.5 rounded-full border border-[#2d5a3f]/20 text-[10px] text-[#1a3324] dark:text-[#8bbfa0] shadow-xs">
                    Spring Flowering Active
                  </div>
                </div>

                {/* Horizon Line */}
                <div className="h-[1px] w-full bg-[#2d5a3f]/30 relative z-10 flex items-center justify-between px-3 text-[9px] text-[#2d5a3f] dark:text-[#74c69d]">
                  <span className="bg-[#faf8f5] dark:bg-[#141816] px-1.5 -translate-y-1/2 font-serif italic">Waterline Equilibrium</span>
                  <span className="bg-[#faf8f5] dark:bg-[#141816] px-1.5 -translate-y-1/2">Soil Moisture Strata</span>
                </div>

                {/* Bottom Half: Layered Emerald/Jade Strata + Suspended Kokedama Moss Ball */}
                <div className="relative h-[45%] w-full bg-[#f4f0e7] dark:bg-[#161c18] p-3 flex flex-col justify-between overflow-hidden">
                  
                  {/* Layered Jade Strata Bars from image */}
                  <div className="space-y-1.5 z-10 w-4/5 max-w-xs mx-auto">
                    <div className="h-2.5 rounded-full strata-bar-1 w-full flex items-center justify-between px-2 text-[8px] text-white font-medium">
                      <span>Topsoil</span>
                      <span>Hydrated {hydrationLevel}%</span>
                    </div>
                    <div className="h-2 rounded-full strata-bar-2 w-11/12"></div>
                    <div className="h-2 rounded-full strata-bar-3 w-4/5"></div>
                    <div className="h-1.5 rounded-full strata-bar-4 w-3/5"></div>
                  </div>

                  {/* Suspended Kokedama Moss Spheres on thin hairline wires */}
                  <div className="absolute bottom-2 left-10 flex flex-col items-center">
                    <div className="w-[1px] h-7 bg-[#2d5a3f]/40"></div>
                    <div className="w-5 h-5 rounded-full bg-[#2d5a3f] border border-[#659d79] shadow flex items-center justify-center text-[7px] text-[#faf8f5]">
                      苔
                    </div>
                  </div>

                  <div className="absolute bottom-3 right-12 flex flex-col items-center">
                    <div className="w-[1px] h-9 bg-[#2d5a3f]/40"></div>
                    <div className="w-6 h-6 rounded-full bg-[#1e3f2b] border border-[#659d79] shadow flex items-center justify-center text-[8px] text-[#faf8f5]">
                      玉
                    </div>
                  </div>

                  {/* Interactive Hydration Trigger */}
                  <div className="z-10 flex items-center justify-between pt-1 text-xs">
                    <button
                      onClick={handleTestWater}
                      className="px-3 py-1 bg-[#2d5a3f] hover:bg-[#234731] text-[#faf8f5] text-[11px] font-semibold rounded-full flex items-center gap-1.5 shadow-xs cursor-pointer transition-colors"
                    >
                      <Droplets className="w-3 h-3" />
                      <span>{isWatering ? 'Hydrating...' : 'Water Garden'}</span>
                    </button>

                    <span className="text-[11px] text-[#4d594f] dark:text-[#8bbfa0] font-medium">
                      Soil moisture: <strong>{hydrationLevel}%</strong>
                    </span>
                  </div>

                </div>

              </div>

              {/* Bottom Caption */}
              <div className="mt-2.5 flex items-center justify-between text-[11px] text-[#6e685c] dark:text-[#9ea39a]">
                <span>Chène Botanical Atelier</span>
                <span className="text-[#2d5a3f] dark:text-[#74c69d] font-serif italic">Healthy & Thriving</span>
              </div>

            </div>

          </div>

        </div>

      </div>

    </section>
  );
}
