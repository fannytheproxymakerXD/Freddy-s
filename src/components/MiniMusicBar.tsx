import React from 'react';
import { Disc3, Music, Pause, Play, SkipBack, SkipForward, Volume2 } from 'lucide-react';
import type { ThemeConfig } from '../data/themes';
import type { MusicTrack } from '../types';

interface MiniMusicBarProps {
  theme: ThemeConfig;
  activeTrack: MusicTrack;
  isPlaying: boolean;
  elapsedSec: number;
  volume: number;
  soundcloudUrl: string | null;
  onTogglePlay: () => void;
  onPrevTrack: () => void;
  onNextTrack: () => void;
  onChangeVolume: (vol: number) => void;
  onOpenMusicTab: () => void;
}

function formatTime(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export const MiniMusicBar: React.FC<MiniMusicBarProps> = ({
  theme,
  activeTrack,
  isPlaying,
  elapsedSec,
  volume,
  soundcloudUrl,
  onTogglePlay,
  onPrevTrack,
  onNextTrack,
  onChangeVolume,
  onOpenMusicTab,
}) => {
  const progressPct = Math.min(100, Math.round((elapsedSec / activeTrack.durationSec) * 100));

  return (
    <div
      className="relative z-30 border-t backdrop-blur-xl px-4 py-2"
      style={{
        backgroundColor: theme.chromeBg,
        borderColor: theme.borderColor,
      }}
    >
      {/* Top Progress Hairline */}
      {!soundcloudUrl && (
        <div className="absolute top-0 left-0 right-0 h-[2px] bg-slate-500/20">
          <div
            className="h-full transition-all duration-300"
            style={{ width: `${progressPct}%`, backgroundColor: theme.accentHex }}
          />
        </div>
      )}

      <div className="flex items-center justify-between gap-4">
        {/* Track Identity */}
        <button
          type="button"
          onClick={onOpenMusicTab}
          className="flex items-center gap-3 min-w-0 text-left hover:opacity-90"
        >
          <div
            className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
              isPlaying && !soundcloudUrl ? 'animate-spin' : ''
            }`}
            style={{
              backgroundColor: theme.accentSoft,
              color: theme.accentHex,
              animationDuration: '8s',
            }}
          >
            <Disc3 className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <div className="text-xs font-semibold truncate">
              {soundcloudUrl ? 'SoundCloud Stream' : activeTrack.title}
            </div>
            <div className="text-[11px] truncate" style={{ color: theme.textSecondary }}>
              {soundcloudUrl ? 'Active in Music Tab' : `${activeTrack.artist} · ${activeTrack.genre}`}
            </div>
          </div>
        </button>

        {/* Playback Controls */}
        <div className="flex items-center gap-2 shrink-0">
          {!soundcloudUrl && (
            <>
              <button
                type="button"
                onClick={onPrevTrack}
                aria-label="Previous track"
                className="p-1.5 rounded-lg hover:opacity-80"
                style={{ color: theme.textSecondary }}
              >
                <SkipBack className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={onTogglePlay}
                aria-label={isPlaying ? 'Pause music' : 'Play music'}
                className="w-8 h-8 rounded-full flex items-center justify-center transition-transform hover:scale-105"
                style={{
                  backgroundColor: theme.accentHex,
                  color: theme.accentContrastText,
                }}
              >
                {isPlaying ? (
                  <Pause className="w-4 h-4 fill-current" />
                ) : (
                  <Play className="w-4 h-4 fill-current ml-0.5" />
                )}
              </button>
              <button
                type="button"
                onClick={onNextTrack}
                aria-label="Next track"
                className="p-1.5 rounded-lg hover:opacity-80"
                style={{ color: theme.textSecondary }}
              >
                <SkipForward className="w-4 h-4" />
              </button>
            </>
          )}

          {soundcloudUrl && (
            <button
              type="button"
              onClick={onOpenMusicTab}
              className="px-3 py-1 rounded-lg text-xs font-semibold"
              style={{ backgroundColor: theme.accentSoft, color: theme.accentHex }}
            >
              View SoundCloud Player
            </button>
          )}
        </div>

        {/* Time & Volume */}
        <div className="hidden sm:flex items-center gap-4 shrink-0">
          {!soundcloudUrl && (
            <>
              <span
                className="text-xs font-mono tabular-nums"
                style={{ color: theme.textSecondary }}
              >
                {formatTime(elapsedSec)} / {formatTime(activeTrack.durationSec)}
              </span>
              <div className="flex items-center gap-1.5">
                <Volume2 className="w-3.5 h-3.5" style={{ color: theme.textSecondary }} />
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={volume}
                  onChange={(e) => onChangeVolume(Number(e.target.value))}
                  className="w-20 cursor-pointer"
                  style={{ accentColor: theme.accentHex }}
                  aria-label="Mini player volume"
                />
              </div>
            </>
          )}
          <button
            type="button"
            onClick={onOpenMusicTab}
            className="flex items-center gap-1 text-xs font-medium hover:underline whitespace-nowrap"
            style={{ color: theme.accentHex }}
          >
            <Music className="w-3.5 h-3.5" />
            <span>Open Player</span>
          </button>
        </div>
      </div>
    </div>
  );
};
