import React, { useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Calculator,
  ExternalLink,
  Gamepad2,
  Maximize2,
  Minimize2,
  Play,
  RotateCw,
  Search,
  ShieldCheck,
} from 'lucide-react';
import { GAMES_CATALOG } from '../data/portalCatalog';
import type { ThemeConfig } from '../data/themes';
import type { GameCategory } from '../types';
import { CanvasMiniGame } from './CanvasMiniGame';

interface GamesHubViewProps {
  theme: ThemeConfig;
  filter: GameCategory;
  activeGameId: string | null;
  onChangeFilter: (filter: GameCategory) => void;
  onSelectGame: (gameId: string | null) => void;
}

export const GamesHubView: React.FC<GamesHubViewProps> = ({
  theme,
  filter,
  activeGameId,
  onChangeFilter,
  onSelectGame,
}) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [isTheaterExpanded, setIsTheaterExpanded] = useState(false);
  const [customEmbedUrl, setCustomEmbedUrl] = useState('');
  const [activeIframeUrl, setActiveIframeUrl] = useState<string | null>(null);
  const [useProxy, setUseProxy] = useState(true);
  const [useLuminProxy, setUseLuminProxy] = useState(false);
  const [luminNonce, setLuminNonce] = useState(0);
  const [iframeFailed, setIframeFailed] = useState(false);
  const theaterRef = useRef<HTMLDivElement | null>(null);

  const selectedGame = GAMES_CATALOG.find((g) => g.id === activeGameId) ?? null;

  const filteredGames = GAMES_CATALOG.filter((g) => {
    const matchesCat = filter === 'all' || g.platform === filter;
    const q = searchTerm.trim().toLowerCase();
    const matchesText =
      !q ||
      g.title.toLowerCase().includes(q) ||
      g.genre.toLowerCase().includes(q) ||
      g.description.toLowerCase().includes(q);
    return matchesCat && matchesText;
  });

  const handleOpenGame = (gameId: string) => {
    const found = GAMES_CATALOG.find((g) => g.id === gameId);
    setIframeFailed(false);
    setActiveIframeUrl(found?.embedUrl ?? null);
    setCustomEmbedUrl(found?.embedUrl ?? '');
    onSelectGame(gameId);
  };

  const handleFullscreen = async () => {
    const el = theaterRef.current;
    if (!el) return;
    try {
      if (document.fullscreenElement) {
        await document.exitFullscreen();
        setIsTheaterExpanded(false);
      } else if (el.requestFullscreen) {
        await el.requestFullscreen();
        setIsTheaterExpanded(true);
      } else {
        setIsTheaterExpanded((p) => !p);
      }
    } catch {
      setIsTheaterExpanded((p) => !p);
    }
  };

  const handleLoadCustomEmbed = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = customEmbedUrl.trim();
    if (!trimmed) return;
    const normalized = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
    setIframeFailed(false);
    setActiveIframeUrl(normalized);
  };

  // Theater Mode for an active game
  if (selectedGame) {
    return (
      <div
        ref={theaterRef}
        className={`flex-1 flex flex-col min-h-0 ${
          isTheaterExpanded ? 'fixed inset-0 z-50' : ''
        }`}
        style={{ backgroundColor: isTheaterExpanded ? theme.shellBg : 'transparent' }}
      >
        {/* Theater Control Bar */}
        <div
          className="px-4 sm:px-6 py-3 border-b backdrop-blur-xl flex flex-wrap items-center justify-between gap-3"
          style={{ backgroundColor: theme.chromeBg, borderColor: theme.borderColor }}
        >
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => {
                if (document.fullscreenElement) {
                  void document.exitFullscreen();
                }
                setIsTheaterExpanded(false);
                onSelectGame(null);
              }}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-semibold hover:opacity-90 shrink-0"
              style={{ borderColor: theme.borderColor, color: theme.textPrimary }}
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>All Games</span>
            </button>

            <div className="min-w-0">
              <div className="font-display font-bold text-sm truncate">{selectedGame.title}</div>
              <div className="text-xs truncate" style={{ color: theme.textSecondary }}>
                {selectedGame.platform === 'gn-math' ? 'GN-Math' : 'Lumin SDK'} · {selectedGame.genre}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {selectedGame.engineType === 'lumin-sdk' && (
              <>
                <button
                  type="button"
                  onClick={() => setLuminNonce((n) => n + 1)}
                  className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs font-semibold hover:opacity-90"
                  style={{ borderColor: theme.borderColor, color: theme.textPrimary }}
                  title="Reload Lumin SDK"
                >
                  <RotateCw className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Reload</span>
                </button>
                <button
                  type="button"
                  onClick={() => setUseLuminProxy((p) => !p)}
                  className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs font-semibold whitespace-nowrap"
                  style={{
                    borderColor: useLuminProxy ? theme.accentHex : theme.borderColor,
                    backgroundColor: useLuminProxy ? theme.accentSoft : 'transparent',
                    color: useLuminProxy ? theme.accentHex : theme.textSecondary,
                  }}
                  title="Route Lumin SDK script and requests through Freddy's built-in proxy if blocked"
                >
                  <ShieldCheck className="w-3.5 h-3.5" />
                  <span>Proxy: {useLuminProxy ? 'ON' : 'OFF'}</span>
                </button>
              </>
            )}

            {selectedGame.engineType === 'iframe' && (
              <>
                <form onSubmit={handleLoadCustomEmbed} className="hidden md:flex items-center gap-1.5">
                  <input
                    type="text"
                    value={customEmbedUrl}
                    onChange={(e) => setCustomEmbedUrl(e.target.value)}
                    placeholder="https://..."
                    className="w-52 px-2.5 py-1.5 rounded-lg border text-xs outline-none"
                    style={{
                      backgroundColor: theme.isDark
                        ? 'rgba(9, 13, 22, 0.7)'
                        : 'rgba(255, 255, 255, 0.9)',
                      borderColor: theme.borderColor,
                      color: theme.textPrimary,
                    }}
                  />
                  <button
                    type="submit"
                    className="px-2.5 py-1.5 rounded-lg border text-xs font-semibold"
                    style={{
                      borderColor: theme.borderColor,
                      backgroundColor: theme.accentSoft,
                      color: theme.accentHex,
                    }}
                  >
                    Load URL
                  </button>
                </form>

                <button
                  type="button"
                  onClick={() => {
                    setIframeFailed(false);
                    setUseProxy((p) => !p);
                  }}
                  className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs font-semibold whitespace-nowrap"
                  style={{
                    borderColor: useProxy ? theme.accentHex : theme.borderColor,
                    backgroundColor: useProxy ? theme.accentSoft : 'transparent',
                    color: useProxy ? theme.accentHex : theme.textSecondary,
                  }}
                  title="Toggle loading external game frames through Freddy's built-in proxy"
                >
                  <ShieldCheck className="w-3.5 h-3.5" />
                  <span>Proxy: {useProxy ? 'ON' : 'OFF'}</span>
                </button>
              </>
            )}

            <button
              type="button"
              onClick={() => void handleFullscreen()}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-opacity hover:opacity-90 whitespace-nowrap"
              style={{
                backgroundColor: theme.accentHex,
                color: theme.accentContrastText,
              }}
            >
              {isTheaterExpanded ? (
                <>
                  <Minimize2 className="w-3.5 h-3.5" />
                  <span>Exit Fullscreen</span>
                </>
              ) : (
                <>
                  <Maximize2 className="w-3.5 h-3.5" />
                  <span>Fullscreen</span>
                </>
              )}
            </button>
          </div>
        </div>

        {/* Game Viewport */}
        <div className="flex-1 flex flex-col min-h-0 overflow-y-auto freddy-scroll">
          {selectedGame.engineType === 'lumin-sdk' ? (
            <div className="flex-1 flex flex-col p-3 sm:p-5 min-h-[520px]">
              <div
                className="flex-1 relative rounded-2xl border overflow-hidden bg-[#090d16]"
                style={{ borderColor: theme.borderColor }}
              >
                <iframe
                  key={`lumin-theater-${useLuminProxy}-${luminNonce}`}
                  src={`/api/lumin-embed?proxy=${useLuminProxy ? '1' : '0'}&_n=${luminNonce}`}
                  title="Lumin SDK Arcade"
                  className="w-full h-full min-h-[540px] border-0 block"
                  sandbox="allow-scripts allow-same-origin allow-forms allow-popups allow-popups-to-escape-sandbox"
                  allow="fullscreen; autoplay"
                />
              </div>
            </div>
          ) : selectedGame.engineType !== 'iframe' ? (
            <CanvasMiniGame game={selectedGame} theme={theme} />
          ) : (
            <div className="flex-1 flex flex-col p-4 sm:p-6 min-h-[420px]">
              <div
                className="flex-1 relative rounded-2xl border overflow-hidden bg-slate-950"
                style={{ borderColor: theme.borderColor }}
              >
                {activeIframeUrl && !iframeFailed ? (
                  <iframe
                    src={
                      useProxy
                        ? `/api/proxy?url=${encodeURIComponent(activeIframeUrl)}`
                        : activeIframeUrl
                    }
                    title={selectedGame.title}
                    className="w-full h-full min-h-[460px] border-0"
                    sandbox="allow-scripts allow-same-origin allow-forms allow-popups"
                    allow="fullscreen; autoplay"
                    onError={() => setIframeFailed(true)}
                  />
                ) : (
                  <div className="absolute inset-0 flex flex-col items-center justify-center p-6 text-center text-slate-200">
                    <AlertTriangle className="w-10 h-10 text-amber-400 mb-3" />
                    <h3 className="font-display text-lg font-bold mb-1">
                      External Frame Restricted
                    </h3>
                    <p className="text-xs text-slate-400 max-w-md mb-4">
                      This external host blocks iframe embedding via X-Frame-Options or CSP. You can
                      open the title externally or switch to any built-in HTML5 Canvas game.
                    </p>
                    <div className="flex flex-wrap items-center justify-center gap-2">
                      {activeIframeUrl && (
                        <a
                          href={activeIframeUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="px-4 py-2 rounded-xl text-xs font-semibold flex items-center gap-1.5"
                          style={{
                            backgroundColor: theme.accentHex,
                            color: theme.accentContrastText,
                          }}
                        >
                          <ExternalLink className="w-3.5 h-3.5" />
                          Open in New Window
                        </a>
                      )}
                      <button
                        type="button"
                        onClick={() => handleOpenGame('gn-prime-dash')}
                        className="px-4 py-2 rounded-xl border border-white/15 text-xs font-semibold hover:bg-white/5"
                      >
                        Play Prime Dash Instead
                      </button>
                    </div>
                  </div>
                )}
              </div>

              <div
                className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs"
                style={{ color: theme.textSecondary }}
              >
                <span>
                  If a site displays a blank box due to browser frame policies, click{' '}
                  <strong style={{ color: theme.textPrimary }}>Open Externally</strong> or try a
                  built-in Canvas game.
                </span>
                {activeIframeUrl && (
                  <a
                    href={activeIframeUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 font-semibold hover:underline"
                    style={{ color: theme.accentHex }}
                  >
                    Open Externally <ExternalLink className="w-3 h-3" />
                  </a>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    );
  }

  // Filterable Games Catalog View
  return (
    <div className="flex-1 overflow-y-auto freddy-scroll px-4 sm:px-8 py-6">
      <div className="max-w-5xl mx-auto">
        <div className="flex flex-wrap items-end justify-between gap-4 mb-6">
          <div>
            <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight">
              Games Hub
            </h2>
            <p className="text-sm mt-1" style={{ color: theme.textSecondary }}>
              Play GN-Math arcade challenges and Lumin SDK web games right inside this tab.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {/* Search Filter */}
            <div
              className="flex items-center gap-2 px-3 py-1.5 rounded-xl border backdrop-blur-md"
              style={{ backgroundColor: theme.cardBg, borderColor: theme.borderColor }}
            >
              <Search className="w-4 h-4" style={{ color: theme.textSecondary }} />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Filter games..."
                className="bg-transparent text-xs outline-none w-36 sm:w-44"
                style={{ color: theme.textPrimary }}
              />
            </div>

            {/* Category Filter Segmented Control */}
            <div
              className="inline-flex items-center gap-1 p-1 rounded-xl border backdrop-blur-md"
              style={{ backgroundColor: theme.cardBg, borderColor: theme.borderColor }}
            >
              {(
                [
                  { id: 'all', label: 'All Games' },
                  { id: 'gn-math', label: 'GN-Math' },
                  { id: 'lumin', label: 'Lumin SDK' },
                ] as const
              ).map((tab) => {
                const active = filter === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => onChangeFilter(tab.id)}
                    className="px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap"
                    style={{
                      backgroundColor: active ? theme.accentHex : 'transparent',
                      color: active ? theme.accentContrastText : theme.textSecondary,
                    }}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Live Lumin SDK Embed Panel when Lumin SDK filter is active */}
        {filter === 'lumin' && (
          <div
            className="rounded-2xl border overflow-hidden mb-6 backdrop-blur-xl"
            style={{ backgroundColor: theme.cardBg, borderColor: theme.borderColor }}
          >
            <div
              className="px-4 py-3 border-b flex flex-wrap items-center justify-between gap-3"
              style={{ borderColor: theme.borderColor }}
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <div
                  className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0"
                  style={{ backgroundColor: theme.accentSoft, color: theme.accentHex }}
                >
                  <Gamepad2 className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <div className="font-display text-sm font-bold truncate">
                    Lumin SDK Live Hub
                  </div>
                  <div className="text-[11px] truncate" style={{ color: theme.textSecondary }}>
                    Dark theme powered by lumin.min.js
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => setLuminNonce((n) => n + 1)}
                  className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs font-semibold hover:opacity-90"
                  style={{ borderColor: theme.borderColor, color: theme.textPrimary }}
                  title="Reload Lumin SDK"
                >
                  <RotateCw className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Reload</span>
                </button>
                <button
                  type="button"
                  onClick={() => setUseLuminProxy((p) => !p)}
                  className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs font-semibold whitespace-nowrap"
                  style={{
                    borderColor: useLuminProxy ? theme.accentHex : theme.borderColor,
                    backgroundColor: useLuminProxy ? theme.accentSoft : 'transparent',
                    color: useLuminProxy ? theme.accentHex : theme.textSecondary,
                  }}
                  title="Route Lumin SDK through Freddy's built-in proxy if direct CDN is filtered"
                >
                  <ShieldCheck className="w-3.5 h-3.5" />
                  <span>Proxy: {useLuminProxy ? 'ON' : 'OFF'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleOpenGame('lumin-sdk-arcade')}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-opacity hover:opacity-90 whitespace-nowrap"
                  style={{
                    backgroundColor: theme.accentHex,
                    color: theme.accentContrastText,
                  }}
                >
                  <Maximize2 className="w-3.5 h-3.5" />
                  <span>Theater Mode</span>
                </button>
              </div>
            </div>

            <div className="bg-[#090d16]">
              <iframe
                key={`lumin-inline-${useLuminProxy}-${luminNonce}`}
                src={`/api/lumin-embed?proxy=${useLuminProxy ? '1' : '0'}&_n=${luminNonce}`}
                title="Lumin SDK Live Arcade"
                className="w-full h-[540px] border-0 block"
                sandbox="allow-scripts allow-same-origin allow-forms allow-popups allow-popups-to-escape-sandbox"
                allow="fullscreen; autoplay"
              />
            </div>
          </div>
        )}

        {/* Catalog Grid */}
        {filteredGames.length === 0 ? (
          <div
            className="p-8 rounded-2xl border text-center backdrop-blur-xl"
            style={{ backgroundColor: theme.cardBg, borderColor: theme.borderColor }}
          >
            <p className="text-sm mb-3" style={{ color: theme.textSecondary }}>
              No games match your current filter.
            </p>
            <button
              type="button"
              onClick={() => {
                setSearchTerm('');
                onChangeFilter('all');
              }}
              className="px-4 py-2 rounded-xl text-xs font-semibold"
              style={{ backgroundColor: theme.accentHex, color: theme.accentContrastText }}
            >
              Reset Filters
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredGames.map((game) => {
              const isGnMath = game.platform === 'gn-math';
              return (
                <div
                  key={game.id}
                  className="rounded-2xl border backdrop-blur-xl p-5 flex flex-col justify-between transition-all duration-150 hover:-translate-y-0.5"
                  style={{ backgroundColor: theme.cardBg, borderColor: theme.borderColor }}
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-3">
                      <div
                        className="w-10 h-10 rounded-xl flex items-center justify-center"
                        style={{
                          backgroundColor: theme.accentSoft,
                          color: game.accentColor,
                        }}
                      >
                        {isGnMath ? (
                          <Calculator className="w-5 h-5" />
                        ) : (
                          <Gamepad2 className="w-5 h-5" />
                        )}
                      </div>
                      <span className="text-xs font-medium" style={{ color: theme.textSecondary }}>
                        {isGnMath ? 'GN-Math' : 'Lumin SDK'} ·{' '}
                        {game.engineType === 'lumin-sdk'
                          ? 'Official SDK'
                          : game.engineType === 'iframe'
                            ? 'Web Frame'
                            : 'HTML5 Canvas'}
                      </span>
                    </div>

                    <h3 className="font-display text-lg font-bold mb-1">{game.title}</h3>
                    <div className="text-xs mb-2.5" style={{ color: theme.accentHex }}>
                      {game.genre}
                    </div>
                    <p
                      className="text-xs leading-relaxed mb-4"
                      style={{ color: theme.textSecondary }}
                    >
                      {game.description}
                    </p>
                  </div>

                  <div className="pt-3 border-t flex items-center justify-between gap-2" style={{ borderColor: theme.borderColor }}>
                    <span className="text-[11px] truncate" style={{ color: theme.textSecondary }}>
                      {game.controls}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleOpenGame(game.id)}
                      className="px-3.5 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 shrink-0 transition-opacity hover:opacity-90"
                      style={{
                        backgroundColor: theme.accentHex,
                        color: theme.accentContrastText,
                      }}
                    >
                      <Play className="w-3.5 h-3.5 fill-current" />
                      <span>Play</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
