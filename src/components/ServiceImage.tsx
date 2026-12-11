import { useState } from 'react';
import {
  Droplets,
  Package,
  Sprout,
  Tractor,
  Users,
  Warehouse,
  Wheat,
} from 'lucide-react';
import { GENERATED_IMAGE_MAP } from '../data/catalog';

interface ServiceImageProps {
  imageKey: string;
  title: string;
  categoryName: string;
  categoryId?: string;
  className?: string;
}

export function ServiceImage({
  imageKey,
  title,
  categoryName,
  categoryId,
  className = 'w-full h-full object-cover',
}: ServiceImageProps) {
  const [failed, setFailed] = useState(false);
  const isIrrigation =
    categoryId === 'irrigation' || categoryName.toLowerCase().includes('irrigation');
  const resolvedKey =
    imageKey === 'svg_manpower'
      ? 'farm_labour'
      : imageKey === 'svg_storage'
        ? 'cold_storage'
        : imageKey === 'soil_irrigation' && isIrrigation
          ? 'drip_irrigation'
          : imageKey;
  const photo = GENERATED_IMAGE_MAP[resolvedKey];

  if (photo && !failed) {
    return (
      <img
        src={photo.src}
        alt={title}
        referrerPolicy="no-referrer"
        onError={() => setFailed(true)}
        className={className}
      />
    );
  }

  const renderIcon = () => {
    switch (imageKey) {
      case 'svg_manpower':
        return <Users className="w-10 h-10 text-emerald-800" />;
      case 'svg_seeds':
        return <Sprout className="w-10 h-10 text-emerald-800" />;
      case 'svg_storage':
        return <Warehouse className="w-10 h-10 text-emerald-800" />;
      case 'svg_crops':
        return <Wheat className="w-10 h-10 text-emerald-800" />;
      case 'svg_cattle':
        return <Package className="w-10 h-10 text-emerald-800" />;
      case 'soil_irrigation':
        return <Droplets className="w-10 h-10 text-emerald-800" />;
      default:
        return <Tractor className="w-10 h-10 text-emerald-800" />;
    }
  };

  return (
    <div className="w-full h-full bg-[#EEF3EE] flex flex-col items-center justify-center p-6 text-center select-none">
      <div className="w-16 h-16 rounded-xl bg-white border border-emerald-900/10 flex items-center justify-center mb-3">
        {renderIcon()}
      </div>
      <span className="text-xs font-medium text-emerald-900/80 tracking-wide">
        {categoryName}
      </span>
    </div>
  );
}
