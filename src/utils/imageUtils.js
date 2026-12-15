// Client-side image compression, legacy URL repair, and fallback helpers
// Converts large camera photos (3-10MB) into lightweight optimized JPEGs (~50-80KB)
// to prevent localStorage QuotaExceededError on iOS and Android devices.

export const DEFAULT_PLANT_IMAGE = '/plants/monstera-deliciosa.jpg';
export const FALLBACK_PLANT_IMAGE = '/plants/fallback-plant.svg';

const LEGACY_UNSPLASH_TO_LOCAL = {
  'photo-1614594975525-e45190c55d0b': '/plants/monstera-deliciosa.jpg',
  'photo-1593482892290-f54927ae1bf6': '/plants/snake-plant.jpg',
  'photo-1545241047-6083a3684587': '/plants/fiddle-leaf-fig.jpg',
  'photo-1596724817758-54c798ca0f90': '/plants/golden-pothos.jpg',
  'photo-1593691509543-c55fb32e7355': '/plants/peace-lily.jpg',
  'photo-1632207691143-643e2a9a9361': '/plants/zz-plant.jpg',
  'photo-1572688484437-25826da81404': '/plants/spider-plant.jpg',
  'photo-1567689578283-8ede23e3e3b2': '/plants/aloe-vera.jpg',
  'photo-1599598425947-320c1561074a': '/plants/boston-fern.jpg',
  'photo-1620127682252-7e048f07ff03': '/plants/calathea-rattlesnake.jpg',
  'photo-1597055181374-4b5b7b0d7714': '/plants/pilea-peperomioides.jpg',
  'photo-1525310072745-f49212b5ac6d': '/plants/moth-orchid.jpg',
  'photo-1522383225653-ed111181a951': '/plants/cherry-blossom.jpg'
};

export function resolvePlantImageUrl(imageUrl) {
  if (!imageUrl || typeof imageUrl !== 'string') {
    return FALLBACK_PLANT_IMAGE;
  }

  for (const [photoId, localPath] of Object.entries(LEGACY_UNSPLASH_TO_LOCAL)) {
    if (imageUrl.includes(photoId)) {
      return localPath;
    }
  }

  return imageUrl;
}

export function handlePlantImageError(event) {
  const img = event.currentTarget;
  if (img.dataset.fallbackApplied) return;
  img.dataset.fallbackApplied = 'true';
  img.src = FALLBACK_PLANT_IMAGE;
}

export function migratePlantImages(plants) {
  if (!Array.isArray(plants)) return plants;
  let changed = false;

  const migrated = plants.map((plant) => {
    if (!plant) return plant;
    const resolved = resolvePlantImageUrl(plant.imageUrl);
    if (resolved !== plant.imageUrl) {
      changed = true;
      return { ...plant, imageUrl: resolved };
    }
    return plant;
  });

  return { plants: migrated, changed };
}

export function compressImageFile(file, maxWidth = 800, maxHeight = 800, quality = 0.75) {
  return new Promise((resolve, reject) => {
    if (!file || !file.type.startsWith('image/')) {
      return reject(new Error('Selected file is not an image'));
    }

    const reader = new FileReader();
    reader.onerror = reject;
    reader.onload = (readerEvent) => {
      const img = new window.Image();
      img.onerror = reject;
      img.onload = () => {
        let width = img.width;
        let height = img.height;

        if (width > height) {
          if (width > maxWidth) {
            height = Math.round((height * maxWidth) / width);
            width = maxWidth;
          }
        } else {
          if (height > maxHeight) {
            width = Math.round((width * maxHeight) / height);
            height = maxHeight;
          }
        }

        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;

        const ctx = canvas.getContext('2d');
        if (!ctx) {
          return resolve(readerEvent.target.result);
        }

        // High quality bicubic image smoothing
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'high';
        ctx.drawImage(img, 0, 0, width, height);

        // Convert to lightweight JPEG data URL
        const compressedDataUrl = canvas.toDataURL('image/jpeg', quality);
        resolve(compressedDataUrl);
      };

      img.src = readerEvent.target.result;
    };

    reader.readAsDataURL(file);
  });
}
