import React, { useRef, useState } from 'react';
import {
  Bot,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Gamepad2,
  Layers,
  MessageSquare,
  Music,
  Plus,
  Search,
  X,
} from 'lucide-react';
import type { ThemeConfig } from '../data/themes';
import type { TabView, WorkspaceTab } from '../types';

interface TabBarProps {
  tabs: WorkspaceTab[];
  activeTabId: string;
  theme: ThemeConfig;
  onSelectTab: (tabId: string) => void;
  onNewTab: (initialView?: TabView) => void;
  onCloseTab: (tabId: string) => void;
}

function getTabIcon(view: TabView) {
  switch (view) {
    case 'games':
      return <Gamepad2 className="w-3.5 h-3.5 shrink-0" />;
    case 'music':
      return <Music className="w-3.5 h-3.5 shrink-0" />;
    case 'chat':
      return <MessageSquare className="w-3.5 h-3.5 shrink-0" />;
    case 'ai':
      return <Bot className="w-3.5 h-3.5 shrink-0" />;
    default:
      return <Search className="w-3.5 h-3.5 shrink-0" />;
  }
}

export const TabBar: React.FC<TabBarProps> = ({
  tabs,
  activeTabId,
  theme,
  onSelectTab,
  onNewTab,
  onCloseTab,
}) => {
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const [showTabList, setShowTabList] = useState(false);

  const scrollTabs = (dir: -1 | 1) => {
    if (!scrollRef.current) return;
    scrollRef.current.scrollBy({ left: dir * 240, behavior: 'smooth' });
  };

  return (
    <div
      className="relative z-30 flex items-center gap-1.5 px-2.5 py-1.5 border-b backdrop-blur-xl select-none"
      style={{
        backgroundColor: theme.chromeBg,
        borderColor: theme.borderColor,
      }}
    >
      {/* Scroll Left Button (useful when many tabs are open) */}
      {tabs.length > 5 && (
        <button
          type="button"
          onClick={() => scrollTabs(-1)}
          aria-label="Scroll tabs left"
          className="p-1.5 rounded-lg transition-colors hover:opacity-80 shrink-0"
          style={{ color: theme.textSecondary }}
        >
          <ChevronLeft className="w-4 h-4" />
        </button>
      )}

      {/* Horizontal Scrollable Tab Strip */}
      <div
        ref={scrollRef}
        className="flex-1 flex items-center gap-1.5 overflow-x-auto no-scrollbar min-w-0"
      >
        {tabs.map((tab) => {
          const isActive = tab.id === activeTabId;
          return (
            <div
              key={tab.id}
              role="tab"
              aria-selected={isActive}
              tabIndex={0}
              onClick={() => onSelectTab(tab.id)}
              onMouseDown={(e) => {
                if (e.button === 1 && tabs.length > 1) {
                  e.preventDefault();
                  onCloseTab(tab.id);
                }
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  onSelectTab(tab.id);
                }
              }}
              className="group flex items-center justify-between gap-2 px-3 py-1.5 rounded-lg border cursor-pointer transition-all duration-150 shrink-0 min-w-[132px] max-w-[210px]"
              style={{
                backgroundColor: isActive
                  ? theme.accentSoft
                  : theme.isDark
                    ? 'rgba(255,255,255,0.03)'
                    : 'rgba(15,23,42,0.04)',
                borderColor: isActive ? theme.accentHex : 'transparent',
                color: isActive ? theme.textPrimary : theme.textSecondary,
              }}
            >
              <div className="flex items-center gap-2 min-w-0">
                <span style={{ color: isActive ? theme.accentHex : theme.textSecondary }}>
                  {getTabIcon(tab.view)}
                </span>
                <span className="text-xs font-medium truncate">{tab.title}</span>
              </div>

              <button
                type="button"
                aria-label={`Close ${tab.title}`}
                onClick={(e) => {
                  e.stopPropagation();
                  onCloseTab(tab.id);
                }}
                className="p-0.5 rounded opacity-60 hover:opacity-100 transition-opacity shrink-0"
                style={{ color: isActive ? theme.textPrimary : theme.textSecondary }}
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          );
        })}
      </div>

      {/* Scroll Right Button */}
      {tabs.length > 5 && (
        <button
          type="button"
          onClick={() => scrollTabs(1)}
          aria-label="Scroll tabs right"
          className="p-1.5 rounded-lg transition-colors hover:opacity-80 shrink-0"
          style={{ color: theme.textSecondary }}
        >
          <ChevronRight className="w-4 h-4" />
        </button>
      )}

      {/* New Tab + Button */}
      <button
        type="button"
        onClick={() => onNewTab('search')}
        title="Open new Freddy's tab"
        aria-label="New tab"
        className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg border text-xs font-medium transition-colors hover:brightness-110 shrink-0 whitespace-nowrap"
        style={{
          backgroundColor: theme.accentSoft,
          borderColor: theme.borderColor,
          color: theme.accentHex,
        }}
      >
        <Plus className="w-4 h-4" />
        <span className="hidden sm:inline">New Tab</span>
      </button>

      {/* Quick Tab Switcher Dropdown for managing many open tabs */}
      <div className="relative shrink-0">
        <button
          type="button"
          onClick={() => setShowTabList((p) => !p)}
          title="All open tabs"
          className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs font-medium tabular-nums transition-colors hover:opacity-90 whitespace-nowrap"
          style={{
            backgroundColor: theme.isDark ? 'rgba(255,255,255,0.04)' : 'rgba(15,23,42,0.05)',
            borderColor: theme.borderColor,
            color: theme.textSecondary,
          }}
        >
          <Layers className="w-3.5 h-3.5" />
          <span>{tabs.length}</span>
          <ChevronDown className="w-3 h-3" />
        </button>

        {showTabList && (
          <>
            <div className="fixed inset-0 z-40" onClick={() => setShowTabList(false)} />
            <div
              className="absolute right-0 mt-2 w-64 rounded-xl border shadow-2xl p-1.5 z-50 backdrop-blur-xl max-h-80 overflow-y-auto freddy-scroll"
              style={{
                backgroundColor: theme.elevatedBg,
                borderColor: theme.borderColor,
              }}
            >
              <div
                className="px-2.5 py-1.5 text-[11px] font-semibold flex items-center justify-between"
                style={{ color: theme.textSecondary }}
              >
                <span>Open Tabs ({tabs.length})</span>
                <button
                  type="button"
                  onClick={() => {
                    onNewTab('search');
                    setShowTabList(false);
                  }}
                  className="hover:underline"
                  style={{ color: theme.accentHex }}
                >
                  + Add
                </button>
              </div>
              {tabs.map((tab) => {
                const active = tab.id === activeTabId;
                return (
                  <div
                    key={tab.id}
                    className="flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg cursor-pointer text-xs transition-colors"
                    style={{
                      backgroundColor: active ? theme.accentSoft : 'transparent',
                      color: active ? theme.textPrimary : theme.textSecondary,
                    }}
                    onClick={() => {
                      onSelectTab(tab.id);
                      setShowTabList(false);
                    }}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span style={{ color: active ? theme.accentHex : theme.textSecondary }}>
                        {getTabIcon(tab.view)}
                      </span>
                      <span className="truncate font-medium">{tab.title}</span>
                    </div>
                    {tabs.length > 1 && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onCloseTab(tab.id);
                        }}
                        className="p-0.5 rounded hover:opacity-100 opacity-60"
                        aria-label={`Close ${tab.title}`}
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </>
        )}
      </div>
    </div>
  );
};
