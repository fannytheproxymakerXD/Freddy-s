import React, { useState } from 'react';
import {
  Disc3,
  ExternalLink,
  Headphones,
  Link2,
  Pause,
  Play,
  SkipBack,
  SkipForward,
  Volume2,
} from 'lucide-react';
import type { ThemeConfig } from '../data/themes';
import type { MusicTrack } from '../types';

interface MusicPlayerViewProps {
  theme: ThemeConfig;
  tracks: MusicTrack[];
  activeTrack: MusicTrack;
  isPlaying: boolean;
  elapsedSec: number;
  volume: number;
  soundcloudUrl: string | null;
  onSelectTrack: (track: MusicTrack) => void;
  onTogglePlay: () => void;
  onPrevTrack: () => void;
  onNextTrack: () => void;
  onSeek: (sec: number) => void;
  onChangeVolume: (vol: number) => void;
  onLoadSoundcloudUrl: (url: string | null) => void;
}

function formatTime(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export const MusicPlayerView: React.FC<MusicPlayerViewProps> = ({
  theme,
  tracks,
  activeTrack,
  isPlaying,
  elapsedSec,
  volume,
  soundcloudUrl,
  onSelectTrack,
  onTogglePlay,
  onPrevTrack,
  onNextTrack,
  onSeek,
  onChangeVolume,
  onLoadSoundcloudUrl,
}) => {
  const [urlInput, setUrlInput] = useState(soundcloudUrl ?? '');
  const [urlError, setUrlError] = useState<string | null>(null);

  const handleLoadUrl = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = urlInput.trim();
    if (!trimmed) return;
    if (!trimmed.includes('soundcloud.com')) {
      setUrlError('Please paste a valid SoundCloud track or playlist URL (soundcloud.com/...).');
      return;
    }
    setUrlError(null);
    const normalized = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
    onLoadSoundcloudUrl(normalized);
  };

  const sampleSoundcloudUrls = [
    {
      label: 'Lofi Girl — Chill Beats',
      url: 'https://soundcloud.com/lofi_girl/sets/lofi-beats',
    },
    {
      label: 'Synthwave Night Drive',
      url: 'https://soundcloud.com/monstercat/sets/synthwave',
    },
  ];

  return (
    <div className="flex-1 overflow-y-auto freddy-scroll px-4 sm:px-8 py-6">
      <div className="max-w-5xl mx-auto space-y-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight">
              SoundCloud &amp; Focus Audio
            </h2>
            <p className="text-sm mt-1" style={{ color: theme.textSecondary }}>
              Stream pre-loaded chill tracks or paste any SoundCloud track or playlist URL. Playback
              stays active across all open tabs.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Left: Now Playing + SoundCloud URL Loader */}
          <div className="lg:col-span-5 space-y-5">
            {/* Active Synth / Track Card */}
            <div
              className="rounded-2xl border backdrop-blur-xl p-5"
              style={{ backgroundColor: theme.cardBg, borderColor: theme.borderColor }}
            >
              <div className="flex items-center gap-4 mb-5">
                <div
                  className={`w-16 h-16 rounded-2xl flex items-center justify-center shrink-0 ${
                    isPlaying && !soundcloudUrl ? 'animate-spin' : ''
                  }`}
                  style={{
                    backgroundColor: theme.accentSoft,
                    color: theme.accentHex,
                    animationDuration: '8s',
                  }}
                >
                  <Disc3 className="w-8 h-8" />
                </div>
                <div className="min-w-0">
                  <div className="text-xs font-medium" style={{ color: theme.accentHex }}>
                    {soundcloudUrl ? 'SoundCloud Embed Active' : `${activeTrack.genre} · ${activeTrack.bpm} BPM`}
                  </div>
                  <h3 className="font-display text-lg font-bold truncate">
                    {soundcloudUrl ? 'SoundCloud Stream' : activeTrack.title}
                  </h3>
                  <p className="text-xs truncate" style={{ color: theme.textSecondary }}>
                    {soundcloudUrl ? soundcloudUrl : activeTrack.artist}
                  </p>
                </div>
              </div>

              {!soundcloudUrl && (
                <>
                  {/* Scrubber */}
                  <div className="space-y-1.5 mb-4">
                    <input
                      type="range"
                      min={0}
                      max={activeTrack.durationSec}
                      value={elapsedSec}
                      onChange={(e) => onSeek(Number(e.target.value))}
                      className="w-full accent-current cursor-pointer"
                      style={{ color: theme.accentHex }}
                      aria-label="Seek track position"
                    />
                    <div
                      className="flex justify-between text-[11px] font-mono tabular-nums"
                      style={{ color: theme.textSecondary }}
                    >
                      <span>{formatTime(elapsedSec)}</span>
                      <span>{formatTime(activeTrack.durationSec)}</span>
                    </div>
                  </div>

                  {/* Transport */}
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={onPrevTrack}
                        aria-label="Previous track"
                        className="p-2 rounded-xl border hover:opacity-80"
                        style={{ borderColor: theme.borderColor }}
                      >
                        <SkipBack className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={onTogglePlay}
                        aria-label={isPlaying ? 'Pause' : 'Play'}
                        className="px-5 py-2.5 rounded-xl font-semibold text-xs flex items-center gap-2 transition-opacity hover:opacity-90"
                        style={{
                          backgroundColor: theme.accentHex,
                          color: theme.accentContrastText,
                        }}
                      >
                        {isPlaying ? (
                          <>
                            <Pause className="w-4 h-4 fill-current" />
                            <span>Pause</span>
                          </>
                        ) : (
                          <>
                            <Play className="w-4 h-4 fill-current" />
                            <span>Play</span>
                          </>
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={onNextTrack}
                        aria-label="Next track"
                        className="p-2 rounded-xl border hover:opacity-80"
                        style={{ borderColor: theme.borderColor }}
                      >
                        <SkipForward className="w-4 h-4" />
                      </button>
                    </div>

                    <div className="flex items-center gap-2">
                      <Volume2 className="w-4 h-4" style={{ color: theme.textSecondary }} />
                      <input
                        type="range"
                        min={0}
                        max={1}
                        step={0.05}
                        value={volume}
                        onChange={(e) => onChangeVolume(Number(e.target.value))}
                        className="w-20 cursor-pointer"
                        style={{ accentColor: theme.accentHex }}
                        aria-label="Volume"
                      />
                    </div>
                  </div>
                </>
              )}

              {soundcloudUrl && (
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => onLoadSoundcloudUrl(null)}
                      className="px-3 py-1.5 rounded-lg border text-xs font-semibold hover:opacity-90"
                      style={{ borderColor: theme.borderColor, color: theme.textPrimary }}
                    >
                      Switch Back to Built-in Tracks
                    </button>
                    <a
                      href={soundcloudUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 text-xs font-semibold hover:underline"
                      style={{ color: theme.accentHex }}
                    >
                      Open on SoundCloud <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  </div>
                </div>
              )}
            </div>

            {/* Paste Any SoundCloud URL */}
            <div
              className="rounded-2xl border backdrop-blur-xl p-5"
              style={{ backgroundColor: theme.cardBg, borderColor: theme.borderColor }}
            >
              <div className="flex items-center gap-2 font-display font-semibold text-sm mb-2">
                <Link2 className="w-4 h-4" style={{ color: theme.accentHex }} />
                <span>Load SoundCloud Track or Playlist</span>
              </div>
              <p className="text-xs mb-3" style={{ color: theme.textSecondary }}>
                Paste any public SoundCloud link below to stream it directly inside the workspace.
              </p>

              <form onSubmit={handleLoadUrl} className="flex items-center gap-2 mb-3">
                <input
                  type="text"
                  value={urlInput}
                  onChange={(e) => {
                    setUrlInput(e.target.value);
                    setUrlError(null);
                  }}
                  placeholder="https://soundcloud.com/artist/track"
                  className="flex-1 px-3 py-2 rounded-xl border text-xs outline-none min-w-0"
                  style={{
                    backgroundColor: theme.isDark
                      ? 'rgba(9, 13, 22, 0.7)'
                      : 'rgba(255, 255, 255, 0.88)',
                    borderColor: theme.borderColor,
                    color: theme.textPrimary,
                  }}
                />
                <button
                  type="submit"
                  className="px-3.5 py-2 rounded-xl text-xs font-semibold shrink-0"
                  style={{
                    backgroundColor: theme.accentHex,
                    color: theme.accentContrastText,
                  }}
                >
                  Load
                </button>
              </form>

              {urlError && <p className="text-xs text-rose-400 mb-2">{urlError}</p>}

              <div className="flex flex-wrap gap-2">
                {sampleSoundcloudUrls.map((sample) => (
                  <button
                    key={sample.url}
                    type="button"
                    onClick={() => {
                      setUrlInput(sample.url);
                      setUrlError(null);
                      onLoadSoundcloudUrl(sample.url);
                    }}
                    className="px-2.5 py-1 rounded-lg border text-[11px] font-medium hover:opacity-90"
                    style={{ borderColor: theme.borderColor, color: theme.textSecondary }}
                  >
                    {sample.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Right: Pre-loaded Tracks + SoundCloud Widget Preview */}
          <div className="lg:col-span-7 space-y-5">
            {soundcloudUrl && (
              <div
                className="rounded-2xl border overflow-hidden backdrop-blur-xl p-3"
                style={{ backgroundColor: theme.cardBg, borderColor: theme.borderColor }}
              >
                <iframe
                  title="SoundCloud Player Widget"
                  width="100%"
                  height="180"
                  allow="autoplay"
                  className="rounded-xl border-0"
                  src={`https://w.soundcloud.com/player/?url=${encodeURIComponent(
                    soundcloudUrl
                  )}&color=%2306b6d4&auto_play=true&hide_related=false&show_comments=true&show_user=true&show_reposts=false&show_teaser=true`}
                />
              </div>
            )}

            <div
              className="rounded-2xl border backdrop-blur-xl p-5"
              style={{ backgroundColor: theme.cardBg, borderColor: theme.borderColor }}
            >
              <div className="flex items-center justify-between mb-3">
                <h3 className="font-display font-bold text-base">Pre-Loaded Chill &amp; Gaming Mix</h3>
                <span className="text-xs tabular-nums" style={{ color: theme.textSecondary }}>
                  {tracks.length} tracks
                </span>
              </div>

              <div className="divide-y" style={{ borderColor: theme.borderColor }}>
                {tracks.map((track, idx) => {
                  const isCurrent = !soundcloudUrl && track.id === activeTrack.id;
                  return (
                    <button
                      key={track.id}
                      type="button"
                      onClick={() => {
                        onLoadSoundcloudUrl(null);
                        onSelectTrack(track);
                      }}
                      className="w-full py-3 px-2 flex items-center justify-between gap-4 text-left transition-colors rounded-lg hover:bg-white/5"
                      style={{
                        borderColor: theme.borderColor,
                        backgroundColor: isCurrent ? theme.accentSoft : 'transparent',
                      }}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span
                          className="w-6 text-xs font-mono tabular-nums text-center shrink-0"
                          style={{ color: isCurrent ? theme.accentHex : theme.textSecondary }}
                        >
                          {isCurrent && isPlaying ? '▶' : String(idx + 1).padStart(2, '0')}
                        </span>
                        <div className="min-w-0">
                          <div
                            className="text-sm font-semibold truncate"
                            style={{ color: isCurrent ? theme.accentHex : theme.textPrimary }}
                          >
                            {track.title}
                          </div>
                          <div className="text-xs truncate" style={{ color: theme.textSecondary }}>
                            {track.artist} · {track.genre}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-3 shrink-0">
                        <span
                          className="text-xs font-mono tabular-nums"
                          style={{ color: theme.textSecondary }}
                        >
                          {formatTime(track.durationSec)}
                        </span>
                        <Headphones
                          className="w-4 h-4"
                          style={{ color: isCurrent ? theme.accentHex : theme.textSecondary }}
                        />
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
