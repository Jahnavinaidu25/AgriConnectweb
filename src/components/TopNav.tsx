import type { User } from 'firebase/auth';
import { Bell, User as UserIcon } from 'lucide-react';
import { EXTRA_TRANSLATIONS } from '../data/extraTranslations';
import { TranslationBundle } from '../data/i18n';
import { PreferredLanguage, UserRole } from '../types/marketplace';
import { AgriConnectLogo } from './AgriConnectLogo';
import { ThemeToggleButton } from './ThemeToggleButton';

export type AppView = 'marketplace' | 'bookings' | 'provider' | 'admin';

interface TopNavProps {
  activeView: AppView;
  onNavigate: (view: AppView) => void;
  user: User | null;
  isAuthenticated?: boolean;
  role: UserRole;
  isAdmin: boolean;
  unreadNotifications: number;
  language: PreferredLanguage;
  onOpenNotifications: () => void;
  onOpenAuthOrProfile: () => void;
  t: TranslationBundle;
}

export function TopNav({
  activeView,
  onNavigate,
  user,
  isAuthenticated,
  role,
  isAdmin,
  unreadNotifications,
  language,
  onOpenNotifications,
  onOpenAuthOrProfile,
  t,
}: TopNavProps) {
  const signedIn = isAuthenticated ?? Boolean(user);
  const xt = EXTRA_TRANSLATIONS[language];

  const navLinkClass = (view: AppView) =>
    `text-sm font-medium transition-colors whitespace-nowrap shrink-0 pb-0.5 border-b-2 cursor-pointer ${
      activeView === view
        ? 'text-[#111C16] dark:text-[#EDF5EF] border-emerald-700 dark:border-emerald-500'
        : 'text-[#4A5951] dark:text-[#9BB0A3] border-transparent hover:text-[#111C16] dark:hover:text-[#EDF5EF]'
    }`;

  const homeView: AppView = role === 'provider' ? 'provider' : 'marketplace';

  const subLinks: { view: AppView; label: string }[] =
    role === 'farmer'
      ? [
          { view: 'marketplace', label: t.nav.findServices },
          { view: 'bookings', label: t.nav.bookings },
        ]
      : [{ view: 'provider', label: t.nav.providerHub }];

  if (isAdmin) {
    subLinks.push({ view: 'admin', label: t.nav.adminConsole });
  }

  return (
    <header className="sticky top-0 z-30 bg-white/95 dark:bg-[#111A15]/95 backdrop-blur border-b border-[#E2E8E4] dark:border-[#26362C] transition-colors">
      <div className="max-w-[1280px] mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3 sm:gap-6">
        {/* Zone 1: Natural botanical brand mark + AgriConnect wordmark */}
        <button
          type="button"
          onClick={() => onNavigate(homeView)}
          className="flex items-center cursor-pointer shrink-0"
        >
          <AgriConnectLogo />
        </button>

        {/* Zone 2: Separate Dashboard Role Indicator + Navigation Links */}
        <div className="hidden md:flex items-center gap-6">
          <div className="px-3 py-1.5 bg-[#F7F9F7] dark:bg-[#16221B] border border-[#E2E8E4] dark:border-[#26362C] rounded-lg text-xs font-semibold text-emerald-900 dark:text-emerald-300 whitespace-nowrap shrink-0">
            {role === 'provider' ? t.nav.providerHub : t.nav.marketplace}
          </div>

          <nav className="flex items-center gap-5">
            {subLinks.map((item) => (
              <button
                key={item.view}
                type="button"
                onClick={() => onNavigate(item.view)}
                className={navLinkClass(item.view)}
              >
                {item.label}
              </button>
            ))}
          </nav>
        </div>

        {/* Zone 3: Theme Toggle + Real-time Notifications + Upper-right Profile button */}
        <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
          <ThemeToggleButton language={language} compact />

          {signedIn && (
            <button
              type="button"
              onClick={onOpenNotifications}
              aria-label={xt.notificationsBtn}
              className="relative inline-flex items-center gap-1.5 px-3 py-2 text-sm font-medium bg-[#F7F9F7] dark:bg-[#16221B] border border-[#E2E8E4] dark:border-[#26362C] text-[#111C16] dark:text-[#EDF5EF] rounded-lg hover:bg-slate-100 dark:hover:bg-[#1E2E24] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Bell className="w-4 h-4 text-emerald-700 dark:text-emerald-400 shrink-0" />
              <span className="hidden sm:inline text-xs font-semibold">{xt.notificationsBtn}</span>
              {unreadNotifications > 0 && (
                <span className="font-mono-num text-xs font-bold text-emerald-800 dark:text-emerald-300">
                  ({unreadNotifications})
                </span>
              )}
            </button>
          )}

          <button
            type="button"
            onClick={onOpenAuthOrProfile}
            className="inline-flex items-center gap-2 px-3.5 sm:px-4 py-2 text-sm font-medium bg-emerald-700 text-white rounded-lg hover:bg-emerald-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <UserIcon className="w-4 h-4 shrink-0" />
            <span>{signedIn ? t.nav.myAccount : t.nav.signIn}</span>
          </button>
        </div>
      </div>

      {/* Mobile single-row scrollable links */}
      <div className="md:hidden border-t border-[#E2E8E4] dark:border-[#26362C] px-4 py-2 flex items-center gap-4 overflow-x-auto">
        <span className="px-2.5 py-1 bg-[#F7F9F7] dark:bg-[#16221B] border border-[#E2E8E4] dark:border-[#26362C] rounded-md text-xs font-semibold text-emerald-900 dark:text-emerald-300 whitespace-nowrap shrink-0">
          {role === 'provider' ? t.nav.providerHub : t.nav.marketplace}
        </span>

        {subLinks.map((item) => (
          <button
            key={item.view}
            type="button"
            onClick={() => onNavigate(item.view)}
            className={navLinkClass(item.view)}
          >
            {item.label}
          </button>
        ))}
      </div>
    </header>
  );
}
