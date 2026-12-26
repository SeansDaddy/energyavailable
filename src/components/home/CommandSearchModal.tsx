import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { ArrowUpRight, CornerDownLeft, Search, X } from 'lucide-react';
import { NavigationTab, PlatformDomain } from '../../context/AppContext';

export interface CommandServiceEntry {
  id: string;
  domainId: PlatformDomain;
  domainIndex: string;
  domainName: string;
  groupTitle: string;
  label: string;
  description: string;
  targetTab: NavigationTab;
  keywords: string;
  metricLabel?: string;
  icon: React.ComponentType<{ className?: string }>;
}

interface CommandSearchModalProps {
  isOpen: boolean;
  onClose: () => void;
  entries: CommandServiceEntry[];
  onSelect: (domainId: PlatformDomain, targetTab: NavigationTab) => void;
}

/**
 * Swiss-minimalist Cmd+K global launcher for instant keyword navigation
 * across all three business domains and nineteen service modules.
 */
export const CommandSearchModal: React.FC<CommandSearchModalProps> = ({
  isOpen,
  onClose,
  entries,
  onSelect
}) => {
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const listRef = useRef<HTMLDivElement | null>(null);
  const prefersReducedMotion = useReducedMotion();

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return entries;
    const tokens = q.split(/\s+/).filter(Boolean);
    return entries.filter(item => {
      const hay =
        `${item.domainIndex} ${item.domainName} ${item.groupTitle} ${item.label} ${item.description} ${item.keywords}`.toLowerCase();
      return tokens.every(tok => hay.includes(tok));
    });
  }, [entries, query]);

  useEffect(() => {
    if (isOpen) {
      setQuery('');
      setActiveIndex(0);
      window.setTimeout(() => {
        inputRef.current?.focus();
      }, 20);
    }
  }, [isOpen]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        setActiveIndex(prev => (filtered.length === 0 ? 0 : (prev + 1) % filtered.length));
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setActiveIndex(prev =>
          filtered.length === 0 ? 0 : (prev - 1 + filtered.length) % filtered.length
        );
      } else if (e.key === 'Enter' && filtered[activeIndex]) {
        e.preventDefault();
        const chosen = filtered[activeIndex];
        onSelect(chosen.domainId, chosen.targetTab);
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, filtered, activeIndex, onClose, onSelect]);

  useEffect(() => {
    const activeEl = listRef.current?.querySelector<HTMLElement>(
      `[data-cmd-index="${activeIndex}"]`
    );
    activeEl?.scrollIntoView({ block: 'nearest' });
  }, [activeIndex]);

  return (
    <AnimatePresence>
      {isOpen && (
        <div
          className="fixed inset-0 z-50 flex items-start justify-center pt-[10vh] px-4 sm:px-6"
          role="dialog"
          aria-modal="true"
          aria-label="全局服务命令检索"
        >
          {/* Quiet architectural frosted scrim */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: prefersReducedMotion ? 0.01 : 0.16 }}
            onClick={onClose}
            className="fixed inset-0 bg-[#0b1f3a]/28 backdrop-blur-[3px]"
          />

          <motion.div
            initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -8, scale: 0.99 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -6, scale: 0.99 }}
            transition={{ duration: prefersReducedMotion ? 0.05 : 0.18, ease: [0.16, 1, 0.3, 1] }}
            className="relative z-10 w-full max-w-2xl bg-white border border-slate-200 rounded-xl shadow-[0_24px_64px_-24px_rgba(11,31,58,0.28)] overflow-hidden"
          >
            {/* Search Input Header */}
            <div className="flex items-center gap-3 px-5 py-4 border-b border-slate-200">
              <Search className="w-4 h-4 text-slate-400 shrink-0" />
              <input
                ref={inputRef}
                type="text"
                id="input-global-command-search"
                value={query}
                onChange={e => setQuery(e.target.value)}
                placeholder="输入专业服务名称、领域或关键词（如 SLA、SOH、ECO、PUE、期刊）"
                className="flex-1 bg-transparent text-sm text-slate-950 placeholder:text-slate-400 focus:outline-none"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => setQuery('')}
                  className="text-xs text-slate-500 hover:text-slate-900 px-1.5 py-0.5 transition-colors cursor-pointer"
                >
                  清空
                </button>
              )}
              <button
                type="button"
                onClick={onClose}
                aria-label="关闭检索面板"
                className="p-1 text-slate-400 hover:text-slate-800 rounded transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Results List */}
            <div ref={listRef} className="max-h-[56vh] overflow-y-auto divide-y divide-slate-100">
              {filtered.length === 0 ? (
                <div className="py-12 px-6 text-center space-y-1.5">
                  <div className="text-sm font-medium text-slate-900">未找到匹配的专业服务</div>
                  <p className="text-xs text-slate-500">
                    请尝试搜索「可用度」「性能」「质保」「机会点」「工单」或「光储」
                  </p>
                </div>
              ) : (
                filtered.map((item, idx) => {
                  const Icon = item.icon;
                  const isActive = idx === activeIndex;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      data-cmd-index={idx}
                      onMouseEnter={() => setActiveIndex(idx)}
                      onClick={() => {
                        onSelect(item.domainId, item.targetTab);
                        onClose();
                      }}
                      className={`w-full text-left px-5 py-3.5 flex items-center justify-between gap-4 transition-colors duration-100 cursor-pointer ${
                        isActive ? 'bg-[#f4f7fc]' : 'bg-white hover:bg-slate-50/80'
                      }`}
                    >
                      <div className="flex items-start gap-3.5 min-w-0">
                        <Icon
                          className={`w-4 h-4 mt-0.5 shrink-0 transition-colors ${
                            isActive ? 'text-[#1d4ed8]' : 'text-slate-400'
                          }`}
                        />
                        <div className="min-w-0">
                          <div className="flex items-center gap-2 text-sm">
                            <span
                              className={`font-semibold truncate ${
                                isActive ? 'text-[#0b1f3a]' : 'text-slate-900'
                              }`}
                            >
                              {item.label}
                            </span>
                            <span className="text-slate-300" aria-hidden="true">
                              ·
                            </span>
                            <span className="text-xs text-slate-500 whitespace-nowrap shrink-0">
                              <span className="font-mono tabular-nums">{item.domainIndex}</span>{' '}
                              {item.domainName} / {item.groupTitle}
                            </span>
                          </div>
                          <p className="text-xs text-slate-500 mt-0.5 truncate">
                            {item.description}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-3 shrink-0">
                        {item.metricLabel && (
                          <span className="text-xs font-mono tabular-nums text-slate-600 whitespace-nowrap">
                            {item.metricLabel}
                          </span>
                        )}
                        <ArrowUpRight
                          className={`w-4 h-4 transition-transform duration-150 ${
                            isActive
                              ? 'text-[#1d4ed8] translate-x-0.5 -translate-y-0.5'
                              : 'text-slate-300'
                          }`}
                        />
                      </div>
                    </button>
                  );
                })
              )}
            </div>

            {/* Quiet Keyboard Footer */}
            <div className="px-5 py-2.5 bg-[#fafbfd] border-t border-slate-200 flex items-center justify-between text-[11px] text-slate-500">
              <div className="flex items-center gap-4">
                <span className="inline-flex items-center gap-1">
                  <span className="font-mono text-slate-700">↑↓</span> 切换
                </span>
                <span className="inline-flex items-center gap-1">
                  <CornerDownLeft className="w-3 h-3 text-slate-600" /> 回车进入
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="font-mono text-slate-700">Esc</span> 关闭
                </span>
              </div>
              <span className="font-mono tabular-nums text-slate-500">
                共 {filtered.length} / {entries.length} 项服务
              </span>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};
