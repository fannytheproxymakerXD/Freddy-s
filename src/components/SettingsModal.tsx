import React from 'react';
import {
  Check,
  CheckCircle2,
  ExternalLink,
  Eye,
  EyeOff,
  Globe,
  LogOut,
  Palette,
  Search,
  Shield,
  ShieldCheck,
  X,
} from 'lucide-react';
import { SEARCH_ENGINE_LIST } from '../data/searchEngines';
import { THEME_LIST, type ThemeConfig } from '../data/themes';
import type {
  AuthVerificationSummary,
  SearchBehavior,
  SearchEngineId,
  ThemeId,
  UserProfile,
} from '../types';

interface SettingsModalProps {
  theme: ThemeConfig;
  activeThemeId: ThemeId;
  searchEngineId: SearchEngineId;
  searchBehavior: SearchBehavior;
  autoCloakEnabled: boolean;
  lockedCloak: boolean;
  user: UserProfile;
  authVerification: AuthVerificationSummary | null;
  onChangeTheme: (id: ThemeId) => void;
  onChangeSearchEngine: (id: SearchEngineId) => void;
  onChangeSearchBehavior: (behavior: SearchBehavior) => void;
  onToggleAutoCloak: () => void;
  onToggleLockCloak: () => void;
  onLaunchAboutBlank: () => void;
  onSignOut: () => void;
  onClose: () => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  theme,
  activeThemeId,
  searchEngineId,
  searchBehavior,
  autoCloakEnabled,
  lockedCloak,
  user,
  authVerification,
  onChangeTheme,
  onChangeSearchEngine,
  onChangeSearchBehavior,
  onToggleAutoCloak,
  onToggleLockCloak,
  onLaunchAboutBlank,
  onSignOut,
  onClose,
}) => {
  return (
    <div className="fixed inset-0 z-50 bg-black/65 backdrop-blur-sm flex items-center justify-center p-4">
      <div
        className="w-full max-w-3xl max-h-[88vh] rounded-2xl border shadow-2xl flex flex-col overflow-hidden backdrop-blur-2xl"
        style={{ backgroundColor: theme.elevatedBg, borderColor: theme.borderColor }}
      >
        {/* Header */}
        <div
          className="px-6 py-4 border-b flex items-center justify-between gap-4 shrink-0"
          style={{ borderColor: theme.borderColor }}
        >
          <div>
            <h2 className="font-display text-xl font-bold">Settings</h2>
            <p className="text-xs mt-0.5" style={{ color: theme.textSecondary }}>
              Customize your workspace theme, default web search engine, and privacy cloak.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close settings"
            className="p-2 rounded-xl border hover:opacity-80"
            style={{ borderColor: theme.borderColor, color: theme.textSecondary }}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto freddy-scroll p-6 space-y-8">
          {/* Section 1: Theme */}
          <section>
            <div className="flex items-center gap-2 mb-3">
              <Palette className="w-4 h-4" style={{ color: theme.accentHex }} />
              <h3 className="font-display text-base font-bold">01. Workspace Theme</h3>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {THEME_LIST.map((t) => {
                const selected = t.id === activeThemeId;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => onChangeTheme(t.id)}
                    className="group text-left rounded-xl border overflow-hidden transition-all duration-150 hover:-translate-y-0.5"
                    style={{
                      backgroundColor: theme.cardBg,
                      borderColor: selected ? theme.accentHex : theme.borderColor,
                      boxShadow: selected ? `0 0 0 1px ${theme.accentHex}` : 'none',
                    }}
                  >
                    <div className="relative h-20 w-full overflow-hidden">
                      <img
                        src={t.backdropImage}
                        alt={t.name}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                      />
                      <div
                        className="absolute inset-0"
                        style={{
                          background:
                            'linear-gradient(180deg, transparent 25%, rgba(0,0,0,0.55) 100%)',
                        }}
                      />
                      {selected && (
                        <span
                          className="absolute top-2 right-2 w-6 h-6 rounded-full flex items-center justify-center shadow"
                          style={{
                            backgroundColor: theme.accentHex,
                            color: theme.accentContrastText,
                          }}
                        >
                          <Check className="w-3.5 h-3.5 stroke-[3]" />
                        </span>
                      )}
                    </div>
                    <div className="px-3.5 py-2.5 flex items-center justify-between gap-2">
                      <div>
                        <div className="text-xs font-bold">{t.name}</div>
                        <div className="text-[11px]" style={{ color: theme.textSecondary }}>
                          {t.isDark ? 'Dark palette' : 'Daylight palette'}
                        </div>
                      </div>
                      <span
                        className="w-4 h-4 rounded-md shrink-0 border border-white/20"
                        style={{ background: t.swatchGradient }}
                      />
                    </div>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Section 2: Search Engine */}
          <section className="pt-6 border-t" style={{ borderColor: theme.borderColor }}>
            <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
              <div className="flex items-center gap-2">
                <Search className="w-4 h-4" style={{ color: theme.accentHex }} />
                <h3 className="font-display text-base font-bold">02. Default Search Engine</h3>
              </div>

              {/* Result Behavior Toggle */}
              <div
                className="inline-flex items-center gap-1 p-1 rounded-xl border"
                style={{ backgroundColor: theme.cardBg, borderColor: theme.borderColor }}
              >
                <button
                  type="button"
                  onClick={() => onChangeSearchBehavior('in-tab')}
                  className="px-3 py-1 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap"
                  style={{
                    backgroundColor: searchBehavior === 'in-tab' ? theme.accentHex : 'transparent',
                    color:
                      searchBehavior === 'in-tab'
                        ? theme.accentContrastText
                        : theme.textSecondary,
                  }}
                >
                  In-Tab Results
                </button>
                <button
                  type="button"
                  onClick={() => onChangeSearchBehavior('new-tab')}
                  className="px-3 py-1 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap"
                  style={{
                    backgroundColor: searchBehavior === 'new-tab' ? theme.accentHex : 'transparent',
                    color:
                      searchBehavior === 'new-tab'
                        ? theme.accentContrastText
                        : theme.textSecondary,
                  }}
                >
                  Open Engine Directly
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {SEARCH_ENGINE_LIST.map((engine) => {
                const selected = engine.id === searchEngineId;
                return (
                  <button
                    key={engine.id}
                    type="button"
                    onClick={() => onChangeSearchEngine(engine.id)}
                    className="text-left p-4 rounded-xl border transition-all duration-150 flex items-start justify-between gap-3"
                    style={{
                      backgroundColor: selected ? theme.accentSoft : theme.cardBg,
                      borderColor: selected ? theme.accentHex : theme.borderColor,
                    }}
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <Globe
                          className="w-3.5 h-3.5 shrink-0"
                          style={{ color: selected ? theme.accentHex : theme.textSecondary }}
                        />
                        <span className="font-display text-sm font-bold">{engine.name}</span>
                        <span className="text-[11px]" style={{ color: theme.textSecondary }}>
                          · {engine.domain}
                        </span>
                      </div>
                      <p className="text-xs mt-1 leading-relaxed" style={{ color: theme.textSecondary }}>
                        {engine.description}
                      </p>
                    </div>
                    {selected && (
                      <Check
                        className="w-4 h-4 shrink-0 mt-0.5"
                        style={{ color: theme.accentHex }}
                      />
                    )}
                  </button>
                );
              })}
            </div>
          </section>

          {/* Section 3: Privacy & Auto-Cloak */}
          <section className="pt-6 border-t" style={{ borderColor: theme.borderColor }}>
            <div className="flex items-center gap-2 mb-3">
              <Shield className="w-4 h-4" style={{ color: theme.accentHex }} />
              <h3 className="font-display text-base font-bold">03. Privacy &amp; Classroom Cloak</h3>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <button
                type="button"
                onClick={onToggleAutoCloak}
                className="text-left p-4 rounded-xl border flex flex-col justify-between gap-2"
                style={{
                  backgroundColor: autoCloakEnabled ? theme.accentSoft : theme.cardBg,
                  borderColor: autoCloakEnabled ? theme.accentHex : theme.borderColor,
                }}
              >
                <div className="flex items-center justify-between">
                  {autoCloakEnabled ? (
                    <Eye className="w-4 h-4" style={{ color: theme.accentHex }} />
                  ) : (
                    <EyeOff className="w-4 h-4" style={{ color: theme.textSecondary }} />
                  )}
                  <span className="font-mono text-xs font-semibold" style={{ color: theme.accentHex }}>
                    {autoCloakEnabled ? 'ON' : 'OFF'}
                  </span>
                </div>
                <div>
                  <div className="text-xs font-bold">Auto-Cloak Off-Site</div>
                  <div className="text-[11px] mt-0.5" style={{ color: theme.textSecondary }}>
                    Switches tab to &ldquo;Home - Classroom&rdquo; on blur.
                  </div>
                </div>
              </button>

              <button
                type="button"
                onClick={onToggleLockCloak}
                className="text-left p-4 rounded-xl border flex flex-col justify-between gap-2"
                style={{
                  backgroundColor: lockedCloak ? theme.accentSoft : theme.cardBg,
                  borderColor: lockedCloak ? theme.accentHex : theme.borderColor,
                }}
              >
                <div className="flex items-center justify-between">
                  <Shield className="w-4 h-4" style={{ color: theme.accentHex }} />
                  <span className="font-mono text-xs font-semibold" style={{ color: theme.accentHex }}>
                    {lockedCloak ? 'LOCKED' : 'AUTO'}
                  </span>
                </div>
                <div>
                  <div className="text-xs font-bold">Lock Classroom Title</div>
                  <div className="text-[11px] mt-0.5" style={{ color: theme.textSecondary }}>
                    Keep Google Classroom icon and title active permanently.
                  </div>
                </div>
              </button>

              <button
                type="button"
                onClick={onLaunchAboutBlank}
                className="text-left p-4 rounded-xl border flex flex-col justify-between gap-2 hover:opacity-90"
                style={{
                  backgroundColor: theme.cardBg,
                  borderColor: theme.borderColor,
                }}
              >
                <div className="flex items-center justify-between">
                  <ExternalLink className="w-4 h-4" style={{ color: theme.accentHex }} />
                  <span className="font-mono text-xs" style={{ color: theme.accentHex }}>
                    LAUNCH
                  </span>
                </div>
                <div>
                  <div className="text-xs font-bold">Open in about:blank</div>
                  <div className="text-[11px] mt-0.5" style={{ color: theme.textSecondary }}>
                    Wrap Freddy&apos;s inside a blank cloaked browser window.
                  </div>
                </div>
              </button>
            </div>
          </section>

          {/* Section 4: Google Account & reCAPTCHA Verification */}
          <section className="pt-6 border-t" style={{ borderColor: theme.borderColor }}>
            <div className="flex items-center gap-2 mb-3">
              <ShieldCheck className="w-4 h-4" style={{ color: theme.accentHex }} />
              <h3 className="font-display text-base font-bold">04. Google Account &amp; reCAPTCHA</h3>
            </div>

            <div
              className="rounded-xl border p-4 flex flex-wrap items-center justify-between gap-4"
              style={{ backgroundColor: theme.cardBg, borderColor: theme.borderColor }}
            >
              <div className="space-y-1.5 min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-sm font-bold truncate">{user.name}</span>
                  <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-500">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    {authVerification?.googleVerified ? 'Google ID Verified' : 'Google Signed In'}
                  </span>
                </div>
                <div className="text-xs truncate" style={{ color: theme.textSecondary }}>
                  {user.email}
                </div>
                <div className="text-[11px]" style={{ color: theme.textSecondary }}>
                  reCAPTCHA Checker:{' '}
                  <strong style={{ color: theme.textPrimary }}>
                    {authVerification?.recaptchaVerified
                      ? authVerification.recaptchaProvider === 'google-recaptcha-v2'
                        ? 'Google reCAPTCHA v2 Verified'
                        : 'Server Human Check Verified'
                      : 'Active Session'}
                  </strong>
                </div>
              </div>

              <button
                type="button"
                onClick={onSignOut}
                className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-rose-500/40 text-xs font-semibold text-rose-400 hover:bg-rose-500/10 shrink-0"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Sign Out &amp; Re-Verify</span>
              </button>
            </div>
          </section>
        </div>

        {/* Footer */}
        <div
          className="px-6 py-3.5 border-t flex items-center justify-between gap-4 shrink-0"
          style={{ borderColor: theme.borderColor }}
        >
          <span className="text-xs" style={{ color: theme.textSecondary }}>
            Preferences save automatically to your browser.
          </span>
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2 rounded-xl text-xs font-semibold"
            style={{ backgroundColor: theme.accentHex, color: theme.accentContrastText }}
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
};
