import React from 'react';
import {
  ArrowRight,
  Bot,
  Calculator,
  Compass,
  ExternalLink,
  Gamepad2,
  Globe,
  Headphones,
  MessageSquare,
  Search,
  Settings,
  ShieldCheck,
  Sparkles,
  X,
} from 'lucide-react';
import {
  AI_PERSONAS,
  GAMES_CATALOG,
  INITIAL_DISCORD_CHANNELS,
  INITIAL_TRACKS,
} from '../data/portalCatalog';
import { GOOGLE_PRODUCTS } from '../data/googleProducts';
import type { SearchEngineConfig } from '../data/searchEngines';
import type { ThemeConfig } from '../data/themes';
import type {
  GameCategory,
  MusicTrack,
  SearchBehavior,
  SearchMode,
  SearchState,
  TabView,
} from '../types';
import { normalizeUrlInput, ProxyBrowserView } from './ProxyBrowserView';

interface SearchHomeProps {
  theme: ThemeConfig;
  searchState: SearchState;
  proxyUrl: string | null;
  proxyHistory: string[];
  proxyHistoryIndex: number;
  activeEngine: SearchEngineConfig;
  searchBehavior: SearchBehavior;
  onOpenSettings: () => void;
  onUpdateSearch: (patch: Partial<SearchState>) => void;
  onSubmitWebSearch: (query: string) => void;
  onOpenInProxy: (url: string) => void;
  onProxyBack: () => void;
  onProxyForward: () => void;
  onExitProxy: () => void;
  onOpenProxyInNewTab: (url: string) => void;
  onNavigateView: (view: TabView, options?: { gamesFilter?: GameCategory; gameId?: string; aiPrompt?: string; channelId?: 'general' | 'gn-math' | 'lumin-games' | 'ai-prompts' }) => void;
  onOpenNewTab: (view: TabView) => void;
  onPlayTrack: (track: MusicTrack) => void;
}

