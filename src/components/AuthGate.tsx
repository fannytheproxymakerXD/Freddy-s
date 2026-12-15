import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Cpu,
  Diamond,
  KeyRound,
  Lock,
  Palette,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Sun,
  Zap,
} from 'lucide-react';
import { AVATAR_PRESETS } from '../data/portalCatalog';
import { THEME_LIST, type ThemeConfig } from '../data/themes';
import {
  formatGoogleAuthError,
  signInWithGooglePopup,
  signInWithGoogleRedirect,
  verifyGoogleSessionOnServer,
} from '../lib/firebase';
import type { AuthVerificationSummary, ThemeId } from '../types';

declare global {
  interface Window {
    grecaptcha?: {
      render: (
        container: HTMLElement,
        params: {
          sitekey: string;
          theme?: 'dark' | 'light';
          callback?: (token: string) => void;
          'expired-callback'?: () => void;
          'error-callback'?: () => void;
        }
      ) => number;
      reset: (widgetId?: number) => void;
    };
    onFreddyRecaptchaLoad?: () => void;
  }
}

interface AuthGateProps {
  theme: ThemeConfig;
  activeThemeId: ThemeId;
  onChangeTheme: (id: ThemeId) => void;
  selectedAvatarId: string;
  onSelectAvatarId: (id: string) => void;
  onVerifiedReceipt?: (summary: Partial<AuthVerificationSummary>, token: string) => void;
}

interface ServerChallenge {
  challengeId: string;
  promptLabel: string;
  tiles: Array<{ id: number; type: 'diamond' | 'sun' | 'zap' | 'cpu' }>;
  challengeSig: string;
  expiresAt: number;
}

interface VerificationReceipt {
  verificationToken: string;
  provider: string;
  verifiedAt: number;
}

