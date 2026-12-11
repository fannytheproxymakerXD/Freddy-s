import React, { useEffect, useRef, useState } from 'react';
import { Hash, Send, Smile, Sparkles, Users } from 'lucide-react';
import { AVATAR_PRESETS } from '../data/portalCatalog';
import type { ThemeConfig } from '../data/themes';
import type { DiscordChannel, DiscordMessage, UserProfile } from '../types';

interface DiscordChatViewProps {
  theme: ThemeConfig;
  channels: DiscordChannel[];
  activeChannelId: DiscordChannel['id'];
  user: UserProfile;
  onSelectChannel: (channelId: DiscordChannel['id']) => void;
  onSendMessage: (channelId: DiscordChannel['id'], text: string) => void;
  onToggleReaction: (channelId: DiscordChannel['id'], messageId: string, emoji: string) => void;
  onTriggerSimulatedMessage: (channelId: DiscordChannel['id']) => void;
}

const EMOJI_PALETTE = ['🔥', '👍', '🎮', '🎵', '💡', '🚀', '✨', '😄', '💯', '⚡'];

const ONLINE_MEMBERS = [
  { name: 'FreddyBot', role: 'Bot', bg: '#06b6d4', initials: 'FB' },
  { name: 'Nova', role: 'Admin', bg: '#10b981', initials: 'NV' },
  { name: 'Kai', role: 'Builder', bg: '#f59e0b', initials: 'KA' },
  { name: 'Cipher', role: 'Member', bg: '#6366f1', initials: 'CP' },
];