function looksLikeUrlOrDomain(input: string): boolean {
  const trimmed = input.trim();
  if (!trimmed || /\s/.test(trimmed)) return false;
  if (/^https?:\/\//i.test(trimmed)) return true;
  return /^[a-z0-9-]+(\.[a-z0-9-]+)+(\/.*)?$/i.test(trimmed);
}

export const SearchHome: React.FC<SearchHomeProps> = ({
  theme,
  searchState,
  proxyUrl,
  proxyHistory,
  proxyHistoryIndex,
  activeEngine,
  searchBehavior,
  onOpenSettings,
  onUpdateSearch,
  onSubmitWebSearch,
  onOpenInProxy,
  onProxyBack,
  onProxyForward,
  onExitProxy,
  onOpenProxyInNewTab,
  onNavigateView,
  onOpenNewTab,
  onPlayTrack,
}) => {
  if (proxyUrl) {
    return (
      <ProxyBrowserView
        theme={theme}
        proxyUrl={proxyUrl}
        canGoBack={proxyHistoryIndex > 0}
        canGoForward={proxyHistoryIndex < proxyHistory.length - 1}
        onNavigateUrl={onOpenInProxy}
        onBack={onProxyBack}
        onForward={onProxyForward}
        onExitProxy={onExitProxy}
        onOpenInNewTab={onOpenProxyInNewTab}
      />
    );
  }

  const { query, mode, submittedQuery, isLoading, error, instantAnswer, webResults, liveFetched } =
    searchState;

  const trimmed = query.trim().toLowerCase();

  // Portal search matches across Games, Music, Channels, and AI Personas
  const matchingGames = GAMES_CATALOG.filter(
    (g) =>
      !trimmed ||
      g.title.toLowerCase().includes(trimmed) ||
      g.genre.toLowerCase().includes(trimmed) ||
      g.platform.toLowerCase().includes(trimmed) ||
      g.description.toLowerCase().includes(trimmed)
  );

  const matchingTracks = INITIAL_TRACKS.filter(
    (t) =>
      !trimmed ||
      t.title.toLowerCase().includes(trimmed) ||
      t.artist.toLowerCase().includes(trimmed) ||
      t.genre.toLowerCase().includes(trimmed)
  );

  const matchingChannels = INITIAL_DISCORD_CHANNELS.filter(
    (c) =>
      !trimmed ||
      c.name.toLowerCase().includes(trimmed) ||
      c.topic.toLowerCase().includes(trimmed)
  );

  const matchingPersonas = AI_PERSONAS.filter(
    (p) =>
      !trimmed ||
      p.name.toLowerCase().includes(trimmed) ||
      p.description.toLowerCase().includes(trimmed)
  );

  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedInput = query.trim();
    if (!trimmedInput) return;
    if (mode === 'web') {
      if (looksLikeUrlOrDomain(trimmedInput)) {
        onOpenInProxy(normalizeUrlInput(trimmedInput));
      } else {
        onSubmitWebSearch(trimmedInput);
      }
    }
  };

  const handleModeChange = (nextMode: SearchMode) => {
    onUpdateSearch({ mode: nextMode });
  };

  const shortcuts = [
    {
      id: 'gn-math',
      title: 'GN-Math',
      subtitle: 'Math & arcade games',
      icon: Calculator,
      onClick: () => onNavigateView('games', { gamesFilter: 'gn-math' }),
    },
    {
      id: 'lumin',
      title: 'Lumin SDK Games',
      subtitle: 'WebGL & canvas titles',
      icon: Gamepad2,
      onClick: () => onNavigateView('games', { gamesFilter: 'lumin' }),
    },
    {
      id: 'soundcloud',
      title: 'SoundCloud',
      subtitle: 'Streams & focus beats',
      icon: Headphones,
      onClick: () => onNavigateView('music'),
    },
    {
      id: 'discord',
      title: 'Discord Chat',
      subtitle: 'Live channel rooms',
      icon: MessageSquare,
      onClick: () => onNavigateView('chat'),
    },
    {
      id: 'ai-agent',
      title: 'AI Agent',
      subtitle: 'Homework, code & guides',
      icon: Bot,
      onClick: () => onNavigateView('ai'),
    },
  ];

  const hasWebResults = mode === 'web' && (submittedQuery.length > 0 || isLoading);

  return (
    <div className="flex-1 overflow-y-auto freddy-scroll px-4 sm:px-8 py-8 sm:py-12">
      <div className="max-w-4xl mx-auto">
        {/* Centered Brand & Search Box */}
        <div className={`transition-all duration-200 ${hasWebResults ? 'mb-8' : 'mt-4 sm:mt-10 mb-10'}`}>
          <div className="text-center mb-6">
            <h1 className="font-display text-4xl sm:text-5xl font-extrabold tracking-tight">
              Freddy&apos;s
            </h1>
            <p className="text-sm mt-2" style={{ color: theme.textSecondary }}>
              Search the open web, jump into games, stream audio, or launch an AI session in any tab.
            </p>
          </div>

          {/* Search Mode Toggle & Active Engine Indicator */}
          <div className="flex flex-wrap items-center justify-center gap-2 mb-4">
            <div
              className="inline-flex items-center gap-1 p-1 rounded-xl border backdrop-blur-md"
              style={{
                backgroundColor: theme.cardBg,
                borderColor: theme.borderColor,
              }}
            >
              <button
                type="button"
                onClick={() => handleModeChange('web')}
                className="flex items-center gap-2 px-4 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap"
                style={{
                  backgroundColor: mode === 'web' ? theme.accentHex : 'transparent',
                  color: mode === 'web' ? theme.accentContrastText : theme.textSecondary,
                }}
              >
                <Globe className="w-3.5 h-3.5" />
                Web Search
              </button>
              <button
                type="button"
                onClick={() => handleModeChange('portal')}
                className="flex items-center gap-2 px-4 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap"
                style={{
                  backgroundColor: mode === 'portal' ? theme.accentHex : 'transparent',
                  color: mode === 'portal' ? theme.accentContrastText : theme.textSecondary,
                }}
              >
                <Compass className="w-3.5 h-3.5" />
                Portal Search
              </button>
            </div>

            <button
              type="button"
              onClick={onOpenSettings}
              className="flex items-center gap-1.5 px-3 py-2 rounded-xl border backdrop-blur-md text-xs font-medium hover:opacity-90 whitespace-nowrap"
              style={{
                backgroundColor: theme.cardBg,
                borderColor: theme.borderColor,
                color: theme.textSecondary,
              }}
              title="Change default search engine or theme"
            >
              <Settings className="w-3.5 h-3.5" style={{ color: theme.accentHex }} />
              <span>Engine: <strong style={{ color: theme.textPrimary }}>{activeEngine.name}</strong></span>
            </button>
          </div>

          {/* Main Search Form */}
          <form onSubmit={handleFormSubmit} className="max-w-2xl mx-auto">
            <div
              className="flex items-center gap-2 px-4 py-2.5 rounded-2xl border backdrop-blur-xl shadow-lg transition-all"
              style={{
                backgroundColor: theme.cardBg,
                borderColor: theme.borderColor,
              }}
            >
              <Search className="w-5 h-5 shrink-0" style={{ color: theme.accentHex }} />
              <input
                type="text"
                value={query}
                onChange={(e) => onUpdateSearch({ query: e.target.value })}
                placeholder={
                  mode === 'web'
                    ? searchBehavior === 'new-tab'
                      ? `Search on ${activeEngine.name} or enter a URL (opens proxy tab)...`
                      : `Search with ${activeEngine.name} or paste any website URL to proxy...`
                    : 'Filter built-in games, music tracks, channels, and AI tools...'
                }
                className="flex-1 bg-transparent text-sm sm:text-base outline-none min-w-0"
                style={{ color: theme.textPrimary }}
              />
              {query && (
                <button
                  type="button"
                  onClick={() =>
                    onUpdateSearch({
                      query: '',
                      submittedQuery: '',
                      webResults: [],
                      instantAnswer: null,
                      error: null,
                    })
                  }
                  aria-label="Clear search"
                  className="p-1.5 rounded-lg hover:opacity-80"
                  style={{ color: theme.textSecondary }}
                >
                  <X className="w-4 h-4" />
                </button>
              )}
              {mode === 'web' && (
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl text-xs font-semibold transition-opacity hover:opacity-90 shrink-0 whitespace-nowrap"
                  style={{
                    backgroundColor: theme.accentHex,
                    color: theme.accentContrastText,
                  }}
                >
                  Search
                </button>
              )}
            </div>
          </form>
        </div>

        {/* Shortcut Tiles (shown on default home or when no web query is active) */}
        {mode === 'web' && !hasWebResults && (
          <div className="max-w-3xl mx-auto">
            <h2
              className="text-xs font-semibold mb-3 px-1"
              style={{ color: theme.textSecondary }}
            >
              Quick Launch
            </h2>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
              {shortcuts.map((item) => {
                const Icon = item.icon;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={item.onClick}
                    className="group text-left p-4 rounded-2xl border backdrop-blur-xl transition-all duration-150 hover:-translate-y-0.5"
                    style={{
                      backgroundColor: theme.cardBg,
                      borderColor: theme.borderColor,
                    }}
                  >
                    <div
                      className="w-10 h-10 rounded-xl flex items-center justify-center mb-3 transition-transform duration-150 group-hover:scale-105"
                      style={{
                        backgroundColor: theme.accentSoft,
                        color: theme.accentHex,
                      }}
                    >
                      <Icon className="w-5 h-5" />
                    </div>
                    <div className="font-display text-sm font-semibold truncate">{item.title}</div>
                    <div className="text-xs mt-0.5 truncate" style={{ color: theme.textSecondary }}>
                      {item.subtitle}
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Google Products Proxy Suite */}
            <div className="mt-7">
              <div className="flex items-center justify-between mb-3 px-1">
                <h2 className="text-xs font-semibold" style={{ color: theme.textSecondary }}>
                  Google Products (Proxy)
                </h2>
                <span className="text-[11px]" style={{ color: theme.textSecondary }}>
                  Opens inside active tab
                </span>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-2.5">
                {GOOGLE_PRODUCTS.map((product) => (
                  <button
                    key={product.id}
                    type="button"
                    onClick={() => onOpenInProxy(product.url)}
                    className="group text-left px-3.5 py-3 rounded-xl border backdrop-blur-xl transition-all duration-150 hover:-translate-y-0.5 flex items-center justify-between gap-2"
                    style={{
                      backgroundColor: theme.cardBg,
                      borderColor: theme.borderColor,
                    }}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span
                        className="w-7 h-7 rounded-lg flex items-center justify-center text-white font-display font-bold text-xs shrink-0"
                        style={{ backgroundColor: product.accent }}
                      >
                        {product.name.replace(/^Google\s+/, '')[0]}
                      </span>
                      <div className="min-w-0">
                        <div className="text-xs font-semibold truncate">{product.name}</div>
                        <div className="text-[11px] truncate" style={{ color: theme.textSecondary }}>
                          {product.category}
                        </div>
                      </div>
                    </div>
                    <ArrowRight
                      className="w-3.5 h-3.5 shrink-0 opacity-50 group-hover:opacity-100 transition-opacity"
                      style={{ color: theme.accentHex }}
                    />
                  </button>
                ))}
              </div>
            </div>

            <div className="mt-7 flex flex-wrap items-center justify-center gap-3 text-xs" style={{ color: theme.textSecondary }}>
              <span>Try searching or proxying:</span>
              {['Quantum mechanics', 'TypeScript generics', 'Solar system'].map((sample) => (
                <button
                  key={sample}
                  type="button"
                  onClick={() => {
                    onUpdateSearch({ query: sample });
                    onSubmitWebSearch(sample);
                  }}
                  className="px-3 py-1.5 rounded-lg border hover:opacity-90 transition-opacity"
                  style={{
                    backgroundColor: theme.cardBg,
                    borderColor: theme.borderColor,
                    color: theme.textPrimary,
                  }}
                >
                  {sample}
                </button>
              ))}
              <button
                type="button"
                onClick={() => onOpenInProxy('https://en.wikipedia.org/wiki/Main_Page')}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border hover:opacity-90 transition-opacity"
                style={{
                  backgroundColor: theme.accentSoft,
                  borderColor: theme.borderColor,
                  color: theme.accentHex,
                }}
              >
                <ShieldCheck className="w-3.5 h-3.5" />
                <span>Wikipedia (Proxy)</span>
              </button>
            </div>
          </div>
        )}

        {/* Web Search Results View */}
        {mode === 'web' && hasWebResults && (
          <div className="max-w-3xl mx-auto space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="text-xs" style={{ color: theme.textSecondary }}>
                {isLoading ? (
                  <span>Searching for &ldquo;{query}&rdquo;...</span>
                ) : (
                  <span>
                    Results for <strong style={{ color: theme.textPrimary }}>&ldquo;{submittedQuery}&rdquo;</strong>
                    <span className="mx-1.5" aria-hidden="true">·</span>
                    <span>{liveFetched ? 'Live Web Index' : 'Curated Web Index'}</span>
                  </span>
                )}
              </div>

              {submittedQuery && !isLoading && (
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => onOpenInProxy(activeEngine.buildUrl(submittedQuery))}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-semibold transition-opacity hover:opacity-90"
                    style={{
                      backgroundColor: theme.cardBg,
                      borderColor: theme.borderColor,
                      color: theme.textPrimary,
                    }}
                  >
                    <ShieldCheck className="w-3.5 h-3.5" style={{ color: theme.accentHex }} />
                    Load {activeEngine.name} in Proxy
                  </button>
                  <button
                    type="button"
                    onClick={() => onNavigateView('ai', { aiPrompt: submittedQuery })}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-semibold transition-opacity hover:opacity-90"
                    style={{
                      backgroundColor: theme.accentSoft,
                      borderColor: theme.borderColor,
                      color: theme.accentHex,
                    }}
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    Ask Freddy AI about this
                  </button>
                </div>
              )}
            </div>

            {isLoading && (
              <div className="space-y-3">
                {[1, 2, 3].map((n) => (
                  <div
                    key={n}
                    className="p-5 rounded-2xl border backdrop-blur-xl animate-pulse"
                    style={{ backgroundColor: theme.cardBg, borderColor: theme.borderColor }}
                  >
                    <div className="h-3 w-40 rounded bg-slate-500/20 mb-3" />
                    <div className="h-4 w-2/3 rounded bg-slate-500/25 mb-2" />
                    <div className="h-3 w-full rounded bg-slate-500/15" />
                  </div>
                ))}
              </div>
            )}

            {error && !isLoading && (
              <div
                className="p-4 rounded-xl border text-sm text-rose-400"
                style={{ backgroundColor: theme.cardBg, borderColor: theme.borderColor }}
              >
                {error}
              </div>
            )}

            {!isLoading && instantAnswer && (
              <div
                className="p-5 rounded-2xl border backdrop-blur-xl"
                style={{
                  backgroundColor: theme.cardBg,
                  borderColor: theme.accentHex,
                }}
              >
                <div className="text-xs font-semibold mb-1.5" style={{ color: theme.accentHex }}>
                  Instant Summary · {instantAnswer.source || 'Web Reference'}
                </div>
                <h3 className="font-display text-lg font-bold mb-1.5">{instantAnswer.title}</h3>
                <p className="text-sm leading-relaxed" style={{ color: theme.textSecondary }}>
                  {instantAnswer.summary}
                </p>
                {instantAnswer.url && (
                  <div className="mt-3 flex flex-wrap items-center gap-4">
                    <button
                      type="button"
                      onClick={() => onOpenInProxy(instantAnswer.url!)}
                      className="inline-flex items-center gap-1.5 text-xs font-semibold hover:underline"
                      style={{ color: theme.accentHex }}
                    >
                      <ShieldCheck className="w-3.5 h-3.5" />
                      Open source in Proxy
                    </button>
                    <a
                      href={instantAnswer.url}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 text-xs hover:underline"
                      style={{ color: theme.textSecondary }}
                    >
                      External <ExternalLink className="w-3 h-3" />
                    </a>
                  </div>
                )}
              </div>
            )}

            {!isLoading &&
              webResults.map((item) => (
                <div
                  key={item.id}
                  onClick={() => onOpenInProxy(item.url)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      onOpenInProxy(item.url);
                    }
                  }}
                  className="cursor-pointer p-5 rounded-2xl border backdrop-blur-xl transition-all duration-150 hover:-translate-y-0.5"
                  style={{
                    backgroundColor: theme.cardBg,
                    borderColor: theme.borderColor,
                  }}
                >
                  <div className="flex items-center justify-between gap-2 text-xs mb-1" style={{ color: theme.textSecondary }}>
                    <div className="flex items-center gap-2 min-w-0">
                      <span>{item.source}</span>
                      <span aria-hidden="true">·</span>
                      <span className="truncate font-mono text-[11px]">{item.displayUrl}</span>
                    </div>
                    <span className="text-[11px] font-medium shrink-0" style={{ color: theme.accentHex }}>
                      Proxy
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-3">
                    <h3 className="font-display text-base font-semibold" style={{ color: theme.accentHex }}>
                      {item.title}
                    </h3>
                    <a
                      href={item.url}
                      target="_blank"
                      rel="noreferrer"
                      onClick={(e) => e.stopPropagation()}
                      title="Open externally outside proxy"
                      className="p-1.5 rounded-lg hover:bg-white/10 shrink-0"
                      style={{ color: theme.textSecondary }}
                    >
                      <ExternalLink className="w-4 h-4" />
                    </a>
                  </div>
                  <p className="text-sm mt-1.5 leading-relaxed" style={{ color: theme.textSecondary }}>
                    {item.snippet}
                  </p>
                </div>
              ))}
          </div>
        )}

        {/* Portal Search Results View */}
        {mode === 'portal' && (
          <div className="max-w-4xl mx-auto space-y-6">
            {/* Games Matches */}
            <section>
              <div className="flex items-center justify-between mb-3">
                <h2 className="font-display text-sm font-semibold">
                  Games Hub ({matchingGames.length})
                </h2>
                <button
                  type="button"
                  onClick={() => onOpenNewTab('games')}
                  className="text-xs font-medium hover:underline"
                  style={{ color: theme.accentHex }}
                >
                  Open Games in New Tab
                </button>
              </div>
              {matchingGames.length === 0 ? (
                <p className="text-xs" style={{ color: theme.textSecondary }}>
                  No matching games found.
                </p>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  {matchingGames.map((game) => (
                    <button
                      key={game.id}
                      type="button"
                      onClick={() =>
                        onNavigateView('games', {
                          gamesFilter: game.platform,
                          gameId: game.id,
                        })
                      }
                      className="text-left p-4 rounded-xl border backdrop-blur-xl transition-all hover:-translate-y-0.5"
                      style={{ backgroundColor: theme.cardBg, borderColor: theme.borderColor }}
                    >
                      <div className="text-xs mb-1" style={{ color: theme.textSecondary }}>
                        {game.platform === 'gn-math' ? 'GN-Math' : 'Lumin SDK'} · {game.genre}
                      </div>
                      <div className="font-display font-semibold text-sm flex items-center justify-between gap-2">
                        <span>{game.title}</span>
                        <ArrowRight className="w-3.5 h-3.5" style={{ color: theme.accentHex }} />
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </section>

            {/* Music & Channels */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <section>
                <h2 className="font-display text-sm font-semibold mb-3">
                  Music Tracks ({matchingTracks.length})
                </h2>
                <div className="space-y-2">
                  {matchingTracks.map((track) => (
                    <button
                      key={track.id}
                      type="button"
                      onClick={() => {
                        onPlayTrack(track);
                        onNavigateView('music');
                      }}
                      className="w-full text-left px-4 py-3 rounded-xl border backdrop-blur-xl flex items-center justify-between gap-3 hover:opacity-95"
                      style={{ backgroundColor: theme.cardBg, borderColor: theme.borderColor }}
                    >
                      <div className="min-w-0">
                        <div className="text-sm font-semibold truncate">{track.title}</div>
                        <div className="text-xs truncate" style={{ color: theme.textSecondary }}>
                          {track.artist} · {track.genre}
                        </div>
                      </div>
                      <Headphones className="w-4 h-4 shrink-0" style={{ color: theme.accentHex }} />
                    </button>
                  ))}
                </div>
              </section>

              <section>
                <h2 className="font-display text-sm font-semibold mb-3">
                  Discord Channels &amp; AI Tools ({matchingChannels.length + matchingPersonas.length})
                </h2>
                <div className="space-y-2">
                  {matchingChannels.map((ch) => (
                    <button
                      key={ch.id}
                      type="button"
                      onClick={() => onNavigateView('chat', { channelId: ch.id })}
                      className="w-full text-left px-4 py-3 rounded-xl border backdrop-blur-xl flex items-center justify-between gap-3"
                      style={{ backgroundColor: theme.cardBg, borderColor: theme.borderColor }}
                    >
                      <div className="min-w-0">
                        <div className="text-sm font-semibold">#{ch.name}</div>
                        <div className="text-xs truncate" style={{ color: theme.textSecondary }}>
                          {ch.topic}
                        </div>
                      </div>
                      <MessageSquare className="w-4 h-4 shrink-0" style={{ color: theme.accentHex }} />
                    </button>
                  ))}
                  {matchingPersonas.map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => onNavigateView('ai')}
                      className="w-full text-left px-4 py-3 rounded-xl border backdrop-blur-xl flex items-center justify-between gap-3"
                      style={{ backgroundColor: theme.cardBg, borderColor: theme.borderColor }}
                    >
                      <div className="min-w-0">
                        <div className="text-sm font-semibold">{p.name}</div>
                        <div className="text-xs truncate" style={{ color: theme.textSecondary }}>
                          {p.description}
                        </div>
                      </div>
                      <Bot className="w-4 h-4 shrink-0" style={{ color: theme.accentHex }} />
                    </button>
                  ))}
                </div>
              </section>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
