import React, { useState, useEffect } from 'react';
import { 
  X, 
  Upload, 
  Sparkles, 
  Droplets, 
  Zap, 
  Scissors, 
  CloudRain, 
  Sun, 
  RefreshCw, 
  ShieldCheck, 
  ShieldAlert,
  Image,
  BookOpen
} from 'lucide-react';
import { PLANT_SPECIES_LIBRARY } from '../data/plantCareEncyclopedia';
import { playWaterSound, playGentleTap } from '../utils/audioUtils';
import { compressImageFile, DEFAULT_PLANT_IMAGE, resolvePlantImageUrl, handlePlantImageError } from '../utils/imageUtils';

export default function AddPlantModal({ 
  isOpen, 
  onClose, 
  onSavePlant, 
  initialData = null 
}) {
  const isEditing = !!initialData;

  const [formData, setFormData] = useState({
    name: '',
    species: '',
    room: 'Living Room',
    potSize: '8 inch Ceramic',
    light: 'Bright indirect',
    health: 'Thriving',
    petSafe: true,
    imageUrl: DEFAULT_PLANT_IMAGE,
    notes: '',
    intervals: {
      water: 7,
      fertilize: 28,
      prune: 45,
      mist: 3,
      rotate: 14,
      repot: 365
    }
  });

  const [selectedTemplateId, setSelectedTemplateId] = useState('');

  useEffect(() => {
    if (initialData) {
      setFormData({
        ...initialData,
        intervals: {
          water: 7,
          fertilize: 28,
          prune: 45,
          mist: 3,
          rotate: 14,
          repot: 365,
          ...(initialData.intervals || {})
        }
      });
    } else {
      setFormData({
        name: '',
        species: 'Monstera Deliciosa',
        room: 'Living Room',
        potSize: '8 inch Ceramic',
        light: 'Bright indirect',
        health: 'Thriving',
        petSafe: false,
        imageUrl: DEFAULT_PLANT_IMAGE,
        notes: '',
        intervals: {
          water: 7,
          fertilize: 21,
          prune: 45,
          mist: 3,
          rotate: 14,
          repot: 365
        }
      });
      setSelectedTemplateId('monstera-deliciosa');
    }
  }, [initialData, isOpen]);

  const handleSelectTemplate = (templateId) => {
    playGentleTap();
    setSelectedTemplateId(templateId);
    const template = PLANT_SPECIES_LIBRARY.find(t => t.id === templateId);
    if (!template) return;

    setFormData(prev => ({
      ...prev,
      species: template.commonName,
      light: template.light,
      petSafe: template.petSafe,
      imageUrl: template.imageUrl,
      notes: template.description,
      intervals: {
        water: template.waterIntervalDays || 7,
        fertilize: template.fertilizeIntervalDays || 30,
        prune: template.pruneIntervalDays || 60,
        mist: template.mistIntervalDays || 0,
        rotate: template.rotateIntervalDays || 14,
        repot: template.repotIntervalDays || 365
      }
    }));
  };

  const [isCompressingImage, setIsCompressingImage] = useState(false);

  const handleImageUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      setIsCompressingImage(true);
      // Auto-compress high-resolution smartphone photos down to ~60KB
      const compressedDataUrl = await compressImageFile(file, 800, 800, 0.75);
      setFormData(prev => ({ ...prev, imageUrl: compressedDataUrl }));
    } catch (err) {
      console.warn('Image compression fallback:', err);
      const reader = new FileReader();
      reader.onloadend = () => {
        setFormData(prev => ({ ...prev, imageUrl: reader.result }));
      };
      reader.readAsDataURL(file);
    } finally {
      setIsCompressingImage(false);
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!formData.name.trim()) {
      alert('Please give your plant a nickname.');
      return;
    }

    playWaterSound();

    const payload = {
      ...formData,
      id: initialData?.id || `plant-${Date.now()}`,
      acquiredDate: initialData?.acquiredDate || new Date().toISOString().slice(0, 10),
      lastCare: initialData?.lastCare || {
        water: new Date().toISOString(),
        fertilize: new Date().toISOString(),
        prune: new Date().toISOString(),
        mist: new Date().toISOString(),
        rotate: new Date().toISOString(),
        repot: new Date().toISOString()
      },
      snoozedUntil: initialData?.snoozedUntil || {}
    };

    onSavePlant(payload);
    onClose();
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/45 backdrop-blur-md font-sans animate-in fade-in duration-200">
      <div 
        className="apple-glass-modal rounded-[28px] w-full max-w-2xl max-h-[90vh] overflow-y-auto text-[#1f2421] dark:text-[#faf8f5] flex flex-col relative"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="p-5 sm:p-6 border-b border-black/5 dark:border-white/10 flex items-center justify-between sticky top-0 apple-glass-elevated z-10 rounded-t-[28px]">
          <div>
            <h2 className="text-xl sm:text-2xl font-serif font-bold text-[#1a3324] dark:text-[#faf8f5]">
              {isEditing ? 'Edit Plant Profile' : 'Add New Plant to Collection'}
            </h2>
            <p className="text-xs text-[#736c5f] dark:text-[#9ea39a] mt-0.5">
              Set customized watering, fertilizing, and pruning reminder intervals
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-full border border-[#ded8cc] dark:border-[#2a342d] hover:border-[#2d5a3f] text-[#736c5f] hover:text-[#1a3324] transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="p-6 space-y-6 flex-1 text-xs">
          
          {/* Quick Template Selector */}
          {!isEditing && (
            <div className="p-4 rounded-2xl border border-[#2d5a3f]/20 bg-[#f4f8f5] dark:bg-[#121614] space-y-2">
              <div className="flex items-center gap-2 font-semibold text-[#2d5a3f] dark:text-[#74c69d] text-xs">
                <BookOpen className="w-4 h-4" />
                <span>Auto-fill from Species Library</span>
              </div>
              <p className="text-xs text-[#736c5f] dark:text-[#9ea39a]">
                Select a common species to automatically populate proven care schedules:
              </p>
              <select
                value={selectedTemplateId}
                onChange={(e) => handleSelectTemplate(e.target.value)}
                className="w-full bg-white dark:bg-[#18201a] border border-[#ded8cc] dark:border-[#2a342d] rounded-xl p-2.5 text-xs text-[#242622] dark:text-[#faf8f5] focus:outline-none focus:border-[#2d5a3f] cursor-pointer shadow-xs"
              >
                <option value="">-- Choose from preset species --</option>
                {PLANT_SPECIES_LIBRARY.map(sp => (
                  <option key={sp.id} value={sp.id}>
                    {sp.commonName} ({sp.difficulty} • Water every {sp.waterIntervalDays} days)
                  </option>
                ))}
              </select>
            </div>
          )}

          {/* Form Fields Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-[#524c41] dark:text-[#b4baa7] mb-1.5">
                Plant Nickname *
              </label>
              <input
                type="text"
                required
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                placeholder="e.g. Monty, Greenie, Fernie"
                className="w-full p-2.5 rounded-xl border border-[#ded8cc] dark:border-[#2a342d] bg-[#faf8f5] dark:bg-[#141816] text-xs focus:outline-none focus:border-[#2d5a3f] shadow-xs"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#524c41] dark:text-[#b4baa7] mb-1.5">
                Species / Botanical Name
              </label>
              <input
                type="text"
                value={formData.species}
                onChange={(e) => setFormData({ ...formData, species: e.target.value })}
                placeholder="e.g. Monstera Deliciosa"
                className="w-full p-2.5 rounded-xl border border-[#ded8cc] dark:border-[#2a342d] bg-[#faf8f5] dark:bg-[#141816] text-xs focus:outline-none focus:border-[#2d5a3f] shadow-xs"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#524c41] dark:text-[#b4baa7] mb-1.5">
                Room / Placement
              </label>
              <input
                type="text"
                value={formData.room}
                onChange={(e) => setFormData({ ...formData, room: e.target.value })}
                placeholder="e.g. Living Room, Bedroom, Balcony"
                className="w-full p-2.5 rounded-xl border border-[#ded8cc] dark:border-[#2a342d] bg-[#faf8f5] dark:bg-[#141816] text-xs focus:outline-none focus:border-[#2d5a3f] shadow-xs"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#524c41] dark:text-[#b4baa7] mb-1.5">
                Planter / Pot Size
              </label>
              <input
                type="text"
                value={formData.potSize}
                onChange={(e) => setFormData({ ...formData, potSize: e.target.value })}
                placeholder="e.g. 10 inch Ceramic"
                className="w-full p-2.5 rounded-xl border border-[#ded8cc] dark:border-[#2a342d] bg-[#faf8f5] dark:bg-[#141816] text-xs focus:outline-none focus:border-[#2d5a3f] shadow-xs"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#524c41] dark:text-[#b4baa7] mb-1.5">
                Sunlight Exposure
              </label>
              <select
                value={formData.light}
                onChange={(e) => setFormData({ ...formData, light: e.target.value })}
                className="w-full p-2.5 rounded-xl border border-[#ded8cc] dark:border-[#2a342d] bg-[#faf8f5] dark:bg-[#141816] text-xs focus:outline-none cursor-pointer shadow-xs"
              >
                <option value="Bright indirect">Bright indirect light</option>
                <option value="Direct morning sun">Direct morning sunlight</option>
                <option value="Direct all-day sun">Full direct sunlight</option>
                <option value="Medium indirect">Medium indirect light</option>
                <option value="Low light / Shade">Low light / Shaded</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#524c41] dark:text-[#b4baa7] mb-1.5">
                Current Health
              </label>
              <select
                value={formData.health}
                onChange={(e) => setFormData({ ...formData, health: e.target.value })}
                className="w-full p-2.5 rounded-xl border border-[#ded8cc] dark:border-[#2a342d] bg-[#faf8f5] dark:bg-[#141816] text-xs focus:outline-none cursor-pointer shadow-xs"
              >
                <option value="Thriving">Thriving (Vigorous growth)</option>
                <option value="Healthy">Healthy (Stable)</option>
                <option value="Needs Attention">Needs Attention (Wilting / Dry)</option>
              </select>
            </div>
          </div>

          {/* Pet Safety Pill */}
          <div className="flex items-center justify-between p-3.5 rounded-2xl border border-[#eee9df] dark:border-[#263128] bg-[#faf8f5] dark:bg-[#141816]">
            <div className="flex items-center gap-2.5">
              <div className={`p-2 rounded-full ${formData.petSafe ? 'bg-[#2d5a3f]/10 text-[#2d5a3f]' : 'bg-[#c2410c]/10 text-[#c2410c]'}`}>
                {formData.petSafe ? <ShieldCheck className="w-4 h-4" /> : <ShieldAlert className="w-4 h-4" />}
              </div>
              <div>
                <p className="font-semibold text-xs text-[#1a3324] dark:text-[#faf8f5]">
                  {formData.petSafe ? 'Pet Friendly (Non-toxic)' : 'Toxic to pets if chewed'}
                </p>
                <p className="text-[11px] text-[#787265] dark:text-[#9ea39a]">
                  {formData.petSafe ? 'Safe around cats and dogs' : 'Keep on high shelf or away from curious pets'}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setFormData({ ...formData, petSafe: !formData.petSafe })}
              className={`px-3 py-1.5 rounded-full font-medium text-xs border transition-colors cursor-pointer ${
                formData.petSafe 
                  ? 'bg-[#2d5a3f] text-[#faf8f5] border-[#2d5a3f]' 
                  : 'bg-[#c2410c] text-white border-[#c2410c]'
              }`}
            >
              {formData.petSafe ? 'Pet Safe' : 'Toxic to Pets'}
            </button>
          </div>

          {/* Care Reminder Frequencies */}
          <div className="space-y-3 pt-2">
            <div className="flex items-center justify-between border-b pb-1.5 border-[#eee9df] dark:border-[#263128]">
              <h3 className="text-xs font-semibold text-[#1a3324] dark:text-[#faf8f5] flex items-center gap-1.5">
                <Sparkles className="w-4 h-4 text-[#2d5a3f]" /> Care Reminder Frequencies (Days)
              </h3>
              <span className="text-[11px] text-[#787265]">Set 0 to disable reminder</span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              <div className="p-3 rounded-xl border border-[#eee9df] dark:border-[#263128] bg-[#faf8f5] dark:bg-[#141816] space-y-1">
                <span className="text-[11px] font-semibold text-sky-700 dark:text-sky-400 flex items-center gap-1">
                  <Droplets className="w-3.5 h-3.5" /> Water every
                </span>
                <div className="flex items-center gap-1">
                  <input
                    type="number"
                    min="1"
                    max="90"
                    value={formData.intervals.water}
                    onChange={(e) => setFormData({
                      ...formData,
                      intervals: { ...formData.intervals, water: parseInt(e.target.value) || 1 }
                    })}
                    className="w-full bg-white dark:bg-[#18201a] border border-[#ded8cc] dark:border-[#2a342d] rounded-lg p-1.5 font-bold text-center text-xs"
                  />
                  <span className="text-xs text-[#787265]">days</span>
                </div>
              </div>

              <div className="p-3 rounded-xl border border-[#eee9df] dark:border-[#263128] bg-[#faf8f5] dark:bg-[#141816] space-y-1">
                <span className="text-[11px] font-semibold text-amber-700 dark:text-amber-400 flex items-center gap-1">
                  <Zap className="w-3.5 h-3.5" /> Fertilize
                </span>
                <div className="flex items-center gap-1">
                  <input
                    type="number"
                    min="0"
                    max="180"
                    value={formData.intervals.fertilize}
                    onChange={(e) => setFormData({
                      ...formData,
                      intervals: { ...formData.intervals, fertilize: parseInt(e.target.value) || 0 }
                    })}
                    className="w-full bg-white dark:bg-[#18201a] border border-[#ded8cc] dark:border-[#2a342d] rounded-lg p-1.5 font-bold text-center text-xs"
                  />
                  <span className="text-xs text-[#787265]">days</span>
                </div>
              </div>

              <div className="p-3 rounded-xl border border-[#eee9df] dark:border-[#263128] bg-[#faf8f5] dark:bg-[#141816] space-y-1">
                <span className="text-[11px] font-semibold text-[#2d5a3f] dark:text-[#74c69d] flex items-center gap-1">
                  <Scissors className="w-3.5 h-3.5" /> Prune
                </span>
                <div className="flex items-center gap-1">
                  <input
                    type="number"
                    min="0"
                    max="365"
                    value={formData.intervals.prune}
                    onChange={(e) => setFormData({
                      ...formData,
                      intervals: { ...formData.intervals, prune: parseInt(e.target.value) || 0 }
                    })}
                    className="w-full bg-white dark:bg-[#18201a] border border-[#ded8cc] dark:border-[#2a342d] rounded-lg p-1.5 font-bold text-center text-xs"
                  />
                  <span className="text-xs text-[#787265]">days</span>
                </div>
              </div>

              <div className="p-3 rounded-xl border border-[#eee9df] dark:border-[#263128] bg-[#faf8f5] dark:bg-[#141816] space-y-1">
                <span className="text-[11px] font-semibold text-yellow-700 dark:text-yellow-400 flex items-center gap-1">
                  <Sun className="w-3.5 h-3.5" /> Sunlight / Rotate
                </span>
                <div className="flex items-center gap-1">
                  <input
                    type="number"
                    min="0"
                    max="180"
                    value={formData.intervals.rotate}
                    onChange={(e) => setFormData({
                      ...formData,
                      intervals: { ...formData.intervals, rotate: parseInt(e.target.value) || 0 }
                    })}
                    className="w-full bg-white dark:bg-[#18201a] border border-[#ded8cc] dark:border-[#2a342d] rounded-lg p-1.5 font-bold text-center text-xs"
                  />
                  <span className="text-xs text-[#787265]">days</span>
                </div>
              </div>

              <div className="p-3 rounded-xl border border-[#eee9df] dark:border-[#263128] bg-[#faf8f5] dark:bg-[#141816] space-y-1">
                <span className="text-[11px] font-semibold text-teal-700 dark:text-teal-400 flex items-center gap-1">
                  <CloudRain className="w-3.5 h-3.5" /> Mist
                </span>
                <div className="flex items-center gap-1">
                  <input
                    type="number"
                    min="0"
                    max="90"
                    value={formData.intervals.mist}
                    onChange={(e) => setFormData({
                      ...formData,
                      intervals: { ...formData.intervals, mist: parseInt(e.target.value) || 0 }
                    })}
                    className="w-full bg-white dark:bg-[#18201a] border border-[#ded8cc] dark:border-[#2a342d] rounded-lg p-1.5 font-bold text-center text-xs"
                  />
                  <span className="text-xs text-[#787265]">days</span>
                </div>
              </div>

              <div className="p-3 rounded-xl border border-[#eee9df] dark:border-[#263128] bg-[#faf8f5] dark:bg-[#141816] space-y-1">
                <span className="text-[11px] font-semibold text-purple-700 dark:text-purple-400 flex items-center gap-1">
                  <RefreshCw className="w-3.5 h-3.5" /> Repot
                </span>
                <div className="flex items-center gap-1">
                  <input
                    type="number"
                    min="0"
                    max="730"
                    value={formData.intervals.repot}
                    onChange={(e) => setFormData({
                      ...formData,
                      intervals: { ...formData.intervals, repot: parseInt(e.target.value) || 0 }
                    })}
                    className="w-full bg-white dark:bg-[#18201a] border border-[#ded8cc] dark:border-[#2a342d] rounded-lg p-1.5 font-bold text-center text-xs"
                  />
                  <span className="text-xs text-[#787265]">days</span>
                </div>
              </div>
            </div>
          </div>

          {/* Plant Photo */}
          <div className="space-y-2">
            <label className="block text-xs font-semibold text-[#524c41] dark:text-[#b4baa7]">
              Plant Photo
            </label>
            <div className="flex items-center gap-3.5">
              <img
                src={resolvePlantImageUrl(formData.imageUrl)}
                onError={handlePlantImageError}
                alt="Preview"
                className="w-16 h-16 rounded-xl object-cover border border-[#ded8cc] shrink-0"
              />
              <div className="flex-1 space-y-1.5">
                <input
                  type="text"
                  value={formData.imageUrl}
                  onChange={(e) => setFormData({ ...formData, imageUrl: e.target.value })}
                  placeholder="Image URL (Unsplash or direct image link)"
                  className="w-full p-2 rounded-xl border border-[#ded8cc] dark:border-[#2a342d] bg-[#faf8f5] dark:bg-[#141816] text-xs"
                />
                <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#ded8cc] dark:border-[#2a342d] text-xs font-medium cursor-pointer hover:border-[#2d5a3f] transition-colors">
                  <Upload className="w-3.5 h-3.5" />
                  <span>{isCompressingImage ? 'Optimizing photo...' : 'Upload / Snap Photo'}</span>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handleImageUpload}
                    disabled={isCompressingImage}
                    className="hidden"
                  />
                </label>
              </div>
            </div>
          </div>

          {/* Action Footer */}
          <div className="pt-4 border-t border-[#eee9df] dark:border-[#263128] flex items-center justify-end gap-3 sticky bottom-0 bg-white/95 dark:bg-[#18201a]/95 py-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl border border-[#ded8cc] dark:border-[#2a342d] font-medium hover:border-[#2d5a3f] cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-5 py-2 rounded-xl bg-[#2d5a3f] hover:bg-[#234731] text-[#faf8f5] font-semibold shadow-xs flex items-center gap-1.5 cursor-pointer"
            >
              <span>{isEditing ? 'Save Changes' : 'Add to Collection'}</span>
            </button>
          </div>

        </form>

      </div>
    </div>
  );
}