export const AuthGate: React.FC<AuthGateProps> = ({
  theme,
  activeThemeId,
  onChangeTheme,
  selectedAvatarId,
  onSelectAvatarId,
  onVerifiedReceipt,
}) => {
  // Server-driven reCAPTCHA configuration
  const [recaptchaMode, setRecaptchaMode] = useState<'loading' | 'google' | 'challenge'>('loading');
  const [recaptchaSiteKey, setRecaptchaSiteKey] = useState<string | null>(null);

  // Checker state machine
  const [captchaState, setCaptchaState] = useState<'idle' | 'spinning' | 'challenge' | 'verified'>('idle');
  const [activeChallenge, setActiveChallenge] = useState<ServerChallenge | null>(null);
  const [selectedTiles, setSelectedTiles] = useState<number[]>([]);
  const [isVerifyingCaptcha, setIsVerifyingCaptcha] = useState(false);
  const [captchaError, setCaptchaError] = useState<string | null>(null);
  const [receipt, setReceipt] = useState<VerificationReceipt | null>(null);

  // Google reCAPTCHA v2 DOM refs
  const recaptchaContainerRef = useRef<HTMLDivElement | null>(null);
  const recaptchaWidgetIdRef = useRef<number | null>(null);

  // Real Google Sign-In state
  const [isSigningIn, setIsSigningIn] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [popupBlocked, setPopupBlocked] = useState(false);
  const [showSetupGuide, setShowSetupGuide] = useState(false);

  // Load server auth / reCAPTCHA configuration
  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const res = await fetch('/api/auth/config');
        if (!res.ok) throw new Error('Config request failed');
        const cfg = (await res.json()) as {
          recaptchaMode?: 'google' | 'challenge';
          recaptchaSiteKey?: string | null;
        };
        if (cancelled) return;
        if (cfg.recaptchaMode === 'google' && cfg.recaptchaSiteKey) {
          setRecaptchaSiteKey(cfg.recaptchaSiteKey);
          setRecaptchaMode('google');
        } else {
          setRecaptchaMode('challenge');
        }
      } catch {
        if (!cancelled) {
          setRecaptchaMode('challenge');
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const verifyGoogleRecaptchaToken = useCallback(
    async (token: string) => {
      setCaptchaError(null);
      setIsVerifyingCaptcha(true);
      setCaptchaState('spinning');
      try {
        const res = await fetch('/api/recaptcha/verify', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ mode: 'google-recaptcha', token }),
        });
        const data = (await res.json()) as {
          verified?: boolean;
          provider?: string;
          verifiedAt?: number;
          verificationToken?: string;
          error?: string;
        };
        if (!res.ok || !data.verified || !data.verificationToken) {
          throw new Error(data.error || 'Google reCAPTCHA verification failed.');
        }
        const nextReceipt: VerificationReceipt = {
          verificationToken: data.verificationToken,
          provider: data.provider || 'google-recaptcha-v2',
          verifiedAt: data.verifiedAt || Date.now(),
        };
        setReceipt(nextReceipt);
        setCaptchaState('verified');
        onVerifiedReceipt?.(
          {
            recaptchaVerified: true,
            recaptchaProvider: nextReceipt.provider,
            recaptchaVerifiedAt: nextReceipt.verifiedAt,
          },
          nextReceipt.verificationToken
        );
      } catch (err) {
        setCaptchaState('idle');
        setCaptchaError(err instanceof Error ? err.message : 'Unable to verify reCAPTCHA.');
      } finally {
        setIsVerifyingCaptcha(false);
      }
    },
    [onVerifiedReceipt]
  );

  // Render Google reCAPTCHA v2 script & widget when configured
  useEffect(() => {
    if (recaptchaMode !== 'google' || !recaptchaSiteKey) return;

    let cancelled = false;
    const renderWidget = () => {
      if (cancelled || !recaptchaContainerRef.current || !window.grecaptcha) return;
      if (recaptchaWidgetIdRef.current !== null) return;
      try {
        recaptchaContainerRef.current.innerHTML = '';
        recaptchaWidgetIdRef.current = window.grecaptcha.render(recaptchaContainerRef.current, {
          sitekey: recaptchaSiteKey,
          theme: theme.isDark ? 'dark' : 'light',
          callback: (token: string) => {
            void verifyGoogleRecaptchaToken(token);
          },
          'expired-callback': () => {
            setReceipt(null);
            setCaptchaState('idle');
            setCaptchaError('reCAPTCHA expired. Please verify again.');
          },
          'error-callback': () => {
            setRecaptchaMode('challenge');
            setCaptchaError('Google reCAPTCHA widget could not connect; switched to server check.');
          },
        });
      } catch {
        setRecaptchaMode('challenge');
      }
    };

    if (window.grecaptcha && typeof window.grecaptcha.render === 'function') {
      renderWidget();
      return;
    }

    window.onFreddyRecaptchaLoad = () => {
      renderWidget();
    };

    const existing = document.querySelector('script[data-freddy-recaptcha="1"]');
    if (!existing) {
      const script = document.createElement('script');
      script.src = 'https://www.google.com/recaptcha/api.js?onload=onFreddyRecaptchaLoad&render=explicit';
      script.async = true;
      script.defer = true;
      script.setAttribute('data-freddy-recaptcha', '1');
      script.onerror = () => {
        if (!cancelled) {
          setRecaptchaMode('challenge');
        }
      };
      document.head.appendChild(script);
    }

    return () => {
      cancelled = true;
    };
  }, [recaptchaMode, recaptchaSiteKey, theme.isDark, verifyGoogleRecaptchaToken]);

  const fetchServerChallenge = useCallback(async () => {
    setCaptchaError(null);
    setCaptchaState('spinning');
    setSelectedTiles([]);
    try {
      const res = await fetch('/api/recaptcha/challenge');
      if (!res.ok) throw new Error('Unable to load verification challenge.');
      const data = (await res.json()) as ServerChallenge;
      setActiveChallenge(data);
      setCaptchaState('challenge');
    } catch (err) {
      setCaptchaState('idle');
      setCaptchaError(err instanceof Error ? err.message : 'Challenge request failed.');
    }
  }, []);

  const handleCheckboxClick = () => {
    if (captchaState === 'verified' || captchaState === 'spinning') return;
    setAuthError(null);
    void fetchServerChallenge();
  };

  const toggleTile = (tileId: number) => {
    setCaptchaError(null);
    setSelectedTiles((prev) =>
      prev.includes(tileId) ? prev.filter((id) => id !== tileId) : [...prev, tileId]
    );
  };

  const handleVerifyTiles = async () => {
    if (!activeChallenge || isVerifyingCaptcha) return;
    setCaptchaError(null);
    setIsVerifyingCaptcha(true);
    try {
      const res = await fetch('/api/recaptcha/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode: 'challenge',
          challengeId: activeChallenge.challengeId,
          challengeSig: activeChallenge.challengeSig,
          selectedIds: selectedTiles,
        }),
      });
      const data = (await res.json()) as {
        verified?: boolean;
        expired?: boolean;
        provider?: string;
        verifiedAt?: number;
        verificationToken?: string;
        error?: string;
      };
      if (!res.ok || !data.verified || !data.verificationToken) {
        if (data.expired) {
          void fetchServerChallenge();
        } else {
          setSelectedTiles([]);
        }
        throw new Error(data.error || 'Verification failed.');
      }

      const nextReceipt: VerificationReceipt = {
        verificationToken: data.verificationToken,
        provider: data.provider || 'freddy-server-challenge',
        verifiedAt: data.verifiedAt || Date.now(),
      };
      setReceipt(nextReceipt);
      setCaptchaState('verified');
      onVerifiedReceipt?.(
        {
          recaptchaVerified: true,
          recaptchaProvider: nextReceipt.provider,
          recaptchaVerifiedAt: nextReceipt.verifiedAt,
        },
        nextReceipt.verificationToken
      );
    } catch (err) {
      setCaptchaError(err instanceof Error ? err.message : 'Selection did not match.');
    } finally {
      setIsVerifyingCaptcha(false);
    }
  };

  const handleResetChecker = () => {
    setReceipt(null);
    setCaptchaError(null);
    setSelectedTiles([]);
    setCaptchaState('idle');
    if (recaptchaMode === 'google' && window.grecaptcha && recaptchaWidgetIdRef.current !== null) {
      try {
        window.grecaptcha.reset(recaptchaWidgetIdRef.current);
      } catch {
        // ignore
      }
    }
  };

  const handleGoogleSignIn = async () => {
    if (captchaState !== 'verified' || !receipt || isSigningIn) return;
    setAuthError(null);
    setPopupBlocked(false);
    setIsSigningIn(true);
    try {
      const fbUser = await signInWithGooglePopup();
      try {
        const verified = await verifyGoogleSessionOnServer(fbUser, receipt.verificationToken);
        onVerifiedReceipt?.(
          {
            googleVerified: verified.ok,
            emailVerified: verified.emailVerified,
            signInProvider: verified.signInProvider,
            recaptchaVerified: verified.recaptchaVerified,
            recaptchaProvider: verified.recaptchaProvider,
            recaptchaVerifiedAt: verified.recaptchaVerifiedAt,
          },
          receipt.verificationToken
        );
      } catch {
        // Firebase Auth already signed in; non-fatal if offline cert fetch skipped
      }
    } catch (error) {
      const code =
        typeof error === 'object' && error !== null && 'code' in error
          ? String((error as { code?: unknown }).code)
          : '';
      if (code === 'auth/popup-blocked') {
        setPopupBlocked(true);
      }
      setAuthError(formatGoogleAuthError(error));
    } finally {
      setIsSigningIn(false);
    }
  };

  const handleGoogleRedirectFallback = async () => {
    if (captchaState !== 'verified' || !receipt || isSigningIn) return;
    setAuthError(null);
    setIsSigningIn(true);
    try {
      sessionStorage.setItem('freddy_recaptcha_receipt', JSON.stringify(receipt));
      await signInWithGoogleRedirect();
    } catch (error) {
      setAuthError(formatGoogleAuthError(error));
      setIsSigningIn(false);
    }
  };

  const renderTileIcon = (type: 'diamond' | 'sun' | 'zap' | 'cpu') => {
    if (type === 'diamond') return <Diamond className="w-6 h-6" />;
    if (type === 'sun') return <Sun className="w-6 h-6" />;
    if (type === 'zap') return <Zap className="w-6 h-6" />;
    return <Cpu className="w-6 h-6" />;
  };

  const checkerStatusLabel =
    captchaState === 'verified'
      ? 'Passed'
      : isVerifyingCaptcha || captchaState === 'spinning'
        ? 'Checking...'
        : 'Required';

  return (
    <div
      className="relative min-h-screen w-full flex flex-col items-center justify-center p-4 sm:p-6 overflow-y-auto"
      style={{ backgroundColor: theme.shellBg, color: theme.textPrimary }}
    >
      {/* Backdrop Image & Scrim */}
      <div
        className="fixed inset-0 bg-cover bg-center transition-all duration-500"
        style={{ backgroundImage: `url(${theme.backdropImage})` }}
      />
      <div
        className="fixed inset-0 transition-all duration-500"
        style={{ background: theme.scrimStyle }}
      />

      {/* Top Theme Switcher Bar on Auth Gate */}
      <div className="relative z-10 w-full max-w-md mb-4 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-xs font-medium" style={{ color: theme.textSecondary }}>
          <Palette className="w-3.5 h-3.5" style={{ color: theme.accentHex }} />
          <span>Theme</span>
        </div>
        <div
          className="flex items-center gap-1.5 p-1 rounded-xl border backdrop-blur-md"
          style={{ backgroundColor: theme.cardBg, borderColor: theme.borderColor }}
        >
          {THEME_LIST.map((t) => {
            const active = t.id === activeThemeId;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => onChangeTheme(t.id)}
                title={t.name}
                aria-label={`Select ${t.name} theme`}
                className="w-6 h-6 rounded-lg transition-transform duration-150 focus-visible:outline-none focus-visible:ring-2"
                style={{
                  background: t.swatchGradient,
                  transform: active ? 'scale(1.12)' : 'scale(1)',
                  boxShadow: active ? `0 0 0 2px ${theme.accentHex}` : 'none',
                }}
              />
            );
          })}
        </div>
      </div>

      {/* Centered Auth Card */}
      <div
        className="relative z-10 w-full max-w-md rounded-2xl border backdrop-blur-xl p-6 sm:p-8 shadow-2xl"
        style={{ backgroundColor: theme.cardBg, borderColor: theme.borderColor }}
      >
        <div className="text-center mb-6">
          <div
            className="inline-flex items-center justify-center w-12 h-12 rounded-xl mb-3 font-display text-2xl font-extrabold"
            style={{ backgroundColor: theme.accentSoft, color: theme.accentHex }}
          >
            F
          </div>
          <h1 className="font-display text-3xl font-bold tracking-tight">Freddy&apos;s</h1>
          <p className="text-sm mt-1.5" style={{ color: theme.textSecondary }}>
            Complete the reCAPTCHA check and sign in with your Google Account to launch your workspace.
          </p>
        </div>

        {/* Fallback Accent Color Selection */}
        <div className="mb-5">
          <span
            className="block text-xs font-semibold mb-1.5"
            style={{ color: theme.textSecondary }}
          >
            Badge Accent Style
          </span>
          <div className="grid grid-cols-6 gap-2">
            {AVATAR_PRESETS.map((preset) => {
              const selected = preset.id === selectedAvatarId;
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => onSelectAvatarId(preset.id)}
                  title={preset.label}
                  className="h-8 rounded-xl flex items-center justify-center text-white text-xs font-bold transition-transform duration-150"
                  style={{
                    background: preset.bg,
                    transform: selected ? 'scale(1.06)' : 'scale(1)',
                    boxShadow: selected ? `0 0 0 2px ${theme.accentHex}` : 'none',
                  }}
                >
                  {selected && <Check className="w-4 h-4" />}
                </button>
              );
            })}
          </div>
        </div>

        {/* Server-Verified reCAPTCHA Checker */}
        <div
          className="rounded-xl border p-3.5 mb-5"
          style={{
            backgroundColor: theme.isDark ? 'rgba(9, 13, 22, 0.72)' : 'rgba(255, 255, 255, 0.85)',
            borderColor: captchaState === 'verified' ? 'rgba(16, 185, 129, 0.5)' : theme.borderColor,
          }}
        >
          {/* Checker Header Row */}
          <div
            className="flex items-center justify-between gap-2 pb-2.5 mb-2.5 border-b text-[11px]"
            style={{ borderColor: theme.borderColor, color: theme.textSecondary }}
          >
            <span className="flex items-center gap-1.5 font-semibold">
              <ShieldCheck className="w-3.5 h-3.5" style={{ color: theme.accentHex }} />
              <span>
                {recaptchaMode === 'google' ? 'Google reCAPTCHA v2' : 'reCAPTCHA Checker'}
              </span>
            </span>
            <div className="flex items-center gap-2">
              <span
                className="font-mono font-semibold"
                style={{
                  color: captchaState === 'verified' ? '#10b981' : theme.accentHex,
                }}
              >
                {checkerStatusLabel}
              </span>
              {captchaState === 'verified' && (
                <button
                  type="button"
                  onClick={handleResetChecker}
                  className="underline hover:opacity-80"
                  style={{ color: theme.textSecondary }}
                >
                  Re-check
                </button>
              )}
            </div>
          </div>

          {recaptchaMode === 'loading' ? (
            <div className="flex items-center gap-2 py-2 text-xs" style={{ color: theme.textSecondary }}>
              <RefreshCw className="w-4 h-4 animate-spin" style={{ color: theme.accentHex }} />
              <span>Initializing reCAPTCHA checker...</span>
            </div>
          ) : recaptchaMode === 'google' ? (
            <div>
              <div ref={recaptchaContainerRef} className="min-h-[78px] flex items-center justify-center" />
              {captchaState === 'verified' && receipt && (
                <div className="mt-2 flex items-center gap-1.5 text-xs text-emerald-500 font-medium">
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <span>Verified by Google reCAPTCHA &amp; server check</span>
                </div>
              )}
              {captchaError && <p className="text-xs text-rose-500 mt-2">{captchaError}</p>}
            </div>
          ) : (
            <>
              <div className="flex items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={handleCheckboxClick}
                  disabled={captchaState === 'verified'}
                  className="flex items-center gap-3 text-left group focus-visible:outline-none"
                >
                  <span
                    className="w-7 h-7 rounded-md border flex items-center justify-center transition-colors shrink-0"
                    style={{
                      borderColor: captchaState === 'verified' ? '#10b981' : theme.borderColor,
                      backgroundColor:
                        captchaState === 'verified'
                          ? 'rgba(16, 185, 129, 0.16)'
                          : theme.isDark
                            ? 'rgba(255,255,255,0.04)'
                            : '#ffffff',
                    }}
                  >
                    {captchaState === 'spinning' && (
                      <RefreshCw className="w-4 h-4 animate-spin" style={{ color: theme.accentHex }} />
                    )}
                    {captchaState === 'verified' && (
                      <Check className="w-4 h-4 text-emerald-500 stroke-[3]" />
                    )}
                  </span>
                  <span className="text-sm font-medium">
                    {captchaState === 'verified'
                      ? 'Human verification passed'
                      : "I'm not a robot"}
                  </span>
                </button>

                <div
                  className="flex flex-col items-end shrink-0 text-[10px] leading-tight"
                  style={{ color: theme.textSecondary }}
                >
                  <ShieldCheck className="w-5 h-5 mb-0.5" style={{ color: theme.accentHex }} />
                  <span>Server Check</span>
                </div>
              </div>

              {/* Server-Issued 3x3 Randomized Challenge Grid */}
              {captchaState === 'challenge' && activeChallenge && (
                <div className="mt-3.5 pt-3.5 border-t" style={{ borderColor: theme.borderColor }}>
                  <div className="flex items-center justify-between gap-2 mb-2.5">
                    <p className="text-xs font-semibold">{activeChallenge.promptLabel}</p>
                    <button
                      type="button"
                      onClick={() => void fetchServerChallenge()}
                      className="p-1.5 rounded-lg hover:opacity-80 transition-opacity"
                      title="New server challenge"
                      style={{ color: theme.textSecondary }}
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <div className="grid grid-cols-3 gap-2 mb-3">
                    {activeChallenge.tiles.map((tile) => {
                      const isSelected = selectedTiles.includes(tile.id);
                      return (
                        <button
                          key={tile.id}
                          type="button"
                          onClick={() => toggleTile(tile.id)}
                          className="h-14 rounded-lg border flex items-center justify-center transition-all duration-150"
                          style={{
                            borderColor: isSelected ? theme.accentHex : theme.borderColor,
                            backgroundColor: isSelected ? theme.accentSoft : 'transparent',
                            color: isSelected ? theme.accentHex : theme.textSecondary,
                          }}
                        >
                          {renderTileIcon(tile.type)}
                        </button>
                      );
                    })}
                  </div>

                  {captchaError && <p className="text-xs text-rose-500 mb-2">{captchaError}</p>}

                  <button
                    type="button"
                    disabled={isVerifyingCaptcha}
                    onClick={() => void handleVerifyTiles()}
                    className="w-full py-2 rounded-lg text-xs font-semibold transition-opacity hover:opacity-90 disabled:opacity-60"
                    style={{ backgroundColor: theme.accentHex, color: theme.accentContrastText }}
                  >
                    {isVerifyingCaptcha ? 'Verifying on server...' : 'Verify Selection'}
                  </button>
                </div>
              )}

              {captchaState !== 'challenge' && captchaError && (
                <p className="text-xs text-rose-500 mt-2">{captchaError}</p>
              )}
            </>
          )}
        </div>

        {authError && (
          <div
            className="mb-4 px-3.5 py-2.5 rounded-xl border border-rose-500/40 bg-rose-500/10 text-rose-400 text-xs space-y-2 leading-relaxed"
            role="alert"
          >
            <div className="flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{authError}</span>
            </div>
            {popupBlocked && (
              <button
                type="button"
                onClick={() => void handleGoogleRedirectFallback()}
                className="underline font-semibold text-rose-300 hover:text-rose-200"
              >
                Continue via Google Redirect instead
              </button>
            )}
          </div>
        )}

        {/* Official Google Sign-In Button */}
        <button
          type="button"
          onClick={() => void handleGoogleSignIn()}
          disabled={captchaState !== 'verified' || isSigningIn}
          className="w-full h-11 px-4 rounded-xl font-medium text-sm flex items-center justify-center gap-3 border transition-all duration-150 disabled:opacity-45 disabled:cursor-not-allowed hover:shadow-md"
          style={{
            backgroundColor: captchaState === 'verified' ? '#ffffff' : 'transparent',
            color: captchaState === 'verified' ? '#1f1f1f' : theme.textSecondary,
            borderColor: captchaState === 'verified' ? '#747775' : theme.borderColor,
          }}
        >
          {captchaState !== 'verified' ? (
            <>
              <Lock className="w-4 h-4" />
              <span>Complete reCAPTCHA check to Sign in with Google</span>
            </>
          ) : isSigningIn ? (
            <>
              <RefreshCw className="w-4 h-4 animate-spin text-slate-700" />
              <span>Signing in with Google...</span>
            </>
          ) : (
            <>
              <svg className="w-[18px] h-[18px] shrink-0" viewBox="0 0 48 48" aria-hidden="true">
                <path
                  fill="#EA4335"
                  d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
                />
                <path
                  fill="#4285F4"
                  d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
                />
                <path
                  fill="#FBBC05"
                  d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
                />
                <path
                  fill="#34A853"
                  d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
                />
                <path fill="none" d="M0 0h48v48H0z" />
              </svg>
              <span>Sign in with Google</span>
            </>
          )}
        </button>

        {/* Collapsible Setup Info */}
        <div className="mt-5 pt-4 border-t" style={{ borderColor: theme.borderColor }}>
          <button
            type="button"
            onClick={() => setShowSetupGuide((prev) => !prev)}
            className="w-full flex items-center justify-between text-xs font-medium transition-opacity hover:opacity-80"
            style={{ color: theme.textSecondary }}
          >
            <span className="flex items-center gap-1.5">
              <KeyRound className="w-3.5 h-3.5" style={{ color: theme.accentHex }} />
              Google Sign-In &amp; reCAPTCHA Status
            </span>
            {showSetupGuide ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
          </button>

          {showSetupGuide && (
            <div
              className="mt-3 p-3 rounded-xl border text-xs space-y-2 leading-relaxed"
              style={{
                backgroundColor: theme.isDark ? 'rgba(9, 13, 22, 0.7)' : 'rgba(255, 255, 255, 0.8)',
                borderColor: theme.borderColor,
                color: theme.textSecondary,
              }}
            >
              <p>
                <strong style={{ color: theme.textPrimary }}>1. Google Sign-In Active:</strong>{' '}
                Uses Firebase Authentication with your real Google account and verifies your ID token
                on the server.
              </p>
              <p>
                <strong style={{ color: theme.textPrimary }}>2. Google reCAPTCHA v2 (Optional Keys):</strong>{' '}
                Add <code className="font-mono">RECAPTCHA_SITE_KEY</code> and{' '}
                <code className="font-mono">RECAPTCHA_SECRET_KEY</code> in{' '}
                <strong>Settings &gt; Secrets</strong> to render Google&apos;s official v2 widget;
                otherwise Freddy&apos;s runs a server-signed human verification check automatically.
              </p>
            </div>
          )}
        </div>
      </div>

      <p
        className="relative z-10 mt-4 text-xs flex items-center gap-1.5"
        style={{ color: theme.textSecondary }}
      >
        <Sparkles className="w-3.5 h-3.5" style={{ color: theme.accentHex }} />
        Auto-cloak protects your tab as &ldquo;Home - Classroom&rdquo; whenever you switch away.
      </p>
    </div>
  );
};
