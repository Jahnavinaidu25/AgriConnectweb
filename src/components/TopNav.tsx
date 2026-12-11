import type { User } from 'firebase/auth';
import { Tractor, User as UserIcon } from 'lucide-react';
import { TranslationBundle } from '../data/i18n';
import { UserRole } from '../types/marketplace';

export type AppView = 'marketplace' | 'bookings' | 'provider' | 'admin';

interface TopNavProps {
  activeView: AppView;
  onNavigate: (view: AppView) => void;
  onSwitchRole: (nextRole: UserRole) => void;
  user: User | null;
  isAuthenticated?: boolean;
  role: UserRole;
  isAdmin: boolean;
  onOpenAuthOrProfile: () => void;
  t: TranslationBundle;
}

export function TopNav({
  activeView,
  onNavigate,
  onSwitchRole,
  user,
  isAuthenticated,
  role,
  isAdmin,
  onOpenAuthOrProfile,
  t,
}: TopNavProps) {
  const signedIn = isAuthenticated ?? Boolean(user);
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
      : [];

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

        {/* Zone 2: Farmer / Service Provider Switcher Tab + Sub-navigation */}
        <div className="hidden md:flex items-center gap-6">
          <div
            role="tablist"
            aria-label="Dashboard switcher"
            className="inline-flex items-center p-1 bg-[#F7F9F7] border border-[#E2E8E4] rounded-lg shrink-0"
          >
            <button
              type="button"
              role="tab"
              aria-selected={role === 'farmer'}
              onClick={() => onSwitchRole('farmer')}
              className={`px-3.5 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                role === 'farmer'
                  ? 'bg-emerald-700 text-white shadow-xs'
                  : 'text-[#4A5951] hover:text-[#111C16]'
              }`}
            >
              {t.nav.marketplace}
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={role === 'provider'}
              onClick={() => onSwitchRole('provider')}
              className={`px-3.5 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                role === 'provider'
                  ? 'bg-emerald-700 text-white shadow-xs'
                  : 'text-[#4A5951] hover:text-[#111C16]'
              }`}
            >
              {t.nav.providerHub}
            </button>
          </div>

          {subLinks.length > 0 && (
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
          )}
        </div>

        {/* Zone 3: Upper-right Profile button */}
        <div className="flex items-center shrink-0">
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

      {/* Mobile single-row scrollable switcher & links */}
      <div className="md:hidden border-t border-[#E2E8E4] px-4 py-2 flex items-center gap-4 overflow-x-auto">
        <div
          role="tablist"
          aria-label="Dashboard switcher"
          className="inline-flex items-center p-0.5 bg-[#F7F9F7] border border-[#E2E8E4] rounded-lg shrink-0"
        >
          <button
            type="button"
            role="tab"
            aria-selected={role === 'farmer'}
            onClick={() => onSwitchRole('farmer')}
            className={`px-2.5 py-1 text-xs font-semibold rounded-md whitespace-nowrap cursor-pointer ${
              role === 'farmer'
                ? 'bg-emerald-700 text-white'
                : 'text-[#4A5951]'
            }`}
          >
            {t.nav.marketplace}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={role === 'provider'}
            onClick={() => onSwitchRole('provider')}
            className={`px-2.5 py-1 text-xs font-semibold rounded-md whitespace-nowrap cursor-pointer ${
              role === 'provider'
                ? 'bg-emerald-700 text-white'
                : 'text-[#4A5951]'
            }`}
          >
            {t.nav.providerHub}
          </button>
        </div>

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
