import React, { useEffect, useRef, useState } from 'react';
import { ChevronDown, Check, Search } from 'lucide-react';
import { Site, StatusLamp } from '../../types';

interface SiteStatusSelectProps {
  sites: Site[];
  selectedSiteId: string;
  onSelect: (siteId: string) => void;
}

const LAMP_META: Record<StatusLamp, { dotClass: string; label: string; textClass: string }> = {
  green: { dotClass: 'bg-emerald-500', label: '达标', textClass: 'text-emerald-600' },
  yellow: { dotClass: 'bg-amber-500', label: '预警', textClass: 'text-amber-600' },
  red: { dotClass: 'bg-red-500', label: '跌破', textClass: 'text-red-600' },
  grey: { dotClass: 'bg-slate-400', label: '断供', textClass: 'text-slate-500' }
};

export const SiteStatusSelect: React.FC<SiteStatusSelectProps> = ({
  sites,
  selectedSiteId,
  onSelect
}) => {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const containerRef = useRef<HTMLDivElement | null>(null);

  const activeSite = sites.find(s => s.id === selectedSiteId) || sites[0];
  const activeLamp = LAMP_META[activeSite?.statusLamp || 'grey'] || LAMP_META.grey;

  useEffect(() => {
    if (!open) return;
    const handleOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    window.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      window.removeEventListener('keydown', handleKey);
    };
  }, [open]);

  const filteredSites = sites.filter(s => {
    if (!query.trim()) return true;
    const q = query.trim().toLowerCase();
    return (
      s.siteName.toLowerCase().includes(q) ||
      s.siteCode.toLowerCase().includes(q) ||
      s.customer.toLowerCase().includes(q)
    );
  });

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        id="btn-site-status-switcher"
        onClick={() => {
          setOpen(prev => !prev);
          setQuery('');
        }}
        className="inline-flex items-center gap-2 bg-white hover:bg-slate-50 border border-slate-300 rounded-lg px-3 py-1.5 text-xs text-slate-700 font-medium transition-colors max-w-[320px] cursor-pointer focus-visible:outline-2 focus-visible:outline-blue-600"
      >
        <span
          className={`w-2 h-2 rounded-full shrink-0 ${activeLamp.dotClass}`}
          aria-hidden="true"
        />
        <span className="font-mono tabular-nums text-slate-500 shrink-0">
          {activeSite?.siteCode}
        </span>
        <span className="text-slate-900 font-semibold truncate">
          {activeSite?.siteName}
        </span>
        <ChevronDown
          className={`w-3.5 h-3.5 text-slate-400 shrink-0 transition-transform duration-150 ${
            open ? 'rotate-180' : ''
          }`}
        />
      </button>

      {open && (
        <div className="absolute right-0 mt-1.5 w-80 sm:w-96 bg-white border border-slate-200 rounded-lg shadow-lg z-40 overflow-hidden">
          <div className="p-2 border-b border-slate-100">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2 pointer-events-none" />
              <input
                type="text"
                value={query}
                onChange={e => setQuery(e.target.value)}
                placeholder="筛选站名、编码或客户..."
                autoFocus
                className="w-full pl-8 pr-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-md text-slate-900 placeholder:text-slate-400 focus:outline-none focus:bg-white focus:border-blue-600"
              />
            </div>
          </div>

          <div className="max-h-72 overflow-y-auto divide-y divide-slate-100">
            {filteredSites.length === 0 ? (
              <div className="py-6 text-center text-xs text-slate-500">未找到匹配站点</div>
            ) : (
              filteredSites.map(s => {
                const lamp = LAMP_META[s.statusLamp || 'grey'] || LAMP_META.grey;
                const isSelected = s.id === selectedSiteId;
                return (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => {
                      onSelect(s.id);
                      setOpen(false);
                    }}
                    className={`w-full text-left px-3 py-2.5 flex items-center justify-between gap-2.5 text-xs transition-colors cursor-pointer ${
                      isSelected ? 'bg-slate-50' : 'hover:bg-slate-50/80'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span
                        className={`w-2 h-2 rounded-full shrink-0 ${lamp.dotClass}`}
                        aria-hidden="true"
                      />
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="font-semibold text-slate-900 truncate">
                            {s.siteName}
                          </span>
                          <span className="font-mono tabular-nums text-[11px] text-slate-400 shrink-0">
                            {s.siteCode}
                          </span>
                        </div>
                        <div className="text-[11px] text-slate-500 truncate mt-0.5">
                          {s.customer} · {lamp.label}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <span className={`font-mono tabular-nums font-semibold ${lamp.textClass}`}>
                        {s.currentAvailability.toFixed(2)}%
                      </span>
                      {isSelected && <Check className="w-3.5 h-3.5 text-blue-600" />}
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
};