export const DiscordChatView: React.FC<DiscordChatViewProps> = ({
  theme,
  channels,
  activeChannelId,
  user,
  onSelectChannel,
  onSendMessage,
  onToggleReaction,
  onTriggerSimulatedMessage,
}) => {
  const [draft, setDraft] = useState('');
  const [showEmojiPicker, setShowEmojiPicker] = useState(false);
  const [avatarImgError, setAvatarImgError] = useState(false);
  const feedEndRef = useRef<HTMLDivElement | null>(null);

  const activeChannel = channels.find((c) => c.id === activeChannelId) ?? channels[0];
  const userAvatar = AVATAR_PRESETS.find((a) => a.id === user.avatarId) ?? AVATAR_PRESETS[0];

  useEffect(() => {
    feedEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [activeChannel.messages.length, activeChannel.id]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const text = draft.trim();
    if (!text) return;
    onSendMessage(activeChannel.id, text);
    setDraft('');
    setShowEmojiPicker(false);
  };

  return (
    <div className="flex-1 flex min-h-0 overflow-hidden">
      {/* Left Channel Sidebar */}
      <aside
        className="w-52 sm:w-60 border-r backdrop-blur-xl flex flex-col shrink-0"
        style={{ backgroundColor: theme.chromeBg, borderColor: theme.borderColor }}
      >
        <div
          className="px-4 py-3.5 border-b font-display font-bold text-sm flex items-center justify-between"
          style={{ borderColor: theme.borderColor }}
        >
          <span>Freddy&apos;s Lounge</span>
          <span className="text-[11px] font-normal tabular-nums" style={{ color: theme.textSecondary }}>
            5 online
          </span>
        </div>

        <div className="flex-1 overflow-y-auto freddy-scroll p-2.5 space-y-1">
          <div
            className="px-2 py-1 text-[11px] font-semibold"
            style={{ color: theme.textSecondary }}
          >
            Text Channels
          </div>
          {channels.map((ch) => {
            const active = ch.id === activeChannel.id;
            return (
              <button
                key={ch.id}
                type="button"
                onClick={() => onSelectChannel(ch.id)}
                className="w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg text-xs font-medium transition-colors"
                style={{
                  backgroundColor: active ? theme.accentSoft : 'transparent',
                  color: active ? theme.textPrimary : theme.textSecondary,
                }}
              >
                <span className="flex items-center gap-2 truncate">
                  <Hash className="w-3.5 h-3.5 shrink-0" style={{ color: active ? theme.accentHex : theme.textSecondary }} />
                  <span className="truncate">{ch.name}</span>
                </span>
                <span className="text-[11px] font-mono tabular-nums opacity-75">
                  {ch.messages.length}
                </span>
              </button>
            );
          })}
        </div>

        {/* Active User Footer */}
        <div
          className="p-3 border-t flex items-center gap-2.5"
          style={{ borderColor: theme.borderColor }}
        >
          <div
            className="w-8 h-8 rounded-lg flex items-center justify-center text-white text-xs font-bold shrink-0 overflow-hidden"
            style={{ background: userAvatar.bg }}
          >
            {user.photoUrl && !avatarImgError ? (
              <img
                src={user.photoUrl}
                alt={user.name}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
                onError={() => setAvatarImgError(true)}
              />
            ) : (
              user.name[0]?.toUpperCase() || 'F'
            )}
          </div>
          <div className="min-w-0">
            <div className="text-xs font-semibold truncate">{user.name}</div>
            <div className="text-[11px] truncate" style={{ color: theme.textSecondary }}>
              Online
            </div>
          </div>
        </div>
      </aside>

      {/* Center Message Area */}
      <div className="flex-1 flex flex-col min-w-0 min-h-0">
        {/* Channel Header */}
        <div
          className="px-5 py-3 border-b backdrop-blur-xl flex items-center justify-between gap-3"
          style={{ backgroundColor: theme.cardBg, borderColor: theme.borderColor }}
        >
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 font-display font-bold text-sm">
              <Hash className="w-4 h-4" style={{ color: theme.accentHex }} />
              <span>{activeChannel.name}</span>
            </div>
            <p className="text-xs truncate" style={{ color: theme.textSecondary }}>
              {activeChannel.topic}
            </p>
          </div>

          <button
            type="button"
            onClick={() => onTriggerSimulatedMessage(activeChannel.id)}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-medium hover:opacity-90 shrink-0 whitespace-nowrap"
            style={{
              backgroundColor: theme.accentSoft,
              borderColor: theme.borderColor,
              color: theme.accentHex,
            }}
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>Ping Channel</span>
          </button>
        </div>

        {/* Messages Feed */}
        <div className="flex-1 overflow-y-auto freddy-scroll px-5 py-4 space-y-4">
          {activeChannel.messages.map((msg: DiscordMessage) => (
            <div key={msg.id} className="flex items-start gap-3 group">
              <div
                className="w-9 h-9 rounded-xl flex items-center justify-center text-white text-xs font-bold shrink-0 mt-0.5"
                style={{ background: msg.avatarBg }}
              >
                {msg.avatarText}
              </div>

              <div className="flex-1 min-w-0">
                <div className="flex flex-wrap items-baseline gap-2">
                  <span className="text-sm font-semibold">{msg.author}</span>
                  {msg.role && (
                    <span
                      className="text-[11px] font-semibold"
                      style={{ color: theme.accentHex }}
                    >
                      {msg.role}
                    </span>
                  )}
                  <span
                    className="text-[11px] font-mono tabular-nums"
                    style={{ color: theme.textSecondary }}
                  >
                    {msg.timestamp}
                  </span>
                </div>

                <p className="text-sm leading-relaxed mt-0.5 break-words">{msg.content}</p>

                {/* Reactions Row */}
                <div className="flex flex-wrap items-center gap-1.5 mt-1.5">
                  {msg.reactions.map((rx) => (
                    <button
                      key={rx.emoji}
                      type="button"
                      onClick={() => onToggleReaction(activeChannel.id, msg.id, rx.emoji)}
                      className="px-2 py-0.5 rounded-md border text-xs tabular-nums transition-colors"
                      style={{
                        backgroundColor: rx.reacted ? theme.accentSoft : 'transparent',
                        borderColor: rx.reacted ? theme.accentHex : theme.borderColor,
                        color: rx.reacted ? theme.accentHex : theme.textSecondary,
                      }}
                    >
                      {rx.emoji} {rx.count}
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={() => onToggleReaction(activeChannel.id, msg.id, '👍')}
                    className="opacity-0 group-hover:opacity-100 px-1.5 py-0.5 rounded text-xs transition-opacity"
                    style={{ color: theme.textSecondary }}
                    title="Add thumbs up"
                  >
                    +👍
                  </button>
                </div>
              </div>
            </div>
          ))}
          <div ref={feedEndRef} />
        </div>

        {/* Message Input Composer */}
        <form
          onSubmit={handleSubmit}
          className="relative px-4 py-3 border-t backdrop-blur-xl"
          style={{ backgroundColor: theme.chromeBg, borderColor: theme.borderColor }}
        >
          {showEmojiPicker && (
            <div
              className="absolute bottom-16 right-4 p-2 rounded-xl border shadow-xl flex flex-wrap gap-1 w-56 z-20 backdrop-blur-xl"
              style={{ backgroundColor: theme.elevatedBg, borderColor: theme.borderColor }}
            >
              {EMOJI_PALETTE.map((emoji) => (
                <button
                  key={emoji}
                  type="button"
                  onClick={() => setDraft((d) => `${d}${emoji}`)}
                  className="w-9 h-9 rounded-lg hover:bg-white/10 text-base flex items-center justify-center"
                >
                  {emoji}
                </button>
              ))}
            </div>
          )}

          <div
            className="flex items-center gap-2 px-3 py-2 rounded-xl border"
            style={{
              backgroundColor: theme.isDark ? 'rgba(9, 13, 22, 0.72)' : 'rgba(255, 255, 255, 0.9)',
              borderColor: theme.borderColor,
            }}
          >
            <input
              type="text"
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              placeholder={`Message #${activeChannel.name}`}
              className="flex-1 bg-transparent text-sm outline-none min-w-0"
              style={{ color: theme.textPrimary }}
            />
            <button
              type="button"
              onClick={() => setShowEmojiPicker((p) => !p)}
              aria-label="Toggle emoji picker"
              className="p-1.5 rounded-lg hover:opacity-80"
              style={{ color: theme.textSecondary }}
            >
              <Smile className="w-4 h-4" />
            </button>
            <button
              type="submit"
              disabled={!draft.trim()}
              className="px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 disabled:opacity-45 shrink-0"
              style={{
                backgroundColor: theme.accentHex,
                color: theme.accentContrastText,
              }}
            >
              <Send className="w-3.5 h-3.5" />
              <span>Send</span>
            </button>
          </div>
        </form>
      </div>

      {/* Right Members Roster (Desktop) */}
      <aside
        className="hidden xl:flex w-52 border-l backdrop-blur-xl flex-col shrink-0"
        style={{ backgroundColor: theme.chromeBg, borderColor: theme.borderColor }}
      >
        <div
          className="px-4 py-3.5 border-b text-xs font-semibold flex items-center gap-2"
          style={{ borderColor: theme.borderColor, color: theme.textSecondary }}
        >
          <Users className="w-3.5 h-3.5" />
          <span>Members — {ONLINE_MEMBERS.length + 1}</span>
        </div>

        <div className="p-3 space-y-2.5">
          <div className="flex items-center gap-2.5">
            <div
              className="w-7 h-7 rounded-lg flex items-center justify-center text-white text-[11px] font-bold shrink-0 overflow-hidden"
              style={{ background: userAvatar.bg }}
            >
              {user.photoUrl && !avatarImgError ? (
                <img
                  src={user.photoUrl}
                  alt={user.name}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                  onError={() => setAvatarImgError(true)}
                />
              ) : (
                user.name[0]?.toUpperCase() || 'F'
              )}
            </div>
            <div className="min-w-0">
              <div className="text-xs font-semibold truncate">{user.name}</div>
              <div className="text-[11px]" style={{ color: theme.accentHex }}>
                You
              </div>
            </div>
          </div>

          {ONLINE_MEMBERS.map((member) => (
            <div key={member.name} className="flex items-center gap-2.5">
              <div
                className="w-7 h-7 rounded-lg flex items-center justify-center text-white text-[11px] font-bold shrink-0"
                style={{ backgroundColor: member.bg }}
              >
                {member.initials}
              </div>
              <div className="min-w-0">
                <div className="text-xs font-semibold truncate">{member.name}</div>
                <div className="text-[11px]" style={{ color: theme.textSecondary }}>
                  {member.role}
                </div>
              </div>
            </div>
          ))}
        </div>
      </aside>
    </div>
  );
};
