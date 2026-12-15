import React, { useCallback, useEffect, useRef, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  Bot,
  Check,
  ExternalLink,
  Eye,
  EyeOff,
  LogOut,
  Palette,
  Settings,
  Shield,
  X,
} from 'lucide-react';
import { AiAgentView } from './components/AiAgentView';
import { AuthGate } from './components/AuthGate';
import { DiscordChatView } from './components/DiscordChatView';
import { GamesHubView } from './components/GamesHubView';
import { MiniMusicBar } from './components/MiniMusicBar';
import { MusicPlayerView } from './components/MusicPlayerView';
import { SearchHome } from './components/SearchHome';
import { SettingsModal } from './components/SettingsModal';
import { TabBar } from './components/TabBar';
import {
  AVATAR_PRESETS,
  INITIAL_DISCORD_CHANNELS,
  INITIAL_TRACKS,
} from './data/portalCatalog';
import { SEARCH_ENGINES } from './data/searchEngines';
import { THEME_LIST, THEMES } from './data/themes';
import { useAutoCloak } from './hooks/useAutoCloak';
import {
  consumeGoogleRedirectResult,
  loadUserPreferences,
  signOutGoogle,
  subscribeToAuthChanges,
  syncUserPreferences,
  verifyGoogleSessionOnServer,
} from './lib/firebase';
import { synthAudio } from './services/synthAudio';
import type {
  AiChatMessage,
  AuthVerificationSummary,
  DiscordChannel,
  GameCategory,
  MusicTrack,
  SearchBehavior,
  SearchEngineId,
  SearchState,
  TabView,
  ThemeId,
  UserProfile,
  WorkspaceTab,
} from './types';

function createInitialSearchState(): SearchState {
  return {
    query: '',
    mode: 'web',
    submittedQuery: '',
    isLoading: false,
    error: null,
    instantAnswer: null,
    webResults: [],
    liveFetched: false,
  };
}

function getTabDefaultTitle(view: TabView): string {
  switch (view) {
    case 'games':
      return 'Games Hub';
    case 'music':
      return 'SoundCloud Music';
    case 'chat':
      return 'Discord Chat';
    case 'ai':
      return 'AI Agent';
    default:
      return "Freddy's Search";
  }
}

let tabSequence = 1;

function createTab(initialView: TabView = 'search'): WorkspaceTab {
  const id = `tab-${Date.now()}-${tabSequence++}`;
  return {
    id,
    title: getTabDefaultTitle(initialView),
    view: initialView,
    searchState: createInitialSearchState(),
    proxyUrl: null,
    proxyHistory: [],
    proxyHistoryIndex: -1,
    gamesFilter: 'all',
    activeGameId: null,
    aiPersonaId: 'homework',
    aiMessages: [],
    activeChannelId: 'general',
  };
}

function buildSimulatedReply(channelId: DiscordChannel['id'], userText: string): {
  author: string;
  role: 'Bot' | 'Admin' | 'Builder' | 'Member';
  avatarBg: string;
  avatarText: string;
  content: string;
} {
  const lower = userText.toLowerCase();
  if (lower.includes('game') || lower.includes('score') || channelId === 'lumin-games') {
    return {
      author: 'Cipher',
      role: 'Member',
      avatarBg: '#6366f1',
      avatarText: 'CP',
      content:
        'Nice! If you are running Lumin SDK or GN-Math titles, try hitting Fullscreen in the theater bar for tighter focus.',
    };
  }
  if (lower.includes('math') || channelId === 'gn-math') {
    return {
      author: 'Kai',
      role: 'Builder',
      avatarBg: '#f59e0b',
      avatarText: 'KA',
      content:
        'GN-Math wave rules rotate every 100 points in Prime Dash—stay in the center lane whenever a rule switches.',
    };
  }
  if (lower.includes('music') || lower.includes('track') || lower.includes('lofi')) {
    return {
      author: 'Nova',
      role: 'Admin',
      avatarBg: '#10b981',
      avatarText: 'NV',
      content:
        'You can paste any public SoundCloud track or playlist link in the Music tab and keep browsing other tabs while it plays.',
    };
  }
  return {
    author: 'FreddyBot',
    role: 'Bot',
    avatarBg: '#06b6d4',
    avatarText: 'FB',
    content: `Got it: "${userText.slice(0, 70)}". Jump into the AI Agent tab or open the floating AI drawer anytime if you want a deeper breakdown.`,
  };
}

