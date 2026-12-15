import type { AiPersona, DiscordChannel, GameEntry, MusicTrack } from '../types';

export const AVATAR_PRESETS = [
  { id: 'cyber-cyan', label: 'Cyan Core', bg: 'linear-gradient(135deg, #06b6d4, #0284c7)' },
  { id: 'emerald-grid', label: 'Emerald Grid', bg: 'linear-gradient(135deg, #10b981, #047857)' },
  { id: 'sunset-ember', label: 'Sunset Ember', bg: 'linear-gradient(135deg, #f97316, #e11d48)' },
  { id: 'indigo-sky', label: 'Skyline', bg: 'linear-gradient(135deg, #6366f1, #2563eb)' },
  { id: 'gold-meadow', label: 'Sunburst', bg: 'linear-gradient(135deg, #eab308, #16a34a)' },
  { id: 'slate-mono', label: 'Obsidian', bg: 'linear-gradient(135deg, #334155, #0f172a)' },
];

export const AI_PERSONAS: AiPersona[] = [
  {
    id: 'homework',
    name: 'Homework Helper',
    description: 'Step-by-step explanations for math, science, essays, and study guides.',
    systemInstruction:
      'You are Freddy AI acting as a patient Homework Helper. Break concepts into clear numbered steps, check edge cases, and keep explanations easy to follow.',
    starterPrompts: [
      'Explain quadratic factoring with a clean step-by-step example',
      'Summarize the causes of the Industrial Revolution in 5 key points',
      'Help me solve 3x + 7 = 22 and verify the answer',
    ],
  },
  {
    id: 'coding',
    name: 'Coding Assistant',
    description: 'Clean TypeScript, Python, HTML5 Canvas, and debugging support with copyable snippets.',
    systemInstruction:
      'You are Freddy AI acting as a senior Coding Assistant. Provide idiomatic, well-commented code inside fenced markdown blocks and explain trade-offs concisely.',
    starterPrompts: [
      'Write a TypeScript debounce hook with cleanup',
      'Show an HTML5 Canvas 60fps game loop template',
      'Explain async/await error handling best practices in Node.js',
    ],
  },
  {
    id: 'game-guide',
    name: 'Game Guide',
    description: 'Strategies, high-score tactics, and reflexes tips for GN-Math and Lumin SDK titles.',
    systemInstruction:
      'You are Freddy AI acting as an energetic Game Guide for Freddy\'s Gaming Hub. Offer concrete tips for Prime Dash, Geometry Breaker, Neon Snake Grid, and Cyber Defense.',
    starterPrompts: [
      'How do I build high combos in Geometry Breaker?',
      'Best survival strategy for Cyber Defense waves 5+',
      'Give me fast mental math shortcuts for Prime Dash',
    ],
  },
  {
    id: 'creative',
    name: 'Creative Studio',
    description: 'Brainstorming names, worldbuilding, playlists, and concise writing polish.',
    systemInstruction:
      'You are Freddy AI acting as a sharp Creative Studio partner. Generate vivid, original ideas without clichés.',
    starterPrompts: [
      'Pitch 3 cyberpunk short story premises in 2 sentences each',
      'Write a chill study playlist description for a sunset theme',
      'Rewrite a formal paragraph to sound crisp and engaging',
    ],
  },
];

export const GAMES_CATALOG: GameEntry[] = [
  {
    id: 'gn-prime-dash',
    title: 'Prime Dash',
    platform: 'gn-math',
    genre: 'Arcade Math Runner',
    description:
      'Steer your glider across three lanes to collect numbers matching the active math rule while dodging decoy gates.',
    controls: 'Arrow Keys / A-D or Click Lanes',
    engineType: 'canvas-prime',
    accentColor: '#06b6d4',
  },
  {
    id: 'gn-geometry-breaker',
    title: 'Geometry Breaker',
    platform: 'gn-math',
    genre: 'Angle Physics Puzzle',
    description:
      'Calculate rebound angles on the fly to shatter multi-tier geometric prism blocks and chain combo multipliers.',
    controls: 'Mouse Move or Left / Right Arrows',
    engineType: 'canvas-breaker',
    accentColor: '#10b981',
  },
  {
    id: 'lumin-sdk-arcade',
    title: 'Lumin SDK Arcade',
    platform: 'lumin',
    genre: 'Official Lumin SDK Hub',
    description:
      'Launch the live Lumin SDK dark-mode arcade powered directly by lumin.min.js with full catalog browsing and proxy fallback.',
    controls: 'Mouse / Keyboard inside Lumin Hub',
    engineType: 'lumin-sdk',
    accentColor: '#38bdf8',
  },
  {
    id: 'lumin-neon-snake',
    title: 'Neon Snake Grid',
    platform: 'lumin',
    genre: 'Lumin SDK Arcade',
    description:
      'Classic high-speed grid survival rebuilt on the Lumin Canvas renderer with crisp directional queuing and score scaling.',
    controls: 'WASD or Arrow Keys',
    engineType: 'canvas-snake',
    accentColor: '#38bdf8',
  },
  {
    id: 'lumin-cyber-defense',
    title: 'Cyber Defense',
    platform: 'lumin',
    genre: 'Lumin SDK Shooter',
    description:
      'Defend the central core against escalating waves of orbital drones using precision mouse targeting and energy pulses.',
    controls: 'Mouse Aim + Click (or Auto-Fire Toggle)',
    engineType: 'canvas-defender',
    accentColor: '#fb923c',
  },
  {
    id: 'gn-2048-sandbox',
    title: '2048 Classic Web',
    platform: 'gn-math',
    genre: 'Number Strategy Embed',
    description:
      'External web frame edition of 2048. Uses a sandboxed iframe loader with graceful fallback if your network restricts frames.',
    controls: 'Arrow Keys / Swipe inside Frame',
    engineType: 'iframe',
    embedUrl: 'https://play2048.co/',
    accentColor: '#eab308',
  },
  {
    id: 'lumin-hexgl-preview',
    title: 'Custom Lumin Frame Loader',
    platform: 'lumin',
    genre: 'Custom Embed Sandbox',
    description:
      'Load any compatible HTML5 game URL inside the Freddy\'s theater viewport with fullscreen scaling and automatic error recovery.',
    controls: 'Paste any HTTPS game URL in Theater Bar',
    engineType: 'iframe',
    embedUrl: 'https://chromedino.com/',
    accentColor: '#a855f7',
  },
];

