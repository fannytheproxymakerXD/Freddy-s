import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  ExternalLink,
  Globe,
  Home,
  Info,
  LayoutGrid,
  PlusSquare,
  RotateCw,
  ShieldCheck,
  X,
} from 'lucide-react';
import { GOOGLE_PRODUCTS } from '../data/googleProducts';
import type { ThemeConfig } from '../data/themes';

interface ProxyBrowserViewProps {
  theme: ThemeConfig;
  proxyUrl: string;
  canGoBack: boolean;
  canGoForward: boolean;
  onNavigateUrl: (url: string) => void;
  onBack: () => void;
  onForward: () => void;
  onExitProxy: () => void;
  onOpenInNewTab: (url: string) => void;
}

export function normalizeUrlInput(raw: string): string {
  const trimmed = raw.trim();
  if (/^https?:\/\//i.test(trimmed)) {
    return trimmed;
  }
  return `https://${trimmed}`;
}

function getProxySessionId(): string {
  try {
    const existing = sessionStorage.getItem('freddy_px_sid');
    if (existing && /^[a-zA-Z0-9_-]{8,64}$/.test(existing)) {
      return existing;
    }
    const created = `px_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
    sessionStorage.setItem('freddy_px_sid', created);
    return created;
  } catch {
    return `px_${Date.now().toString(36)}_mem`;
  }
}

export const ProxyBrowserView: React.FC<ProxyBrowserViewProps> = ({
  theme,
  proxyUrl,
  canGoBack,
  canGoForward,
  onNavigateUrl,
  onBack,
  onForward,
  onExitProxy,
  onOpenInNewTab,
}) => {
  const [addressInput, setAddressInput] = useState(proxyUrl);
  const [liveUrl, setLiveUrl] = useState(proxyUrl);
  const [reloadNonce, setReloadNonce] = useState(0);
  const [isLoading, setIsLoading] = useState(true);
  const [showGoogleApps, setShowGoogleApps] = useState(false);
  const [dismissedAuthNotice, setDismissedAuthNotice] = useState(false);
  const iframeRef = useRef<HTMLIFrameElement | null>(null);

  const proxySessionId = useMemo(() => getProxySessionId(), []);

  useEffect(() => {
    setAddressInput(proxyUrl);
    setLiveUrl(proxyUrl);
    setIsLoading(true);
    setDismissedAuthNotice(false);
  }, [proxyUrl]);

  useEffect(() => {
    const onMessage = (event: MessageEvent) => {
      if (event.source !== iframeRef.current?.contentWindow) return;
      const payload = event.data as { type?: string; url?: string } | null;
      if (!payload || typeof payload.url !== 'string' || !payload.url) return;

      if (payload.type === 'FREDDY_PROXY_NAV') {
        onNavigateUrl(payload.url);
      } else if (payload.type === 'FREDDY_PROXY_NEW_TAB') {
        onOpenInNewTab(payload.url);
      } else if (payload.type === 'FREDDY_PROXY_URL_SYNC') {
        setAddressInput(payload.url);
        setLiveUrl(payload.url);
      }
    };
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, [onNavigateUrl, onOpenInNewTab]);

  const handleSubmitAddress = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = addressInput.trim();
    if (!trimmed) return;
    const target = normalizeUrlInput(trimmed);
    if (target === proxyUrl) {
      setIsLoading(true);
      setReloadNonce((n) => n + 1);
    } else {
      onNavigateUrl(target);
    }
  };

  const proxiedSrc = `/api/proxy?url=${encodeURIComponent(proxyUrl)}&sid=${encodeURIComponent(
    proxySessionId
  )}&_r=${reloadNonce}`;

  const isGoogleAccountsRedirect = liveUrl.includes('accounts.google.com');

  return (
    <div className="flex-1 flex flex-col min-h-0">
      {/* Proxy Browser Toolbar */}
      <div
        className="px-3 sm:px-4 py-2 border-b backdrop-blur-xl flex flex-wrap items-center gap-2 shrink-0"
        style={{ backgroundColor: theme.chromeBg, borderColor: theme.borderColor }}
      >
        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={onExitProxy}
            title="Back to Freddy's Search"
            className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs font-semibold hover:opacity-90"
            style={{ borderColor: theme.borderColor, color: theme.textPrimary }}
          >
            <Home className="w-3.5 h-3.5" style={{ color: theme.accentHex }} />
            <span className="hidden sm:inline">Search</span>
          </button>

          <button
            type="button"
            onClick={onBack}
            disabled={!canGoBack}
            aria-label="Back"
            className="p-1.5 rounded-lg border disabled:opacity-35 hover:opacity-85"
            style={{ borderColor: theme.borderColor, color: theme.textPrimary }}
          >
            <ArrowLeft className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            onClick={onForward}
            disabled={!canGoForward}
            aria-label="Forward"
            className="p-1.5 rounded-lg border disabled:opacity-35 hover:opacity-85"
            style={{ borderColor: theme.borderColor, color: theme.textPrimary }}
          >
            <ArrowRight className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            onClick={() => {
              setIsLoading(true);
              setReloadNonce((n) => n + 1);
            }}
            aria-label="Reload page"
            className="p-1.5 rounded-lg border hover:opacity-85"
            style={{ borderColor: theme.borderColor, color: theme.textPrimary }}
          >
            <RotateCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} />
          </button>
        </div>

        {/* Address Bar */}
        <form onSubmit={handleSubmitAddress} className="flex-1 min-w-[180px]">
          <div
            className="flex items-center gap-2 px-3 py-1.5 rounded-xl border"
            style={{
              backgroundColor: theme.isDark
                ? 'rgba(9, 13, 22, 0.78)'
                : 'rgba(255, 255, 255, 0.92)',
              borderColor: theme.borderColor,
            }}
          >
            <ShieldCheck className="w-3.5 h-3.5 shrink-0" style={{ color: theme.accentHex }} />
            <input
              type="text"
              value={addressInput}
              onChange={(e) => setAddressInput(e.target.value)}
              placeholder="Enter URL to browse through proxy..."
              className="flex-1 bg-transparent text-xs font-mono outline-none min-w-0"
              style={{ color: theme.textPrimary }}
            />
            <button
              type="submit"
              className="text-[11px] font-semibold px-2 py-0.5 rounded-md shrink-0"
              style={{ backgroundColor: theme.accentSoft, color: theme.accentHex }}
            >
              Go
            </button>
          </div>
        </form>

        <div className="flex items-center gap-1.5 shrink-0">
          {/* Google Apps Proxy Quick Switcher */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setShowGoogleApps((p) => !p)}
              title="Launch Google products in proxy"
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs font-medium hover:opacity-90 whitespace-nowrap"
              style={{ borderColor: theme.borderColor, color: theme.textPrimary }}
            >
              <LayoutGrid className="w-3.5 h-3.5" style={{ color: theme.accentHex }} />
              <span className="hidden sm:inline">Google Apps</span>
            </button>

            {showGoogleApps && (
              <>
                <div className="fixed inset-0 z-40" onClick={() => setShowGoogleApps(false)} />
                <div
                  className="absolute right-0 mt-2 w-72 rounded-xl border shadow-2xl p-2 z-50 backdrop-blur-xl grid grid-cols-2 gap-1.5 max-h-80 overflow-y-auto freddy-scroll"
                  style={{ backgroundColor: theme.elevatedBg, borderColor: theme.borderColor }}
                >
                  {GOOGLE_PRODUCTS.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        setShowGoogleApps(false);
                        onNavigateUrl(item.url);
                      }}
                      className="text-left px-2.5 py-2 rounded-lg text-xs font-medium hover:bg-white/5 flex items-center gap-2 transition-colors"
                      style={{ color: theme.textPrimary }}
                    >
                      <span
                        className="w-2.5 h-2.5 rounded-sm shrink-0"
                        style={{ backgroundColor: item.accent }}
                      />
                      <span className="truncate">{item.name}</span>
                    </button>
                  ))}
                </div>
              </>
            )}
          </div>

          <button
            type="button"
            onClick={() => onOpenInNewTab(liveUrl)}
            title="Duplicate proxied page in a new Freddy's tab"
            className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs font-medium hover:opacity-90"
            style={{ borderColor: theme.borderColor, color: theme.textSecondary }}
          >
            <PlusSquare className="w-3.5 h-3.5" style={{ color: theme.accentHex }} />
            <span className="hidden md:inline">New Tab</span>
          </button>

          <a
            href={liveUrl}
            target="_blank"
            rel="noreferrer"
            title="Open original URL externally"
            className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg border text-xs font-medium hover:opacity-90"
            style={{ borderColor: theme.borderColor, color: theme.textSecondary }}
          >
            <Globe className="w-3.5 h-3.5" />
            <ExternalLink className="w-3 h-3" />
          </a>
        </div>
      </div>

      {/* Helpful notice when Google Workspace redirects to accounts.google.com */}
      {isGoogleAccountsRedirect && !dismissedAuthNotice && (
        <div
          className="px-4 py-2 border-b text-xs flex items-center justify-between gap-3 shrink-0"
          style={{
            backgroundColor: theme.accentSoft,
            borderColor: theme.borderColor,
            color: theme.textPrimary,
          }}
        >
          <span className="flex items-center gap-2 min-w-0">
            <Info className="w-3.5 h-3.5 shrink-0" style={{ color: theme.accentHex }} />
            <span className="truncate">
              Google Workspace apps redirect to Google Sign-In. If Google blocks login inside a proxy, click the external globe icon on the right.
            </span>
          </span>
          <button
            type="button"
            onClick={() => setDismissedAuthNotice(true)}
            aria-label="Dismiss notice"
            className="p-1 rounded hover:opacity-75 shrink-0"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Loading Indicator */}
      {isLoading && (
        <div className="h-0.5 w-full overflow-hidden bg-slate-500/20 shrink-0">
          <div
            className="h-full w-1/2 animate-pulse"
            style={{ backgroundColor: theme.accentHex }}
          />
        </div>
      )}

      {/* Proxied Content Frame */}
      <div className="relative flex-1 bg-white min-h-0">
        <iframe
          ref={iframeRef}
          key={proxiedSrc}
          src={proxiedSrc}
          title={`Proxied view: ${proxyUrl}`}
          className="w-full h-full border-0 block"
          onLoad={() => setIsLoading(false)}
          sandbox="allow-scripts allow-same-origin allow-forms allow-popups allow-popups-to-escape-sandbox"
        />
      </div>
    </div>
  );
};