export default function App() {
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [user, setUser] = useState<UserProfile | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [authVerification, setAuthVerification] = useState<AuthVerificationSummary | null>(null);
  const recaptchaTokenRef = useRef<string | null>(null);
  const [selectedAvatarId, setSelectedAvatarId] = useState<string>(
    () => localStorage.getItem('freddy_avatar_id_v1') || AVATAR_PRESETS[0].id
  );
  const [avatarImgError, setAvatarImgError] = useState(false);
  const avatarIdRef = useRef(selectedAvatarId);
  const prefsLoadedUidRef = useRef<string | null>(null);

  const [themeId, setThemeId] = useState<ThemeId>(() => {
    const saved = localStorage.getItem('freddy_theme_v1') as ThemeId | null;
    return saved && THEMES[saved] ? saved : 'cyberpunk';
  });

  const [searchEngineId, setSearchEngineId] = useState<SearchEngineId>(() => {
    const saved = localStorage.getItem('freddy_search_engine_v1') as SearchEngineId | null;
    return saved && SEARCH_ENGINES[saved] ? saved : 'freddys';
  });

  const [searchBehavior, setSearchBehavior] = useState<SearchBehavior>(() => {
    const saved = localStorage.getItem('freddy_search_behavior_v1') as SearchBehavior | null;
    return saved === 'new-tab' ? 'new-tab' : 'in-tab';
  });

  const theme = THEMES[themeId];
  const activeSearchEngine = SEARCH_ENGINES[searchEngineId];

  // Keep document root .dark class synced with active theme
  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme.isDark);
    localStorage.setItem('freddy_theme_v1', themeId);
  }, [theme.isDark, themeId]);

  useEffect(() => {
    localStorage.setItem('freddy_search_engine_v1', searchEngineId);
  }, [searchEngineId]);

  useEffect(() => {
    localStorage.setItem('freddy_search_behavior_v1', searchBehavior);
  }, [searchBehavior]);

  useEffect(() => {
    avatarIdRef.current = selectedAvatarId;
    localStorage.setItem('freddy_avatar_id_v1', selectedAvatarId);
    setUser((prev) => (prev ? { ...prev, avatarId: selectedAvatarId } : prev));
  }, [selectedAvatarId]);

  // Auth Readiness Gate & real Google Sign-In state subscription
  useEffect(() => {
    localStorage.removeItem('freddy_user_v1');
    try {
      const savedReceiptRaw = sessionStorage.getItem('freddy_recaptcha_receipt');
      if (savedReceiptRaw) {
        const parsed = JSON.parse(savedReceiptRaw) as {
          verificationToken?: string;
          provider?: string;
          verifiedAt?: number;
        };
        if (parsed.verificationToken) {
          recaptchaTokenRef.current = parsed.verificationToken;
          setAuthVerification((prev) => ({
            googleVerified: prev?.googleVerified ?? false,
            emailVerified: prev?.emailVerified ?? false,
            signInProvider: prev?.signInProvider ?? 'google.com',
            recaptchaVerified: true,
            recaptchaProvider: parsed.provider || null,
            recaptchaVerifiedAt: parsed.verifiedAt || null,
          }));
        }
        sessionStorage.removeItem('freddy_recaptcha_receipt');
      }
    } catch {
      // ignore
    }

    void consumeGoogleRedirectResult();

    const unsubscribe = subscribeToAuthChanges((fbUser) => {
      setFirebaseUser(fbUser);
      setAvatarImgError(false);
      if (fbUser) {
        const fallbackName =
          fbUser.displayName?.trim() || fbUser.email?.split('@')[0] || 'Google User';
        setUser({
          uid: fbUser.uid,
          name: fallbackName,
          email: fbUser.email || '',
          avatarId: avatarIdRef.current,
          photoUrl: fbUser.photoURL || undefined,
          signedInAt: Date.now(),
        });
        void verifyGoogleSessionOnServer(fbUser, recaptchaTokenRef.current)
          .then((verified) => {
            setAuthVerification((prev) => ({
              googleVerified: verified.ok,
              emailVerified: verified.emailVerified,
              signInProvider: verified.signInProvider,
              recaptchaVerified: verified.recaptchaVerified || Boolean(prev?.recaptchaVerified),
              recaptchaProvider: verified.recaptchaProvider || prev?.recaptchaProvider || null,
              recaptchaVerifiedAt: verified.recaptchaVerifiedAt || prev?.recaptchaVerifiedAt || null,
            }));
          })
          .catch(() => {
            // Non-fatal if offline cert check cannot reach googleapis.com
          });
      } else {
        prefsLoadedUidRef.current = null;
        recaptchaTokenRef.current = null;
        setAuthVerification(null);
        setUser(null);
      }
      setAuthReady(true);
    });
    return unsubscribe;
  }, []);

  // Load saved Firestore user preferences after authentication
  useEffect(() => {
    if (!authReady || !firebaseUser) return;
    let cancelled = false;
    const uid = firebaseUser.uid;

    void (async () => {
      try {
        const savedPrefs = await loadUserPreferences(uid);
        if (cancelled) return;
        if (savedPrefs) {
          setThemeId(savedPrefs.themeId);
          setSearchEngineId(savedPrefs.searchEngineId);
          setSearchBehavior(savedPrefs.searchBehavior);
        }
      } catch (err) {
        console.error('Failed to load user preferences:', err);
      } finally {
        if (!cancelled) {
          prefsLoadedUidRef.current = uid;
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [authReady, firebaseUser]);

  // Debounced sync of workspace preferences to Firestore (>= 1s)
  useEffect(() => {
    if (!authReady || !firebaseUser || prefsLoadedUidRef.current !== firebaseUser.uid) {
      return;
    }
    const timer = window.setTimeout(() => {
      void syncUserPreferences({
        user: firebaseUser,
        themeId,
        searchEngineId,
        searchBehavior,
      }).catch((err) => {
        console.error('Failed to sync user preferences:', err);
      });
    }, 1000);

    return () => window.clearTimeout(timer);
  }, [authReady, firebaseUser, themeId, searchEngineId, searchBehavior]);

  const {
    autoCloakEnabled,
    lockedCloak,
    toggleLockCloak,
    toggleAutoCloak,
    launchAboutBlank,
  } = useAutoCloak();

  // Multi-tab workspace state
  const [tabs, setTabs] = useState<WorkspaceTab[]>(() => [createTab('search')]);
  const [activeTabId, setActiveTabId] = useState<string>(() => tabs[0].id);

  // Menus & Drawers
  const [showThemeMenu, setShowThemeMenu] = useState(false);
  const [showCloakMenu, setShowCloakMenu] = useState(false);
  const [showUserMenu, setShowUserMenu] = useState(false);
  const [showAiDrawer, setShowAiDrawer] = useState(false);
  const [showSettingsModal, setShowSettingsModal] = useState(false);
  const [aboutBlankNotice, setAboutBlankNotice] = useState(false);

  // Floating AI Drawer independent session
  const [drawerPersonaId, setDrawerPersonaId] = useState('coding');
  const [drawerMessages, setDrawerMessages] = useState<AiChatMessage[]>([]);

  // Persistent Global Music State
  const [activeTrackIndex, setActiveTrackIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [volume, setVolume] = useState(0.55);
  const [soundcloudUrl, setSoundcloudUrl] = useState<string | null>(null);

  const activeTrack: MusicTrack = INITIAL_TRACKS[activeTrackIndex] ?? INITIAL_TRACKS[0];

  // Discord Channels State
  const [channels, setChannels] = useState<DiscordChannel[]>(INITIAL_DISCORD_CHANNELS);

  // Handle Web Audio synth engine sync
  useEffect(() => {
    synthAudio.setVolume(volume);
  }, [volume]);

  useEffect(() => {
    if (isPlaying && !soundcloudUrl) {
      synthAudio.start(activeTrack);
    } else {
      synthAudio.stop();
    }
    return () => {
      synthAudio.stop();
    };
  }, [isPlaying, activeTrack, soundcloudUrl]);

  // Advance track progress timer when playing built-in tracks
  useEffect(() => {
    if (!isPlaying || soundcloudUrl) return;
    const timer = window.setInterval(() => {
      setElapsedSec((prev) => {
        if (prev + 1 >= activeTrack.durationSec) {
          setActiveTrackIndex((idx) => (idx + 1) % INITIAL_TRACKS.length);
          return 0;
        }
        return prev + 1;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [isPlaying, soundcloudUrl, activeTrack.durationSec]);

  const handleSignOut = async () => {
    synthAudio.stop();
    setIsPlaying(false);
    setShowUserMenu(false);
    try {
      await signOutGoogle();
    } catch (err) {
      console.error('Google Sign-Out failed:', err);
    }
  };

  // Tab management helpers
  const updateTab = useCallback((tabId: string, updater: (tab: WorkspaceTab) => WorkspaceTab) => {
    setTabs((prev) => prev.map((t) => (t.id === tabId ? updater(t) : t)));
  }, []);

  const handleNewTab = useCallback((initialView: TabView = 'search') => {
    const fresh = createTab(initialView);
    setTabs((prev) => [...prev, fresh]);
    setActiveTabId(fresh.id);
  }, []);

  const handleCloseTab = useCallback(
    (tabId: string) => {
      setTabs((prev) => {
        if (prev.length <= 1) {
          const replacement = createTab('search');
          setActiveTabId(replacement.id);
          return [replacement];
        }
        const idx = prev.findIndex((t) => t.id === tabId);
        const nextTabs = prev.filter((t) => t.id !== tabId);
        if (tabId === activeTabId) {
          const fallback = nextTabs[Math.max(0, idx - 1)] ?? nextTabs[0];
          setActiveTabId(fallback.id);
        }
        return nextTabs;
      });
    },
    [activeTabId]
  );

  // Keyboard shortcuts for fast multi-tab control (Ctrl/Cmd + T / W)
  useEffect(() => {
    if (!user) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 't') {
        e.preventDefault();
        handleNewTab('search');
      } else if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'w') {
        e.preventDefault();
        handleCloseTab(activeTabId);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [user, activeTabId, handleNewTab, handleCloseTab]);

  // Proxy navigation per tab
  const getDomainTitle = (url: string): string => {
    try {
      return new URL(url).hostname.replace(/^www\./, '');
    } catch {
      return 'Web Proxy';
    }
  };

  const handleOpenInProxy = useCallback(
    (tabId: string, url: string) => {
      updateTab(tabId, (tab) => {
        const sliced = tab.proxyHistory.slice(0, tab.proxyHistoryIndex + 1);
        const nextHistory = [...sliced, url];
        return {
          ...tab,
          view: 'search',
          title: getDomainTitle(url),
          proxyUrl: url,
          proxyHistory: nextHistory,
          proxyHistoryIndex: nextHistory.length - 1,
        };
      });
    },
    [updateTab]
  );

  const handleProxyBack = useCallback(
    (tabId: string) => {
      updateTab(tabId, (tab) => {
        if (tab.proxyHistoryIndex <= 0) return tab;
        const nextIdx = tab.proxyHistoryIndex - 1;
        const nextUrl = tab.proxyHistory[nextIdx];
        return {
          ...tab,
          proxyUrl: nextUrl,
          proxyHistoryIndex: nextIdx,
          title: getDomainTitle(nextUrl),
        };
      });
    },
    [updateTab]
  );

  const handleProxyForward = useCallback(
    (tabId: string) => {
      updateTab(tabId, (tab) => {
        if (tab.proxyHistoryIndex >= tab.proxyHistory.length - 1) return tab;
        const nextIdx = tab.proxyHistoryIndex + 1;
        const nextUrl = tab.proxyHistory[nextIdx];
        return {
          ...tab,
          proxyUrl: nextUrl,
          proxyHistoryIndex: nextIdx,
          title: getDomainTitle(nextUrl),
        };
      });
    },
    [updateTab]
  );

  const handleExitProxy = useCallback(
    (tabId: string) => {
      updateTab(tabId, (tab) => ({
        ...tab,
        proxyUrl: null,
        title: tab.searchState.submittedQuery
          ? tab.searchState.submittedQuery.slice(0, 22)
          : "Freddy's Search",
      }));
    },
    [updateTab]
  );

  const handleOpenProxyInNewTab = useCallback((url: string) => {
    const fresh = createTab('search');
    fresh.proxyUrl = url;
    fresh.proxyHistory = [url];
    fresh.proxyHistoryIndex = 0;
    fresh.title = getDomainTitle(url);
    setTabs((prev) => [...prev, fresh]);
    setActiveTabId(fresh.id);
  }, []);

  // Web search execution per tab
  const handleSubmitWebSearch = async (tabId: string, query: string) => {
    if (searchBehavior === 'new-tab') {
      const targetUrl = activeSearchEngine.buildUrl(query);
      handleOpenProxyInNewTab(targetUrl);
      return;
    }

    updateTab(tabId, (tab) => ({
      ...tab,
      proxyUrl: null,
      title: `${query.slice(0, 22)}${query.length > 22 ? '…' : ''}`,
      searchState: {
        ...tab.searchState,
        query,
        submittedQuery: query,
        isLoading: true,
        error: null,
      },
    }));

    try {
      const res = await fetch(`/api/search?q=${encodeURIComponent(query)}`);
      if (!res.ok) {
        throw new Error(`Search failed (${res.status})`);
      }
      const data = (await res.json()) as {
        instantAnswer: SearchState['instantAnswer'];
        results: SearchState['webResults'];
        liveFetched: boolean;
      };
      updateTab(tabId, (tab) => ({
        ...tab,
        searchState: {
          ...tab.searchState,
          isLoading: false,
          instantAnswer: data.instantAnswer,
          webResults: data.results,
          liveFetched: data.liveFetched,
        },
      }));
    } catch (err) {
      updateTab(tabId, (tab) => ({
        ...tab,
        searchState: {
          ...tab.searchState,
          isLoading: false,
          error: err instanceof Error ? err.message : 'Unable to complete search.',
        },
      }));
    }
  };

  // Navigate active tab between views
  const handleNavigateTabView = (
    tabId: string,
    view: TabView,
    options?: {
      gamesFilter?: GameCategory;
      gameId?: string;
      aiPrompt?: string;
      channelId?: DiscordChannel['id'];
    }
  ) => {
    updateTab(tabId, (tab) => {
      let nextMessages = tab.aiMessages;
      if (view === 'ai' && options?.aiPrompt) {
        const now = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
        nextMessages = [
          ...tab.aiMessages,
          {
            id: `u-search-${Date.now()}`,
            role: 'user',
            content: `Explain and summarize: ${options.aiPrompt}`,
            timestamp: now,
          },
          {
            id: `a-search-${Date.now() + 1}`,
            role: 'assistant',
            content: `Ready to help with **${options.aiPrompt}**. Ask a follow-up question below or switch AI personas above to tailor the explanation.`,
            timestamp: now,
            mode: 'demo',
          },
        ];
      }

      const nextProxyUrl =
        view === 'search' && tab.view === 'search' ? null : tab.proxyUrl;
      return {
        ...tab,
        view,
        proxyUrl: nextProxyUrl,
        title:
          view === 'search' && nextProxyUrl
            ? getDomainTitle(nextProxyUrl)
            : getTabDefaultTitle(view),
        gamesFilter: options?.gamesFilter ?? tab.gamesFilter,
        activeGameId: options?.gameId ?? (view === 'games' ? tab.activeGameId : null),
        activeChannelId: options?.channelId ?? tab.activeChannelId,
        aiMessages: nextMessages,
      };
    });
  };

  // Discord message + simulated response
  const handleSendDiscordMessage = (channelId: DiscordChannel['id'], text: string) => {
    if (!user) return;
    const avatarPreset = AVATAR_PRESETS.find((a) => a.id === user.avatarId) ?? AVATAR_PRESETS[0];
    const nowLabel = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

    setChannels((prev) =>
      prev.map((ch) =>
        ch.id === channelId
          ? {
              ...ch,
              messages: [
                ...ch.messages,
                {
                  id: `msg-${Date.now()}`,
                  author: user.name,
                  role: 'Member',
                  avatarBg: avatarPreset.bg,
                  avatarText: (user.name[0] || 'F').toUpperCase(),
                  content: text,
                  timestamp: nowLabel,
                  reactions: [],
                },
              ],
            }
          : ch
      )
    );

    // Simulated active responder
    window.setTimeout(() => {
      const reply = buildSimulatedReply(channelId, text);
      const replyTime = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
      setChannels((prev) =>
        prev.map((ch) =>
          ch.id === channelId
            ? {
                ...ch,
                messages: [
                  ...ch.messages,
                  {
                    id: `bot-${Date.now()}`,
                    ...reply,
                    timestamp: replyTime,
                    reactions: [{ emoji: '👍', count: 1 }],
                  },
                ],
              }
            : ch
        )
      );
    }, 1150);
  };

  const handleToggleReaction = (
    channelId: DiscordChannel['id'],
    messageId: string,
    emoji: string
  ) => {
    setChannels((prev) =>
      prev.map((ch) => {
        if (ch.id !== channelId) return ch;
        return {
          ...ch,
          messages: ch.messages.map((msg) => {
            if (msg.id !== messageId) return msg;
            const existing = msg.reactions.find((r) => r.emoji === emoji);
            if (!existing) {
              return {
                ...msg,
                reactions: [...msg.reactions, { emoji, count: 1, reacted: true }],
              };
            }
            const nextCount = existing.reacted ? existing.count - 1 : existing.count + 1;
            const updated = msg.reactions
              .map((r) =>
                r.emoji === emoji ? { ...r, count: nextCount, reacted: !r.reacted } : r
              )
              .filter((r) => r.count > 0);
            return { ...msg, reactions: updated };
          }),
        };
      })
    );
  };

  const handleTriggerSimulatedMessage = (channelId: DiscordChannel['id']) => {
    const prompts: Record<DiscordChannel['id'], string> = {
      general: 'Anyone else using the Sunny Flower Hill or Mountain Sunset theme right now?',
      'gn-math': 'Just cleared wave 4 in Geometry Breaker with a 3x angle combo!',
      'lumin-games': 'Neon Snake Grid speed scaling gets super crisp after 150 points.',
      'ai-prompts': 'Tip: Switch AI Agent to Coding Assistant for instant copyable TypeScript blocks.',
    };
    const reply = buildSimulatedReply(channelId, prompts[channelId]);
    const replyTime = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    setChannels((prev) =>
      prev.map((ch) =>
        ch.id === channelId
          ? {
              ...ch,
              messages: [
                ...ch.messages,
                {
                  id: `ping-${Date.now()}`,
                  author: reply.author,
                  role: reply.role,
                  avatarBg: reply.avatarBg,
                  avatarText: reply.avatarText,
                  content: prompts[channelId],
                  timestamp: replyTime,
                  reactions: [{ emoji: '🔥', count: 2 }],
                },
              ],
            }
          : ch
      )
    );
  };

  // Auth readiness check before rendering sign-in gate
  if (!authReady) {
    return (
      <div
        className="relative min-h-screen w-full flex items-center justify-center p-6"
        style={{ backgroundColor: theme.shellBg, color: theme.textPrimary }}
      >
        <div
          className="fixed inset-0 bg-cover bg-center"
          style={{ backgroundImage: `url(${theme.backdropImage})` }}
        />
        <div className="fixed inset-0" style={{ background: theme.scrimStyle }} />
        <div
          className="relative z-10 px-6 py-4 rounded-2xl border backdrop-blur-xl text-sm font-medium"
          style={{ backgroundColor: theme.cardBg, borderColor: theme.borderColor }}
        >
          Checking Google session...
        </div>
      </div>
    );
  }

  // Gate view before login
  if (!user) {
    return (
      <AuthGate
        theme={theme}
        activeThemeId={themeId}
        onChangeTheme={setThemeId}
        selectedAvatarId={selectedAvatarId}
        onSelectAvatarId={setSelectedAvatarId}
        onVerifiedReceipt={(summary, token) => {
          recaptchaTokenRef.current = token;
          setAuthVerification((prev) => ({
            googleVerified: summary.googleVerified ?? prev?.googleVerified ?? false,
            emailVerified: summary.emailVerified ?? prev?.emailVerified ?? false,
            signInProvider: summary.signInProvider ?? prev?.signInProvider ?? 'google.com',
            recaptchaVerified: summary.recaptchaVerified ?? prev?.recaptchaVerified ?? true,
            recaptchaProvider: summary.recaptchaProvider ?? prev?.recaptchaProvider ?? null,
            recaptchaVerifiedAt: summary.recaptchaVerifiedAt ?? prev?.recaptchaVerifiedAt ?? null,
          }));
        }}
      />
    );
  }

  const activeTab = tabs.find((t) => t.id === activeTabId) ?? tabs[0];
  const userAvatar = AVATAR_PRESETS.find((a) => a.id === user.avatarId) ?? AVATAR_PRESETS[0];

  const navItems: Array<{ id: TabView; label: string }> = [
    { id: 'search', label: 'Search' },
    { id: 'games', label: 'Games' },
    { id: 'music', label: 'Music' },
    { id: 'chat', label: 'Chat' },
    { id: 'ai', label: 'AI Agent' },
  ];

  return (
    <div
      className="relative h-screen w-screen flex flex-col overflow-hidden"
      style={{ backgroundColor: theme.shellBg, color: theme.textPrimary }}
    >
      {/* Active Theme Wallpaper & Contrast Scrim */}
      <div
        className="fixed inset-0 bg-cover bg-center transition-all duration-500 pointer-events-none"
        style={{ backgroundImage: `url(${theme.backdropImage})` }}
      />
      <div
        className="fixed inset-0 transition-all duration-500 pointer-events-none"
        style={{ background: theme.scrimStyle }}
      />

      {/* 1. Browser-Style Multi-Tab Bar */}
      <TabBar
        tabs={tabs}
        activeTabId={activeTab.id}
        theme={theme}
        onSelectTab={setActiveTabId}
        onNewTab={handleNewTab}
        onCloseTab={handleCloseTab}
      />

      {/* 2. Workspace Top Bar (3-Zone Contract: Brand — Single-line Nav — Primary Utility Controls) */}
      <header
        className="relative z-20 flex items-center justify-between gap-8 px-4 sm:px-6 py-2.5 border-b backdrop-blur-xl"
        style={{ backgroundColor: theme.chromeBg, borderColor: theme.borderColor }}
      >
        {/* Zone 1: Brand Wordmark */}
        <button
          type="button"
          onClick={() => handleNavigateTabView(activeTab.id, 'search')}
          className="font-display text-lg font-extrabold tracking-tight whitespace-nowrap shrink-0"
          style={{ color: theme.textPrimary }}
        >
          Freddy&apos;s
        </button>

        {/* Zone 2: Single-line View Links for the Active Tab */}
        <nav className="hidden md:flex items-center gap-6 text-xs font-semibold">
          {navItems.map((item) => {
            const active = activeTab.view === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNavigateTabView(activeTab.id, item.id)}
                className="py-1 transition-colors whitespace-nowrap shrink-0 border-b-2"
                style={{
                  color: active ? theme.accentHex : theme.textSecondary,
                  borderColor: active ? theme.accentHex : 'transparent',
                }}
              >
                {item.label}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Theme, Classroom Cloak, Floating AI Drawer, and User Menu */}
        <div className="flex items-center gap-2 shrink-0">
          {/* Theme Picker */}
          <div className="relative">
            <button
              type="button"
              onClick={() => {
                setShowThemeMenu((p) => !p);
                setShowCloakMenu(false);
                setShowUserMenu(false);
              }}
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs font-medium hover:opacity-90 whitespace-nowrap"
              style={{ borderColor: theme.borderColor, color: theme.textPrimary }}
            >
              <Palette className="w-3.5 h-3.5" style={{ color: theme.accentHex }} />
              <span className="hidden sm:inline">{theme.name}</span>
            </button>

            {showThemeMenu && (
              <>
                <div className="fixed inset-0 z-40" onClick={() => setShowThemeMenu(false)} />
                <div
                  className="absolute right-0 mt-2 w-56 rounded-xl border shadow-2xl p-1.5 z-50 backdrop-blur-xl"
                  style={{ backgroundColor: theme.elevatedBg, borderColor: theme.borderColor }}
                >
                  <div
                    className="px-2.5 py-1 text-[11px] font-semibold"
                    style={{ color: theme.textSecondary }}
                  >
                    Select Theme
                  </div>
                  {THEME_LIST.map((t) => {
                    const selected = t.id === themeId;
                    return (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => {
                          setThemeId(t.id);
                          setShowThemeMenu(false);
                        }}
                        className="w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg text-xs font-medium transition-colors"
                        style={{
                          backgroundColor: selected ? theme.accentSoft : 'transparent',
                          color: selected ? theme.textPrimary : theme.textSecondary,
                        }}
                      >
                        <span className="flex items-center gap-2.5">
                          <span
                            className="w-4 h-4 rounded-md border border-white/20 shrink-0"
                            style={{ background: t.swatchGradient }}
                          />
                          <span>{t.name}</span>
                        </span>
                        {selected && <Check className="w-3.5 h-3.5" style={{ color: theme.accentHex }} />}
                      </button>
                    );
                  })}
                </div>
              </>
            )}
          </div>

          {/* Classroom Cloak Controls */}
          <div className="relative">
            <button
              type="button"
              onClick={() => {
                setShowCloakMenu((p) => !p);
                setShowThemeMenu(false);
                setShowUserMenu(false);
              }}
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs font-medium hover:opacity-90 whitespace-nowrap"
              style={{
                backgroundColor: lockedCloak ? theme.accentSoft : 'transparent',
                borderColor: lockedCloak ? theme.accentHex : theme.borderColor,
                color: lockedCloak ? theme.accentHex : theme.textPrimary,
              }}
            >
              <Shield className="w-3.5 h-3.5" style={{ color: theme.accentHex }} />
              <span className="hidden lg:inline">
                {lockedCloak ? 'Classroom Locked' : 'Cloak'}
              </span>
            </button>

            {showCloakMenu && (
              <>
                <div className="fixed inset-0 z-40" onClick={() => setShowCloakMenu(false)} />
                <div
                  className="absolute right-0 mt-2 w-68 rounded-xl border shadow-2xl p-2 z-50 backdrop-blur-xl space-y-1.5"
                  style={{ backgroundColor: theme.elevatedBg, borderColor: theme.borderColor }}
                >
                  <div
                    className="px-2 py-1 text-[11px] font-semibold"
                    style={{ color: theme.textSecondary }}
                  >
                    Google Classroom Privacy Cloak
                  </div>

                  <button
                    type="button"
                    onClick={toggleAutoCloak}
                    className="w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg text-xs hover:bg-white/5"
                  >
                    <span className="flex items-center gap-2">
                      {autoCloakEnabled ? (
                        <Eye className="w-3.5 h-3.5" style={{ color: theme.accentHex }} />
                      ) : (
                        <EyeOff className="w-3.5 h-3.5" style={{ color: theme.textSecondary }} />
                      )}
                      <span>Auto-Cloak When Off-Site</span>
                    </span>
                    <span className="font-mono text-[11px]" style={{ color: theme.accentHex }}>
                      {autoCloakEnabled ? 'ON' : 'OFF'}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={toggleLockCloak}
                    className="w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg text-xs hover:bg-white/5"
                  >
                    <span>Lock &ldquo;Home - Classroom&rdquo; Title</span>
                    <span className="font-mono text-[11px]" style={{ color: theme.accentHex }}>
                      {lockedCloak ? 'LOCKED' : 'AUTO'}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      const launched = launchAboutBlank();
                      if (!launched) {
                        setAboutBlankNotice(true);
                      }
                      setShowCloakMenu(false);
                    }}
                    className="w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg text-xs font-semibold transition-opacity hover:opacity-90"
                    style={{
                      backgroundColor: theme.accentSoft,
                      color: theme.accentHex,
                    }}
                  >
                    <span>Launch in about:blank Window</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </button>
                </div>
              </>
            )}
          </div>

          {/* Settings Trigger */}
          <button
            type="button"
            onClick={() => {
              setShowSettingsModal(true);
              setShowThemeMenu(false);
              setShowCloakMenu(false);
              setShowUserMenu(false);
            }}
            className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs font-medium hover:opacity-90 whitespace-nowrap"
            style={{ borderColor: theme.borderColor, color: theme.textPrimary }}
            title="Open Settings"
          >
            <Settings className="w-3.5 h-3.5" style={{ color: theme.accentHex }} />
            <span className="hidden lg:inline">Settings</span>
          </button>

          {/* Floating AI Quick-Drawer Toggle */}
          <button
            type="button"
            onClick={() => setShowAiDrawer((p) => !p)}
            className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold transition-opacity hover:opacity-90 whitespace-nowrap"
            style={{
              backgroundColor: theme.accentHex,
              color: theme.accentContrastText,
            }}
          >
            <Bot className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">AI Drawer</span>
          </button>

          {/* User Profile Menu */}
          <div className="relative">
            <button
              type="button"
              onClick={() => {
                setShowUserMenu((p) => !p);
                setShowThemeMenu(false);
                setShowCloakMenu(false);
              }}
              aria-label="Account menu"
              className="w-8 h-8 rounded-lg flex items-center justify-center text-white text-xs font-bold shadow-sm overflow-hidden"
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
                (user.name[0] || 'F').toUpperCase()
              )}
            </button>

            {showUserMenu && (
              <>
                <div className="fixed inset-0 z-40" onClick={() => setShowUserMenu(false)} />
                <div
                  className="absolute right-0 mt-2 w-56 rounded-xl border shadow-2xl p-2 z-50 backdrop-blur-xl"
                  style={{ backgroundColor: theme.elevatedBg, borderColor: theme.borderColor }}
                >
                  <div className="px-2.5 py-2 border-b mb-1 flex items-center gap-2.5" style={{ borderColor: theme.borderColor }}>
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
                        (user.name[0] || 'F').toUpperCase()
                      )}
                    </div>
                    <div className="min-w-0">
                      <div className="text-xs font-bold truncate">{user.name}</div>
                      <div className="text-[11px] truncate" style={{ color: theme.textSecondary }}>
                        {user.email}
                      </div>
                      <div className="text-[10px] font-semibold text-emerald-500 mt-0.5">
                        {authVerification?.googleVerified ? 'Google ID Verified' : 'Google Account'}
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setShowUserMenu(false);
                      setShowSettingsModal(true);
                    }}
                    className="w-full flex items-center gap-2 px-2.5 py-2 rounded-lg text-xs font-medium hover:bg-white/5"
                  >
                    <Settings className="w-3.5 h-3.5" style={{ color: theme.accentHex }} />
                    <span>Settings</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleSignOut()}
                    className="w-full flex items-center gap-2 px-2.5 py-2 rounded-lg text-xs font-medium text-rose-400 hover:bg-rose-500/10"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    <span>Sign Out</span>
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      </header>

      {/* Mobile Compact View Bar */}
      <div
        className="md:hidden relative z-20 flex items-center justify-around border-b py-1.5 px-2 backdrop-blur-xl"
        style={{ backgroundColor: theme.chromeBg, borderColor: theme.borderColor }}
      >
        {navItems.map((item) => {
          const active = activeTab.view === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => handleNavigateTabView(activeTab.id, item.id)}
              className="px-2.5 py-1 rounded-lg text-xs font-semibold whitespace-nowrap"
              style={{
                backgroundColor: active ? theme.accentSoft : 'transparent',
                color: active ? theme.accentHex : theme.textSecondary,
              }}
            >
              {item.label}
            </button>
          );
        })}
      </div>

      {/* 3. Multi-Tab Viewport (All tabs stay mounted with independent state!) */}
      <main className="relative z-10 flex-1 flex flex-col min-h-0 overflow-hidden">
        {tabs.map((tab) => {
          const isActive = tab.id === activeTab.id;
          return (
            <div
              key={tab.id}
              className={isActive ? 'flex-1 flex flex-col min-h-0' : 'hidden'}
            >
              {tab.view === 'search' && (
                <SearchHome
                  theme={theme}
                  searchState={tab.searchState}
                  proxyUrl={tab.proxyUrl}
                  proxyHistory={tab.proxyHistory}
                  proxyHistoryIndex={tab.proxyHistoryIndex}
                  activeEngine={activeSearchEngine}
                  searchBehavior={searchBehavior}
                  onOpenSettings={() => setShowSettingsModal(true)}
                  onUpdateSearch={(patch) =>
                    updateTab(tab.id, (prev) => ({
                      ...prev,
                      searchState: { ...prev.searchState, ...patch },
                    }))
                  }
                  onSubmitWebSearch={(q) => void handleSubmitWebSearch(tab.id, q)}
                  onOpenInProxy={(url) => handleOpenInProxy(tab.id, url)}
                  onProxyBack={() => handleProxyBack(tab.id)}
                  onProxyForward={() => handleProxyForward(tab.id)}
                  onExitProxy={() => handleExitProxy(tab.id)}
                  onOpenProxyInNewTab={handleOpenProxyInNewTab}
                  onNavigateView={(view, opts) => handleNavigateTabView(tab.id, view, opts)}
                  onOpenNewTab={handleNewTab}
                  onPlayTrack={(track) => {
                    const foundIdx = INITIAL_TRACKS.findIndex((t) => t.id === track.id);
                    if (foundIdx >= 0) {
                      setSoundcloudUrl(null);
                      setActiveTrackIndex(foundIdx);
                      setElapsedSec(0);
                      setIsPlaying(true);
                    }
                  }}
                />
              )}

              {tab.view === 'games' && (
                <GamesHubView
                  theme={theme}
                  filter={tab.gamesFilter}
                  activeGameId={tab.activeGameId}
                  onChangeFilter={(filter) =>
                    updateTab(tab.id, (prev) => ({ ...prev, gamesFilter: filter }))
                  }
                  onSelectGame={(gameId) =>
                    updateTab(tab.id, (prev) => ({
                      ...prev,
                      activeGameId: gameId,
                      title: gameId ? 'Playing Game' : 'Games Hub',
                    }))
                  }
                />
              )}

              {tab.view === 'music' && (
                <MusicPlayerView
                  theme={theme}
                  tracks={INITIAL_TRACKS}
                  activeTrack={activeTrack}
                  isPlaying={isPlaying}
                  elapsedSec={elapsedSec}
                  volume={volume}
                  soundcloudUrl={soundcloudUrl}
                  onSelectTrack={(track) => {
                    const idx = INITIAL_TRACKS.findIndex((t) => t.id === track.id);
                    if (idx >= 0) {
                      setActiveTrackIndex(idx);
                      setElapsedSec(0);
                      setIsPlaying(true);
                    }
                  }}
                  onTogglePlay={() => setIsPlaying((p) => !p)}
                  onPrevTrack={() => {
                    setActiveTrackIndex(
                      (idx) => (idx - 1 + INITIAL_TRACKS.length) % INITIAL_TRACKS.length
                    );
                    setElapsedSec(0);
                    setIsPlaying(true);
                  }}
                  onNextTrack={() => {
                    setActiveTrackIndex((idx) => (idx + 1) % INITIAL_TRACKS.length);
                    setElapsedSec(0);
                    setIsPlaying(true);
                  }}
                  onSeek={(sec) => setElapsedSec(sec)}
                  onChangeVolume={setVolume}
                  onLoadSoundcloudUrl={(url) => {
                    setSoundcloudUrl(url);
                    if (url) {
                      setIsPlaying(false);
                    }
                  }}
                />
              )}

              {tab.view === 'chat' && (
                <DiscordChatView
                  theme={theme}
                  channels={channels}
                  activeChannelId={tab.activeChannelId}
                  user={user}
                  onSelectChannel={(channelId) =>
                    updateTab(tab.id, (prev) => ({
                      ...prev,
                      activeChannelId: channelId,
                      title: `#${channelId}`,
                    }))
                  }
                  onSendMessage={handleSendDiscordMessage}
                  onToggleReaction={handleToggleReaction}
                  onTriggerSimulatedMessage={handleTriggerSimulatedMessage}
                />
              )}

              {tab.view === 'ai' && (
                <AiAgentView
                  theme={theme}
                  personaId={tab.aiPersonaId}
                  messages={tab.aiMessages}
                  onChangePersona={(personaId) =>
                    updateTab(tab.id, (prev) => ({ ...prev, aiPersonaId: personaId }))
                  }
                  onUpdateMessages={(updater) =>
                    updateTab(tab.id, (prev) => ({
                      ...prev,
                      aiMessages: updater(prev.aiMessages),
                    }))
                  }
                />
              )}
            </div>
          );
        })}
      </main>

      {/* Keep SoundCloud background player alive when switching tabs if active */}
      {soundcloudUrl && activeTab.view !== 'music' && (
        <iframe
          title="Background SoundCloud Audio"
          className="hidden"
          allow="autoplay"
          src={`https://w.soundcloud.com/player/?url=${encodeURIComponent(
            soundcloudUrl
          )}&auto_play=true`}
        />
      )}

      {/* 4. Persistent Bottom Mini-Music Player Bar */}
      <MiniMusicBar
        theme={theme}
        activeTrack={activeTrack}
        isPlaying={isPlaying}
        elapsedSec={elapsedSec}
        volume={volume}
        soundcloudUrl={soundcloudUrl}
        onTogglePlay={() => setIsPlaying((p) => !p)}
        onPrevTrack={() => {
          setActiveTrackIndex(
            (idx) => (idx - 1 + INITIAL_TRACKS.length) % INITIAL_TRACKS.length
          );
          setElapsedSec(0);
          setIsPlaying(true);
        }}
        onNextTrack={() => {
          setActiveTrackIndex((idx) => (idx + 1) % INITIAL_TRACKS.length);
          setElapsedSec(0);
          setIsPlaying(true);
        }}
        onChangeVolume={setVolume}
        onOpenMusicTab={() => handleNavigateTabView(activeTab.id, 'music')}
      />

      {/* Floating AI Quick-Drawer */}
      {showAiDrawer && (
        <div
          className="fixed top-12 right-0 bottom-14 w-full sm:w-[440px] z-40 border-l shadow-2xl flex flex-col backdrop-blur-2xl"
          style={{ backgroundColor: theme.elevatedBg, borderColor: theme.borderColor }}
        >
          <div
            className="px-4 py-2.5 border-b flex items-center justify-between"
            style={{ borderColor: theme.borderColor }}
          >
            <span className="font-display font-bold text-xs">Quick AI Assistant</span>
            <button
              type="button"
              onClick={() => setShowAiDrawer(false)}
              className="p-1 rounded-lg hover:opacity-80"
              style={{ color: theme.textSecondary }}
              aria-label="Close AI drawer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <AiAgentView
            theme={theme}
            personaId={drawerPersonaId}
            messages={drawerMessages}
            compact
            onChangePersona={setDrawerPersonaId}
            onUpdateMessages={(updater) => setDrawerMessages((prev) => updater(prev))}
          />
        </div>
      )}

      {/* Settings Modal */}
      {showSettingsModal && (
        <SettingsModal
          theme={theme}
          activeThemeId={themeId}
          searchEngineId={searchEngineId}
          searchBehavior={searchBehavior}
          autoCloakEnabled={autoCloakEnabled}
          lockedCloak={lockedCloak}
          user={user}
          authVerification={authVerification}
          onChangeTheme={setThemeId}
          onChangeSearchEngine={setSearchEngineId}
          onChangeSearchBehavior={setSearchBehavior}
          onToggleAutoCloak={toggleAutoCloak}
          onToggleLockCloak={toggleLockCloak}
          onLaunchAboutBlank={() => {
            const launched = launchAboutBlank();
            if (!launched) {
              setAboutBlankNotice(true);
            }
            setShowSettingsModal(false);
          }}
          onSignOut={() => {
            setShowSettingsModal(false);
            void handleSignOut();
          }}
          onClose={() => setShowSettingsModal(false)}
        />
      )}

      {/* Graceful notice if popup blocker prevents about:blank */}
      {aboutBlankNotice && (
        <div className="fixed inset-0 z-50 bg-black/65 backdrop-blur-sm flex items-center justify-center p-4">
          <div
            className="w-full max-w-md rounded-2xl border p-6 shadow-2xl"
            style={{ backgroundColor: theme.elevatedBg, borderColor: theme.borderColor }}
          >
            <h3 className="font-display text-lg font-bold mb-2">
              Allow Popups for about:blank Mode
            </h3>
            <p className="text-xs leading-relaxed mb-4" style={{ color: theme.textSecondary }}>
              Your browser or embedded preview sandbox blocked opening a new{' '}
              <code className="font-mono">about:blank</code> window. Allow popups for this site
              or use the built-in <strong>Lock &ldquo;Home - Classroom&rdquo; Title</strong> option
              directly in this tab.
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setAboutBlankNotice(false)}
                className="px-4 py-2 rounded-xl text-xs font-semibold"
                style={{ backgroundColor: theme.accentHex, color: theme.accentContrastText }}
              >
                Got it
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
