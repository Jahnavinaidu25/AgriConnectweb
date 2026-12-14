import { Moon, Sun } from 'lucide-react';
import { useTheme } from '../contexts/ThemeContext';
import { EXTRA_TRANSLATIONS } from '../data/extraTranslations';
import { PreferredLanguage } from '../types/marketplace';

interface ThemeToggleButtonProps {
  language: PreferredLanguage;
  compact?: boolean;
}

export function ThemeToggleButton({ language, compact = false }: ThemeToggleButtonProps) {
  const { isDark, toggleTheme } = useTheme();
  const xt = EXTRA_TRANSLATIONS[language];
  const label = isDark ? xt.themeLightLabel : xt.themeDarkLabel;
  const tooltip = isDark ? xt.switchToLightTooltip : xt.switchToDarkTooltip;

  return (
    <button
      type="button"
      onClick={toggleTheme}
      aria-label={tooltip}
      title={tooltip}
      aria-pressed={isDark}
      className={`inline-flex items-center justify-center gap-1.5 rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
        compact ? 'px-2.5 py-2 min-h-[38px]' : 'px-3 py-2 min-h-[40px]'
      } bg-[#F7F9F7] dark:bg-[#16221B] border-[#E2E8E4] dark:border-[#26362C] text-[#111C16] dark:text-[#EDF5EF] hover:bg-emerald-50 dark:hover:bg-[#1E2E24]`}
    >
      {isDark ? (
        <Sun className="w-4 h-4 text-amber-400 shrink-0" />
      ) : (
        <Moon className="w-4 h-4 text-emerald-700 shrink-0" />
      )}
      <span className="hidden sm:inline text-xs font-semibold">{label}</span>
    </button>
  );
}