export const INITIAL_TRACKS: MusicTrack[] = [
  {
    id: 'track-midnight-grid',
    title: 'Midnight Grid (Synthwave)',
    artist: 'Freddy Audio Lab',
    genre: 'Synthwave',
    durationSec: 184,
    bpm: 108,
    scaleNotes: [220, 261.63, 293.66, 329.63, 392.0, 440],
    waveformMood: 'synthwave',
  },
  {
    id: 'track-flower-hill',
    title: 'Sunlit Clover Lo-Fi',
    artist: 'Meadow Tapes',
    genre: 'Lo-Fi Study',
    durationSec: 162,
    bpm: 84,
    scaleNotes: [261.63, 293.66, 329.63, 392.0, 440, 523.25],
    waveformMood: 'lofi',
  },
  {
    id: 'track-mountain-dusk',
    title: 'Alpenglow Horizon',
    artist: 'Summit Echo',
    genre: 'Ambient Chill',
    durationSec: 210,
    bpm: 76,
    scaleNotes: [196, 246.94, 293.66, 369.99, 440],
    waveformMood: 'ambient',
  },
  {
    id: 'track-coastal-drift',
    title: 'Golden Tide',
    artist: 'Shoreline FM',
    genre: 'Chillhop',
    durationSec: 175,
    bpm: 92,
    scaleNotes: [246.94, 293.66, 329.63, 392.0, 493.88],
    waveformMood: 'chill',
  },
  {
    id: 'track-lumin-focus',
    title: 'Lumin Runner OST',
    artist: 'Arcade Core',
    genre: 'Electronic',
    durationSec: 198,
    bpm: 118,
    scaleNotes: [220, 246.94, 261.63, 329.63, 392.0, 440],
    waveformMood: 'synthwave',
  },
];

export const INITIAL_DISCORD_CHANNELS: DiscordChannel[] = [
  {
    id: 'general',
    name: 'general',
    topic: 'Hangout, theme showcases, and quick links across Freddy\'s',
    messages: [
      {
        id: 'm-gen-1',
        author: 'FreddyBot',
        role: 'Bot',
        avatarBg: '#06b6d4',
        avatarText: 'FB',
        content:
          'Welcome to Freddy\'s Community Hub. Try switching themes in the top bar or keeping multiple tabs open while you chat.',
        timestamp: '10:42 AM',
        reactions: [{ emoji: '🔥', count: 4 }, { emoji: '👋', count: 3 }],
      },
      {
        id: 'm-gen-2',
        author: 'Nova',
        role: 'Admin',
        avatarBg: '#10b981',
        avatarText: 'NV',
        content:
          'Mountain Sunset + Sunlit Clover Lo-Fi in the bottom player is unmatched for late study sessions.',
        timestamp: '10:48 AM',
        reactions: [{ emoji: '🎵', count: 5 }],
      },
    ],
  },
  {
    id: 'gn-math',
    name: 'gn-math',
    topic: 'Share Prime Dash streaks, Geometry Breaker scores, and math puzzles',
    messages: [
      {
        id: 'm-math-1',
        author: 'Kai',
        role: 'Builder',
        avatarBg: '#f59e0b',
        avatarText: 'KA',
        content:
          'Just hit 420 pts in Prime Dash! Pro tip: watch the rule banner before switching lanes on wave 3.',
        timestamp: '10:51 AM',
        reactions: [{ emoji: '🏆', count: 3 }],
      },
      {
        id: 'm-math-2',
        author: 'FreddyBot',
        role: 'Bot',
        avatarBg: '#06b6d4',
        avatarText: 'FB',
        content: 'Nice run Kai. Geometry Breaker also saves your personal best automatically.',
        timestamp: '10:52 AM',
        reactions: [{ emoji: '👍', count: 2 }],
      },
    ],
  },
  {
    id: 'lumin-games',
    name: 'lumin-games',
    topic: 'Lumin SDK arcade runs, high scores, and custom embed URLs',
    messages: [
      {
        id: 'm-lum-1',
        author: 'Cipher',
        role: 'Member',
        avatarBg: '#6366f1',
        avatarText: 'CP',
        content:
          'Cyber Defense wave 6 gets intense—use mouse aim and keep the drones away from the center ring.',
        timestamp: '10:55 AM',
        reactions: [{ emoji: '🎮', count: 4 }],
      },
    ],
  },
  {
    id: 'ai-prompts',
    name: 'ai-prompts',
    topic: 'Share favorite Homework Helper, Coding Assistant, and Game Guide prompts',
    messages: [
      {
        id: 'm-ai-1',
        author: 'Nova',
        role: 'Admin',
        avatarBg: '#10b981',
        avatarText: 'NV',
        content:
          'Tip: You can highlight any web search query and click "Ask Freddy AI" to jump straight into an explanation.',
        timestamp: '10:59 AM',
        reactions: [{ emoji: '💡', count: 6 }],
      },
    ],
  },
];
