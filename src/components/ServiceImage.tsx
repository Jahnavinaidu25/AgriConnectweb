import { useState } from 'react';
import {
  Droplets,
  FlaskConical,
  Hammer,
  HeartHandshake,
  Layers,
  Package,
  Radio,
  Snowflake,
  Sprout,
  Tractor,
  Truck,
  Users,
  Warehouse,
  Wheat,
  Wrench,
} from 'lucide-react';
import { GENERATED_IMAGE_MAP } from '../data/catalog';

interface ServiceImageProps {
  imageKey: string;
  photoUrls?: string[];
  title: string;
  categoryName: string;
  categoryId?: string;
  className?: string;
}

export function ServiceImage({
  imageKey,
  photoUrls,
  title,
  categoryName,
  categoryId,
  className = 'w-full h-full object-cover',
}: ServiceImageProps) {
  const [customFailed, setCustomFailed] = useState(false);
  const [failed, setFailed] = useState(false);

  const primaryCustomPhoto =
    Array.isArray(photoUrls) && photoUrls.length > 0 && photoUrls[0]?.trim()
      ? photoUrls[0].trim()
      : null;

  if (primaryCustomPhoto && !customFailed) {
    return (
      <img
        src={primaryCustomPhoto}
        alt={title}
        referrerPolicy="no-referrer"
        onError={() => setCustomFailed(true)}
        className={className}
      />
    );
  }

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
  const categoryFallbackKey =
    categoryId === 'seeds'
      ? 'svg_seeds'
      : categoryId === 'crop_sales'
        ? 'svg_crops'
        : categoryId === 'cattle_sales'
          ? 'svg_cattle'
          : '';
  const photo = GENERATED_IMAGE_MAP[resolvedKey] ?? (categoryFallbackKey ? GENERATED_IMAGE_MAP[categoryFallbackKey] : undefined);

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
    switch (categoryId || imageKey) {
      case 'harvester':
        return <Wheat className="w-10 h-10 text-emerald-800" />;
      case 'jcb':
      case 'borewell':
        return <Hammer className="w-10 h-10 text-emerald-800" />;
      case 'drone':
        return <Radio className="w-10 h-10 text-emerald-800" />;
      case 'soil_testing':
        return <FlaskConical className="w-10 h-10 text-emerald-800" />;
      case 'manpower':
      case 'svg_manpower':
        return <Users className="w-10 h-10 text-emerald-800" />;
      case 'seeds':
      case 'svg_seeds':
        return <Sprout className="w-10 h-10 text-emerald-800" />;
      case 'land_services':
        return <Layers className="w-10 h-10 text-emerald-800" />;
      case 'cold_storage':
      case 'svg_storage':
        return <Snowflake className="w-10 h-10 text-emerald-800" />;
      case 'crop_sales':
      case 'svg_crops':
        return <Truck className="w-10 h-10 text-emerald-800" />;
      case 'cattle_sales':
      case 'svg_cattle':
        return <HeartHandshake className="w-10 h-10 text-emerald-800" />;
      case 'irrigation':
      case 'soil_irrigation':
        return <Droplets className="w-10 h-10 text-emerald-800" />;
      case 'equipment_rental':
        return <Wrench className="w-10 h-10 text-emerald-800" />;
      case 'warehouse':
        return <Warehouse className="w-10 h-10 text-emerald-800" />;
      case 'tractor':
        return <Tractor className="w-10 h-10 text-emerald-800" />;
      default:
        return <Package className="w-10 h-10 text-emerald-800" />;
    }
  };

  return (
    <div className="w-full h-full bg-[#EEF3EE] flex flex-col items-center justify-center p-6 text-center select-none">
      <div className="w-16 h-16 rounded-xl bg-white border border-emerald-900/10 flex items-center justify-center mb-3">
        {renderIcon()}
      </div>
      <span className="text-xs font-semibold text-emerald-900/85 tracking-wide">
        {categoryName}
      </span>
    </div>
  );
}
