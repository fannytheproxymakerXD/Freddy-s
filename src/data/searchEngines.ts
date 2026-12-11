import type { SearchEngineId } from '../types';

export interface SearchEngineConfig {
  id: SearchEngineId;
  name: string;
  domain: string;
  description: string;
  buildUrl: (query: string) => string;
}

export const SEARCH_ENGINES: Record<SearchEngineId, SearchEngineConfig> = {
  freddys: {
    id: 'freddys',
    name: "Freddy's Index",
    domain: 'Built-in Aggregator',
    description: 'Fast in-tab web summaries combining Wikipedia and DuckDuckGo references.',
    buildUrl: (q) => `https://duckduckgo.com/?q=${encodeURIComponent(q)}`,
  },
  google: {
    id: 'google',
    name: 'Google',
    domain: 'google.com',
    description: 'Classic Google web search paired with instant in-tab summaries.',
    buildUrl: (q) => `https://www.google.com/search?igu=1&q=${encodeURIComponent(q)}`,
  },
  duckduckgo: {
    id: 'duckduckgo',
    name: 'DuckDuckGo',
    domain: 'duckduckgo.com',
    description: 'Privacy-first search without tracking profiles.',
    buildUrl: (q) => `https://duckduckgo.com/?q=${encodeURIComponent(q)}`,
  },
  bing: {
    id: 'bing',
    name: 'Bing',
    domain: 'bing.com',
    description: 'Microsoft Bing web search and visual discovery.',
    buildUrl: (q) => `https://www.bing.com/search?q=${encodeURIComponent(q)}`,
  },
  brave: {
    id: 'brave',
    name: 'Brave Search',
    domain: 'search.brave.com',
    description: 'Independent search index focused on speed and privacy.',
    buildUrl: (q) => `https://search.brave.com/search?q=${encodeURIComponent(q)}`,
  },
  wikipedia: {
    id: 'wikipedia',
    name: 'Wikipedia',
    domain: 'en.wikipedia.org',
    description: 'Direct encyclopedia lookup for study and research.',
    buildUrl: (q) => `https://en.wikipedia.org/w/index.php?search=${encodeURIComponent(q)}`,
  },
};

export const SEARCH_ENGINE_LIST: SearchEngineConfig[] = Object.values(SEARCH_ENGINES);
