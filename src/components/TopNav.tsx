import React from 'react';
import { Upload } from 'lucide-react';

export type StudioRoute = 'studio' | 'batch' | 'advantages';

interface TopNavProps {
  activeRoute: StudioRoute;
  onSelectRoute: (route: StudioRoute) => void;
  onTriggerUpload: () => void;
}

const NAV_LINKS: Array<{ id: StudioRoute; label: string }> = [
  { id: 'studio', label: 'Studio Editor' },
  { id: 'batch', label: 'Antrean Batch' },
  { id: 'advantages', label: 'Keunggulan' },
];

export const TopNav: React.FC<TopNavProps> = ({
  activeRoute,
  onSelectRoute,
  onTriggerUpload,
}) => {
  return (
    <header className="sticky top-0 z-30 bg-white/95 backdrop-blur border-b border-slate-200">
      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
        {/* Zone 1: Brand wordmark */}
        <button
          type="button"
          onClick={() => onSelectRoute('studio')}
          className="text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-700 rounded-md"
        >
          KilasCut
        </button>

        {/* Zone 2: Clean single-line nav links */}
        <nav aria-label="Navigasi utama" className="hidden md:flex items-center gap-7">
          {NAV_LINKS.map((link) => {
            const isActive = activeRoute === link.id;
            return (
              <button
                key={link.id}
                type="button"
                onClick={() => onSelectRoute(link.id)}
                className={`relative py-2 text-sm font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-700 rounded-sm ${
                  isActive
                    ? 'text-slate-900 font-semibold'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {link.label}
                {isActive && (
                  <span
                    aria-hidden="true"
                    className="absolute inset-x-0 -bottom-[15px] h-0.5 bg-sky-700"
                  />
                )}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Single Primary Action */}
        <div className="flex items-center shrink-0">
          <button
            type="button"
            onClick={onTriggerUpload}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-700 focus-visible:ring-offset-2"
          >
            <Upload className="w-4 h-4" />
            Unggah Foto
          </button>
        </div>
      </div>

      {/* Compact mobile nav strip */}
      <nav
        aria-label="Navigasi seluler"
        className="md:hidden border-t border-slate-100 px-3 py-1.5 flex items-center gap-1 overflow-x-auto bg-white"
      >
        {NAV_LINKS.map((link) => {
          const isActive = activeRoute === link.id;
          return (
            <button
              key={link.id}
              type="button"
              onClick={() => onSelectRoute(link.id)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                isActive
                  ? 'bg-slate-900 text-white'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {link.label}
            </button>
          );
        })}
      </nav>
    </header>
  );
};
