import type { User } from 'firebase/auth';
import { Bell, Tractor, User as UserIcon } from 'lucide-react';
import { EXTRA_TRANSLATIONS } from '../data/extraTranslations';
import { TranslationBundle } from '../data/i18n';
import { PreferredLanguage, UserRole } from '../types/marketplace';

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
        ? 'text-[#111C16] border-emerald-700'
        : 'text-[#4A5951] border-transparent hover:text-[#111C16]'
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
    <header className="sticky top-0 z-30 bg-white/95 backdrop-blur border-b border-[#E2E8E4]">
      <div className="max-w-[1280px] mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4 sm:gap-6">
        {/* Zone 1: Brand icon + AgriConnect wordmark */}
        <button
          type="button"
          onClick={() => onNavigate(homeView)}
          className="flex items-center gap-2.5 text-xl font-bold tracking-tight text-[#111C16] font-display whitespace-nowrap shrink-0 cursor-pointer"
        >
          <span className="w-8 h-8 rounded-lg bg-emerald-700 text-white flex items-center justify-center shrink-0">
            <Tractor className="w-4 h-4" />
          </span>
          <span>AgriConnect</span>
        </button>

        {/* Zone 2: Separate Dashboard Role Indicator + Navigation Links */}
        <div className="hidden md:flex items-center gap-6">
          <div className="px-3 py-1.5 bg-[#F7F9F7] border border-[#E2E8E4] rounded-lg text-xs font-semibold text-emerald-900 whitespace-nowrap shrink-0">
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

        {/* Zone 3: Real-time Notifications + Upper-right Profile button */}
        <div className="flex items-center gap-2.5 shrink-0">
          {signedIn && (
            <button
              type="button"
              onClick={onOpenNotifications}
              aria-label={xt.notificationsBtn}
              className="relative inline-flex items-center gap-1.5 px-3 py-2 text-sm font-medium bg-[#F7F9F7] border border-[#E2E8E4] text-[#111C16] rounded-lg hover:bg-slate-100 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Bell className="w-4 h-4 text-emerald-700 shrink-0" />
              <span className="hidden sm:inline text-xs font-semibold">{xt.notificationsBtn}</span>
              {unreadNotifications > 0 && (
                <span className="font-mono-num text-xs font-bold text-emerald-800">
                  ({unreadNotifications})
                </span>
              )}
            </button>
          )}

          <button
            type="button"
            onClick={onOpenAuthOrProfile}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium bg-emerald-700 text-white rounded-lg hover:bg-emerald-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <UserIcon className="w-4 h-4 shrink-0" />
            <span>{signedIn ? t.nav.myAccount : t.nav.signIn}</span>
          </button>
        </div>
      </div>

      {/* Mobile single-row scrollable links */}
      <div className="md:hidden border-t border-[#E2E8E4] px-4 py-2 flex items-center gap-4 overflow-x-auto">
        <span className="px-2.5 py-1 bg-[#F7F9F7] border border-[#E2E8E4] rounded-md text-xs font-semibold text-emerald-900 whitespace-nowrap shrink-0">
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
