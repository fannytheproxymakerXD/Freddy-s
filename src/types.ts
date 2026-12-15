export type ThemeId =
  | 'cyberpunk'
  | 'flower-hill'
  | 'city'
  | 'mountain-sunset'
  | 'beach';

export type TabView = 'search' | 'games' | 'music' | 'chat' | 'ai';

export type SearchMode = 'web' | 'portal';

export type SearchEngineId =
  | 'freddys'
  | 'google'
  | 'duckduckgo'
  | 'bing'
  | 'brave'
  | 'wikipedia';

export type SearchBehavior = 'in-tab' | 'new-tab';

export type GameCategory = 'all' | 'gn-math' | 'lumin';

export interface UserProfile {
  uid?: string;
  name: string;
  email: string;
  avatarId: string;
  photoUrl?: string;
  signedInAt: number;
}

export interface AuthVerificationSummary {
  googleVerified: boolean;
  emailVerified: boolean;
  signInProvider: string;
  recaptchaVerified: boolean;
  recaptchaProvider: string | null;
  recaptchaVerifiedAt: number | null;
}

export interface SearchResultItem {
  id: string;
  title: string;
  url: string;
  displayUrl: string;
  snippet: string;
  source: string;
}

export interface SearchState {
  query: string;
  mode: SearchMode;
  submittedQuery: string;
  isLoading: boolean;
  error: string | null;
  instantAnswer: {
    title: string;
    summary: string;
    url?: string;
    source?: string;
  } | null;
  webResults: SearchResultItem[];
  liveFetched: boolean;
}

export interface AiChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: string;
  mode?: 'gemini' | 'demo';
}

export interface AiPersona {
  id: string;
  name: string;
  description: string;
  systemInstruction: string;
  starterPrompts: string[];
}

export interface GameEntry {
  id: string;
  title: string;
  platform: 'gn-math' | 'lumin';
  genre: string;
  description: string;
  controls: string;
  engineType:
    | 'canvas-prime'
    | 'canvas-breaker'
    | 'canvas-snake'
    | 'canvas-defender'
    | 'lumin-sdk'
    | 'iframe';
  embedUrl?: string;
  accentColor: string;
}

export interface MusicTrack {
  id: string;
  title: string;
  artist: string;
  genre: string;
  durationSec: number;
  bpm: number;
  scaleNotes: number[];
  waveformMood: 'synthwave' | 'lofi' | 'ambient' | 'chill';
  soundcloudUrl?: string;
}

export interface DiscordMessage {
  id: string;
  author: string;
  role?: 'Bot' | 'Admin' | 'Builder' | 'Member';
  avatarBg: string;
  avatarText: string;
  content: string;
  timestamp: string;
  reactions: Array<{ emoji: string; count: number; reacted?: boolean }>;
}

export interface DiscordChannel {
  id: 'general' | 'gn-math' | 'lumin-games' | 'ai-prompts';
  name: string;
  topic: string;
  messages: DiscordMessage[];
}

export interface WorkspaceTab {
  id: string;
  title: string;
  view: TabView;
  searchState: SearchState;
  proxyUrl: string | null;
  proxyHistory: string[];
  proxyHistoryIndex: number;
  gamesFilter: GameCategory;
  activeGameId: string | null;
  aiPersonaId: string;
  aiMessages: AiChatMessage[];
  activeChannelId: DiscordChannel['id'];
}
