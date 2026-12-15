import 'dotenv/config';
import crypto from 'crypto';
import express, { type Request, type Response } from 'express';
import fs from 'fs';
import http from 'http';
import https from 'https';
import path from 'path';
import { fileURLToPath } from 'url';
import zlib from 'zlib';
import { GoogleGenAI } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const IS_PROD = process.env.NODE_ENV === 'production';

function getConfiguredGeminiKey(): string | null {
  const key = process.env.GEMINI_API_KEY?.trim();
  if (!key || key === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return key;
}

function createGeminiClient(apiKey: string): GoogleGenAI {
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

interface ChatMessageInput {
  role: 'user' | 'assistant';
  content: string;
}

interface SearchResultItem {
  id: string;
  title: string;
  url: string;
  displayUrl: string;
  snippet: string;
  source: string;
}

async function fetchLiveWebResults(query: string): Promise<{
  instantAnswer: { title: string; summary: string; url?: string; source?: string } | null;
  results: SearchResultItem[];
  liveFetched: boolean;
}> {
  const cleanQuery = query.trim();
  const encoded = encodeURIComponent(cleanQuery);
  const results: SearchResultItem[] = [];
  let instantAnswer: { title: string; summary: string; url?: string; source?: string } | null = null;
  let liveFetched = false;

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 3200);

  try {
    const [wikiRes, ddgRes] = await Promise.allSettled([
      fetch(
        `https://en.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encoded}&srlimit=6&format=json&origin=*`,
        { signal: controller.signal }
      ),
      fetch(`https://api.duckduckgo.com/?q=${encoded}&format=json&no_html=1&skip_disambig=1`, {
        signal: controller.signal,
      }),
    ]);

    if (ddgRes.status === 'fulfilled' && ddgRes.value.ok) {
      const ddgData = (await ddgRes.value.json()) as {
        Heading?: string;
        AbstractText?: string;
        AbstractURL?: string;
        AbstractSource?: string;
        RelatedTopics?: Array<{ Text?: string; FirstURL?: string }>;
      };

      if (ddgData.AbstractText) {
        instantAnswer = {
          title: ddgData.Heading || cleanQuery,
          summary: ddgData.AbstractText,
          url: ddgData.AbstractURL || undefined,
          source: ddgData.AbstractSource || 'Reference',
        };
        liveFetched = true;
      }

      if (Array.isArray(ddgData.RelatedTopics)) {
        for (const topic of ddgData.RelatedTopics.slice(0, 4)) {
          if (topic.Text && topic.FirstURL) {
            const parts = topic.Text.split(' - ');
            results.push({
              id: `ddg-${results.length}`,
              title: parts[0]?.slice(0, 80) || cleanQuery,
              url: topic.FirstURL,
              displayUrl: topic.FirstURL.replace(/^https?:\/\//, '').slice(0, 60),
              snippet: topic.Text,
              source: 'Web Reference',
            });
            liveFetched = true;
          }
        }
      }
    }

    if (wikiRes.status === 'fulfilled' && wikiRes.value.ok) {
      const wikiData = (await wikiRes.value.json()) as {
        query?: {
          search?: Array<{ pageid: number; title: string; snippet: string }>;
        };
      };
      const items = wikiData.query?.search ?? [];
      for (const item of items) {
        const plainSnippet = item.snippet.replace(/<[^>]+>/g, '');
        const pageUrl = `https://en.wikipedia.org/wiki/${encodeURIComponent(item.title.replace(/ /g, '_'))}`;
        results.push({
          id: `wiki-${item.pageid}`,
          title: `${item.title} — Encyclopedia`,
          url: pageUrl,
          displayUrl: `en.wikipedia.org/wiki/${item.title.replace(/ /g, '_')}`,
          snippet: plainSnippet,
          source: 'Wikipedia',
        });
        liveFetched = true;
      }
    }
  } catch {
    // Graceful fallback below if offline or sandbox blocks outbound requests
  } finally {
    clearTimeout(timeout);
  }

  if (results.length === 0) {
    results.push(
      {
        id: 'local-1',
        title: `${cleanQuery} — Overview & Study Notes`,
        url: `https://en.wikipedia.org/wiki/Special:Search?search=${encoded}`,
        displayUrl: `freddys.search/reference/${cleanQuery.toLowerCase().replace(/\s+/g, '-')}`,
        snippet: `Comprehensive summary, key definitions, and curated learning guides related to "${cleanQuery}". Use Freddy's AI Agent for step-by-step explanations or code examples.`,
        source: "Freddy's Index",
      },
      {
        id: 'local-2',
        title: `Interactive Guides & Practice for "${cleanQuery}"`,
        url: `https://developer.mozilla.org/en-US/search?q=${encoded}`,
        displayUrl: `docs.freddys.hub/guides?topic=${encoded}`,
        snippet: `Explore structured tutorials, math breakdowns, and interactive examples covering ${cleanQuery} across STEM, coding, and web tools.`,
        source: 'Study Archive',
      },
      {
        id: 'local-3',
        title: `Explore "${cleanQuery}" on the Open Web`,
        url: `https://duckduckgo.com/?q=${encoded}`,
        displayUrl: `duckduckgo.com/?q=${encoded}`,
        snippet: `Open external web search results for "${cleanQuery}" in a new browser window or refine your query inside this tab.`,
        source: 'External Search',
      }
    );
  }

  return { instantAnswer, results, liveFetched };
}

function isBlockedProxyHost(hostname: string): boolean {
  const host = hostname.toLowerCase().replace(/^\[|\]$/g, '');
  if (
    host === 'localhost' ||
    host === '0.0.0.0' ||
    host === '::1' ||
    host.endsWith('.localhost') ||
    host.endsWith('.local') ||
    host.endsWith('.internal')
  ) {
    return true;
  }

  // Block IPv4 loopback, private, and link-local ranges
  const ipv4Match = host.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (ipv4Match) {
    const [, aStr, bStr] = ipv4Match;
    const a = Number(aStr);
    const b = Number(bStr);
    if (
      a === 127 ||
      a === 10 ||
      a === 0 ||
      (a === 169 && b === 254) ||
      (a === 192 && b === 168) ||
      (a === 172 && b >= 16 && b <= 31)
    ) {
      return true;
    }
  }

  // Block IPv6 private/link-local prefixes
  if (host.startsWith('fc') || host.startsWith('fd') || host.startsWith('fe80:')) {
    return true;
  }

  return false;
}

function escapeHtmlText(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function isGoogleFamilyHost(hostname: string): boolean {
  const h = hostname.toLowerCase();
  return (
    h === 'google.com' ||
    h.endsWith('.google.com') ||
    h === 'youtube.com' ||
    h.endsWith('.youtube.com') ||
    h === 'youtu.be' ||
    h.endsWith('.gstatic.com') ||
    h.endsWith('.googleapis.com') ||
    h.endsWith('.googleusercontent.com') ||
    h.endsWith('.googlevideo.com') ||
    h.endsWith('.ytimg.com') ||
    h.endsWith('.ggpht.com') ||
    h.endsWith('.withgoogle.com') ||
    h.endsWith('.googlemail.com')
  );
}

// Per-session in-memory Cookie Jar for proxied browsing (supports Google SearchGuard, Translate, YouTube, Accounts)
interface StoredCookie {
  name: string;
  value: string;
  domain: string;
  path: string;
  expiresAt?: number;
}

const proxyCookieJars = new Map<string, Map<string, StoredCookie>>();
const MAX_COOKIE_SESSIONS = 250;

function getCookieJar(sid: string): Map<string, StoredCookie> {
  let jar = proxyCookieJars.get(sid);
  if (!jar) {
    if (proxyCookieJars.size >= MAX_COOKIE_SESSIONS) {
      const oldestKey = proxyCookieJars.keys().next().value;
      if (oldestKey) proxyCookieJars.delete(oldestKey);
    }
    jar = new Map<string, StoredCookie>();
    proxyCookieJars.set(sid, jar);
  }
  return jar;
}

function cookieDomainMatches(requestHost: string, cookieDomain: string): boolean {
  const reqHost = requestHost.toLowerCase();
  const cDom = cookieDomain.toLowerCase().replace(/^\./, '');
  return reqHost === cDom || reqHost.endsWith(`.${cDom}`);
}

function storeRawCookieString(sid: string, rawCookie: string, targetUrl: URL): void {
  const segments = rawCookie.split(';').map((s) => s.trim()).filter(Boolean);
  if (segments.length === 0) return;

  const eqIdx = segments[0].indexOf('=');
  if (eqIdx <= 0) return;
  const name = segments[0].slice(0, eqIdx).trim();
  const value = segments[0].slice(eqIdx + 1).trim();

  let domain = targetUrl.hostname.toLowerCase();
  let cookiePath = '/';
  let expiresAt: number | undefined;
  let shouldDelete = false;

  for (const attr of segments.slice(1)) {
    const attrEq = attr.indexOf('=');
    const key = (attrEq >= 0 ? attr.slice(0, attrEq) : attr).trim().toLowerCase();
    const val = attrEq >= 0 ? attr.slice(attrEq + 1).trim() : '';
    if (key === 'domain' && val) {
      const candidate = val.toLowerCase().replace(/^\./, '');
      if (cookieDomainMatches(targetUrl.hostname, candidate)) {
        domain = candidate;
      }
    } else if (key === 'path' && val.startsWith('/')) {
      cookiePath = val;
    } else if (key === 'max-age') {
      const secs = Number(val);
      if (!Number.isNaN(secs)) {
        if (secs <= 0) shouldDelete = true;
        else expiresAt = Date.now() + secs * 1000;
      }
    } else if (key === 'expires' && val) {
      const ts = Date.parse(val);
      if (!Number.isNaN(ts)) {
        if (ts <= Date.now()) shouldDelete = true;
        else expiresAt = ts;
      }
    }
  }

  const jar = getCookieJar(sid);
  const key = `${domain}|${cookiePath}|${name}`;
  if (shouldDelete) {
    jar.delete(key);
  } else {
    jar.set(key, { name, value, domain, path: cookiePath, expiresAt });
  }
}

function buildCookieHeaderForUrl(sid: string, targetUrl: URL): string {
  const jar = getCookieJar(sid);
  const now = Date.now();
  const pairs: string[] = [];
  const seenNames = new Set<string>();

  for (const [k, c] of jar.entries()) {
    if (c.expiresAt && c.expiresAt <= now) {
      jar.delete(k);
      continue;
    }
    if (cookieDomainMatches(targetUrl.hostname, c.domain) && targetUrl.pathname.startsWith(c.path)) {
      if (!seenNames.has(c.name)) {
        pairs.push(`${c.name}=${c.value}`);
        seenNames.add(c.name);
      }
    }
  }

  if (isGoogleFamilyHost(targetUrl.hostname)) {
    if (!seenNames.has('CONSENT')) {
      pairs.push('CONSENT=YES+cb.20210328-17-p0.en+FX+999');
    }
    if (!seenNames.has('SOCS')) {
      pairs.push('SOCS=CAISHAgBEhJnd3NfMjAyMzA4MTAtMF9SQzIaAmVuIAEaBgiAo_CmBg');
    }
  }

  return pairs.join('; ');
}

function parseBrowserCookies(cookieHeader?: string): Record<string, string> {
  const result: Record<string, string> = {};
  if (!cookieHeader) return result;
  for (const part of cookieHeader.split(';')) {
    const idx = part.indexOf('=');
    if (idx > 0) {
      result[part.slice(0, idx).trim()] = decodeURIComponent(part.slice(idx + 1).trim());
    }
  }
  return result;
}

function resolveProxySessionId(req: Request, res?: Response, explicitSid?: string): string {
  const fromQuery = typeof req.query.sid === 'string' ? req.query.sid.trim() : '';
  const fromHeader =
    typeof req.headers['x-freddy-px-sid'] === 'string' ? req.headers['x-freddy-px-sid'].trim() : '';
  const cookies = parseBrowserCookies(req.headers.cookie);
  const fromCookie = cookies.freddy_px_sid || '';
  const candidate = explicitSid || fromQuery || fromHeader || fromCookie;
  const sid = /^[a-zA-Z0-9_-]{8,64}$/.test(candidate)
    ? candidate
    : `px_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;

  if (res && fromCookie !== sid) {
    const isHttps = req.secure || req.headers['x-forwarded-proto'] === 'https';
    const cookieFlags = isHttps
      ? 'Path=/; HttpOnly; SameSite=None; Secure'
      : 'Path=/; HttpOnly; SameSite=Lax';
    res.setHeader('Set-Cookie', `freddy_px_sid=${encodeURIComponent(sid)}; ${cookieFlags}`);
  }
  return sid;
}

function buildProxyPath(targetUrl: string, sid?: string): string {
  return sid
    ? `/api/proxy?url=${encodeURIComponent(targetUrl)}&sid=${encodeURIComponent(sid)}`
    : `/api/proxy?url=${encodeURIComponent(targetUrl)}`;
}

function decodeHtmlEntities(raw: string): string {
  return raw
    .replace(/&amp;/gi, '&')
    .replace(/&#38;|&#x26;/gi, '&')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&#x27;/gi, "'")
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>');
}

function resolveProxyTarget(rawRef: string, baseUrl: string): string | null {
  const trimmed = decodeHtmlEntities(rawRef).trim();
  if (
    !trimmed ||
    trimmed.startsWith('#') ||
    trimmed.startsWith('data:') ||
    trimmed.startsWith('blob:') ||
    trimmed.startsWith('javascript:') ||
    trimmed.startsWith('mailto:') ||
    trimmed.startsWith('tel:') ||
    trimmed.startsWith('/api/proxy?')
  ) {
    return null;
  }
  try {
    const resolved = new URL(trimmed, baseUrl);
    if (resolved.protocol !== 'http:' && resolved.protocol !== 'https:') {
      return null;
    }
    return resolved.href;
  } catch {
    return null;
  }
}

function rewriteCssUrls(css: string, baseUrl: string, sid?: string): string {
  let rewritten = css.replace(/url\(\s*(['"]?)([^)'"\s]+)\1\s*\)/gi, (full, quote, rawUrl) => {
    const resolved = resolveProxyTarget(rawUrl, baseUrl);
    if (!resolved) return full;
    return `url(${quote}${buildProxyPath(resolved, sid)}${quote})`;
  });

  rewritten = rewritten.replace(/@import\s+(['"])([^'"]+)\1/gi, (full, quote, rawUrl) => {
    const resolved = resolveProxyTarget(rawUrl, baseUrl);
    if (!resolved) return full;
    return `@import ${quote}${buildProxyPath(resolved, sid)}${quote}`;
  });

  return rewritten;
}

function rewriteAttributesInTag(tag: string, baseUrl: string, sid?: string): string {
  let result = tag
    .replace(/\s+integrity\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, '')
    .replace(/\s+nonce\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, '');

  result = result.replace(/\bsrcset\s*=\s*(["'])([^"']*)\1/gi, (_full, quote, value: string) => {
    const rewritten = value
      .split(',')
      .map((entry) => {
        const parts = entry.trim().split(/\s+/);
        if (!parts[0]) return entry;
        const resolved = resolveProxyTarget(parts[0], baseUrl);
        if (!resolved) return entry;
        parts[0] = buildProxyPath(resolved, sid);
        return parts.join(' ');
      })
      .join(', ');
    return `srcset=${quote}${rewritten}${quote}`;
  });

  result = result.replace(/\bstyle\s*=\s*(["'])([^"']*)\1/gi, (_full, quote, cssVal: string) => {
    return `style=${quote}${rewriteCssUrls(cssVal, baseUrl, sid)}${quote}`;
  });

  result = result.replace(
    /\b(src|poster|href|action|data-src|data-href|background|xlink:href)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+))/gi,
    (full, attr: string, dq?: string, sq?: string, uq?: string) => {
      const rawVal = dq ?? sq ?? uq ?? '';
      const resolved = resolveProxyTarget(rawVal, baseUrl);
      if (!resolved) return full;
      const proxied = buildProxyPath(resolved, sid);
      const lowerAttr = attr.toLowerCase();
      if (lowerAttr === 'href' || lowerAttr === 'action' || lowerAttr === 'data-href') {
        return `${attr}="${proxied}" data-freddy-url="${escapeHtmlText(resolved)}"`;
      }
      return `${attr}="${proxied}"`;
    }
  );

  return result;
}

function rewriteHtmlForProxy(html: string, finalUrl: string, sid: string): string {
  // Resolve effective base URL from <base href=...> if declared
  let effectiveBaseUrl = finalUrl;
  const baseTagMatch = html.match(/<base\b[^>]*\bhref\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+))/i);
  if (baseTagMatch) {
    const rawBase = baseTagMatch[1] ?? baseTagMatch[2] ?? baseTagMatch[3] ?? '';
    const resolvedBase = resolveProxyTarget(rawBase, finalUrl);
    if (resolvedBase) {
      effectiveBaseUrl = resolvedBase;
    }
  }

  // Isolate <script> and <style> contents before HTML tag attribute rewriting
  const scriptTokens: string[] = [];
  const styleTokens: string[] = [];

  let stripped = html.replace(/<script([^>]*)>([\s\S]*?)<\/script>/gi, (_full, attrs: string, body: string) => {
    const nextAttrs = rewriteAttributesInTag(attrs, effectiveBaseUrl, sid);
    const token = `__FREDDY_SCRIPT_${scriptTokens.length}__`;
    scriptTokens.push(`<script${nextAttrs}>${body}</script>`);
    return token;
  });

  stripped = stripped.replace(/<style([^>]*)>([\s\S]*?)<\/style>/gi, (_full, attrs: string, body: string) => {
    const nextAttrs = rewriteAttributesInTag(attrs, effectiveBaseUrl, sid);
    const rewrittenCss = rewriteCssUrls(body, effectiveBaseUrl, sid);
    const token = `__FREDDY_STYLE_${styleTokens.length}__`;
    styleTokens.push(`<style${nextAttrs}>${rewrittenCss}</style>`);
    return token;
  });

  // Remove restrictive meta tags and <base>
  stripped = stripped
    .replace(/<meta[^>]*http-equiv\s*=\s*(?:"content-security-policy"|'content-security-policy'|content-security-policy)[^>]*>/gi, '')
    .replace(/<meta[^>]*http-equiv\s*=\s*(?:"x-frame-options"|'x-frame-options'|x-frame-options)[^>]*>/gi, '')
    .replace(/<base\b[^>]*>/gi, '');

  // Rewrite <meta http-equiv="refresh" content="0;url=...">
  stripped = stripped.replace(
    /<meta\b([^>]*http-equiv\s*=\s*(?:"refresh"|'refresh'|refresh)[^>]*)>/gi,
    (full, attrs: string) => {
      const nextAttrs = attrs.replace(
        /\bcontent\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+))/i,
        (cFull, dq?: string, sq?: string, uq?: string) => {
          const val = dq ?? sq ?? uq ?? '';
          const urlMatch = val.match(/^(\d+\s*;\s*url\s*=\s*)(.+)$/i);
          if (!urlMatch) return cFull;
          const resolved = resolveProxyTarget(urlMatch[2], effectiveBaseUrl);
          if (!resolved) return cFull;
          return `content="${urlMatch[1]}${buildProxyPath(resolved, sid)}"`;
        }
      );
      return `<meta${nextAttrs}>`;
    }
  );

  // Rewrite attributes across all HTML tags (supports quoted + unquoted Google attributes and quoted >)
  stripped = stripped.replace(
    /<([a-zA-Z][a-zA-Z0-9:-]*)((?:\s+(?:[^>"']|"[^"]*"|'[^']*')*)?)(\/?)>/g,
    (_full, tagName: string, attrs = '', selfClose: string) => {
      if (!attrs) return `<${tagName}${selfClose}>`;
      return `<${tagName}${rewriteAttributesInTag(attrs, effectiveBaseUrl, sid)}${selfClose}>`;
    }
  );

  // Restore <style> and <script> blocks
  stripped = stripped.replace(/__FREDDY_STYLE_(\d+)__/g, (_m, idx) => styleTokens[Number(idx)] ?? '');
  stripped = stripped.replace(/__FREDDY_SCRIPT_(\d+)__/g, (_m, idx) => scriptTokens[Number(idx)] ?? '');

  // Inject comprehensive runtime bridge at start of <head>
  const navBridgeScript = `<script>
(function() {
  var BASE_URL = ${JSON.stringify(finalUrl)};
  var EFFECTIVE_BASE = ${JSON.stringify(effectiveBaseUrl)};
  var PX_SID = ${JSON.stringify(sid)};

  try {
    if (window.parent && window.parent !== window) {
      window.parent.postMessage({ type: 'FREDDY_PROXY_URL_SYNC', url: BASE_URL }, '*');
    }
  } catch (e) {}

  function toUpstreamUrl(raw) {
    if (!raw || typeof raw !== 'string') return null;
    var trimmed = raw.trim();
    if (!trimmed) return null;
    if (trimmed.indexOf('/api/proxy?url=') === 0 || trimmed.indexOf(window.location.origin + '/api/proxy?url=') === 0) {
      try {
        var qs = trimmed.split('?')[1] || '';
        return new URLSearchParams(qs).get('url');
      } catch (e) { return null; }
    }
    if (
      trimmed.indexOf('#') === 0 ||
      trimmed.indexOf('data:') === 0 ||
      trimmed.indexOf('blob:') === 0 ||
      trimmed.indexOf('javascript:') === 0 ||
      trimmed.indexOf('mailto:') === 0 ||
      trimmed.indexOf('tel:') === 0
    ) {
      return null;
    }
    try {
      var base = EFFECTIVE_BASE || BASE_URL;
      if (trimmed.indexOf(window.location.origin + '/') === 0) {
        trimmed = trimmed.slice(window.location.origin.length);
      }
      var u = new URL(trimmed, base);
      if (u.protocol === 'http:' || u.protocol === 'https:') {
        return u.href;
      }
    } catch (e) {}
    return null;
  }

  function toProxyUrl(raw) {
    if (!raw || typeof raw !== 'string') return raw;
    var trimmed = raw.trim();
    if (!trimmed) return raw;
    if (trimmed.indexOf('/api/proxy?') !== -1) return raw;
    if (
      trimmed.indexOf('#') === 0 ||
      trimmed.indexOf('data:') === 0 ||
      trimmed.indexOf('blob:') === 0 ||
      trimmed.indexOf('javascript:') === 0
    ) {
      return raw;
    }
    var resolved = toUpstreamUrl(trimmed);
    if (!resolved) return raw;
    return '/api/proxy?url=' + encodeURIComponent(resolved) + '&sid=' + encodeURIComponent(PX_SID);
  }

  // Intercept document.cookie writes (e.g. Google SearchGuard / Accounts) and sync to server jar
  try {
    var localCookies = {};
    var cookieDesc = Object.getOwnPropertyDescriptor(Document.prototype, 'cookie') ||
      Object.getOwnPropertyDescriptor(HTMLDocument.prototype, 'cookie');
    Object.defineProperty(document, 'cookie', {
      configurable: true,
      get: function() {
        var nativeStr = '';
        try { nativeStr = cookieDesc && cookieDesc.get ? cookieDesc.get.call(document) : ''; } catch (e) {}
        var keys = Object.keys(localCookies);
        if (!keys.length) return nativeStr;
        var extras = keys.map(function(k) { return k + '=' + localCookies[k]; }).join('; ');
        return nativeStr ? (nativeStr + '; ' + extras) : extras;
      },
      set: function(val) {
        try {
          if (typeof val === 'string') {
            var first = val.split(';')[0] || '';
            var eq = first.indexOf('=');
            if (eq > 0) {
              var k = first.slice(0, eq).trim();
              var v = first.slice(eq + 1).trim();
              localCookies[k] = v;
            }
            var xhr = new XMLHttpRequest();
            xhr.open('POST', '/api/proxy/cookie?sid=' + encodeURIComponent(PX_SID) + '&url=' + encodeURIComponent(BASE_URL), false);
            xhr.setRequestHeader('Content-Type', 'application/json');
            xhr.send(JSON.stringify({ cookie: val }));
          }
        } catch (e) {}
        try {
          if (cookieDesc && cookieDesc.set) {
            var stripped = String(val).replace(/;\\s*domain=[^;]*/gi, '').replace(/;\\s*secure/gi, '');
            cookieDesc.set.call(document, stripped);
          }
        } catch (e) {}
      }
    });
  } catch (e) {}

  // Patch fetch
  if (window.fetch) {
    var origFetch = window.fetch.bind(window);
    window.fetch = function(input, init) {
      try {
        if (typeof input === 'string') {
          var nextInit = init ? Object.assign({}, init) : {};
          nextInit.headers = new Headers(init && init.headers ? init.headers : {});
          nextInit.headers.set('X-Freddy-Px-Sid', PX_SID);
          return origFetch(toProxyUrl(input), nextInit);
        }
        if (input && input.url) {
          var nextUrl = toProxyUrl(input.url);
          var reqClone = nextUrl !== input.url && input.mode !== 'navigate' ? new Request(nextUrl, input) : input;
          try { reqClone.headers.set('X-Freddy-Px-Sid', PX_SID); } catch (e) {}
          return origFetch(reqClone, init);
        }
        return origFetch(input, init);
      } catch (e) {
        return origFetch(input, init);
      }
    };
  }

  // Patch XMLHttpRequest
  if (window.XMLHttpRequest) {
    var origOpen = XMLHttpRequest.prototype.open;
    var origSend = XMLHttpRequest.prototype.send;
    XMLHttpRequest.prototype.open = function(method, url) {
      var args = Array.prototype.slice.call(arguments);
      try {
        if (typeof url === 'string' && url.indexOf('/api/proxy/cookie') !== 0) {
          args[1] = toProxyUrl(url);
        }
      } catch (e) {}
      return origOpen.apply(this, args);
    };
    XMLHttpRequest.prototype.send = function() {
      try { this.setRequestHeader('X-Freddy-Px-Sid', PX_SID); } catch (e) {}
      return origSend.apply(this, arguments);
    };
  }

  // Patch navigator.sendBeacon
  if (navigator.sendBeacon) {
    var origBeacon = navigator.sendBeacon.bind(navigator);
    navigator.sendBeacon = function(url, data) {
      try { return origBeacon(toProxyUrl(url), data); } catch (e) { return false; }
    };
  }

  // Stub ServiceWorker registration inside proxy
  try {
    if (navigator.serviceWorker && navigator.serviceWorker.register) {
      navigator.serviceWorker.register = function() {
        return Promise.reject(new Error('ServiceWorker disabled in proxy'));
      };
    }
  } catch (e) {}

  // Patch History pushState / replaceState (critical for Google Search, Maps, YouTube)
  try {
    var origPushState = history.pushState.bind(history);
    var origReplaceState = history.replaceState.bind(history);
    function wrapHistory(fn) {
      return function(state, title, url) {
        if (url && typeof url === 'string') {
          var upstream = toUpstreamUrl(url);
          if (upstream) {
            BASE_URL = upstream;
            EFFECTIVE_BASE = upstream;
            url = '/api/proxy?url=' + encodeURIComponent(upstream) + '&sid=' + encodeURIComponent(PX_SID);
            try {
              if (window.parent && window.parent !== window) {
                window.parent.postMessage({ type: 'FREDDY_PROXY_URL_SYNC', url: upstream }, '*');
              }
            } catch (e) {}
          }
        }
        return fn(state, title, url);
      };
    }
    history.pushState = wrapHistory(origPushState);
    history.replaceState = wrapHistory(origReplaceState);
  } catch (e) {}

  // Patch dynamic DOM URL setters (script.src, img.src, link.href, iframe.src, form.action, setAttribute)
  function patchUrlProp(Proto, prop) {
    try {
      var desc = Object.getOwnPropertyDescriptor(Proto, prop);
      if (!desc || !desc.set || !desc.get) return;
      Object.defineProperty(Proto, prop, {
        configurable: true,
        enumerable: desc.enumerable,
        get: function() { return desc.get.call(this); },
        set: function(val) {
          try {
            if (typeof val === 'string') {
              val = toProxyUrl(val);
            }
          } catch (e) {}
          return desc.set.call(this, val);
        }
      });
    } catch (e) {}
  }

  patchUrlProp(HTMLScriptElement.prototype, 'src');
  patchUrlProp(HTMLImageElement.prototype, 'src');
  patchUrlProp(HTMLLinkElement.prototype, 'href');
  patchUrlProp(HTMLIFrameElement.prototype, 'src');
  patchUrlProp(HTMLSourceElement.prototype, 'src');
  patchUrlProp(HTMLMediaElement.prototype, 'src');
  patchUrlProp(HTMLFormElement.prototype, 'action');

  try {
    var origSetAttr = Element.prototype.setAttribute;
    Element.prototype.setAttribute = function(name, value) {
      try {
        var low = String(name).toLowerCase();
        if (
          typeof value === 'string' &&
          (low === 'src' || low === 'poster' || low === 'action' || (low === 'href' && this.tagName !== 'A'))
        ) {
          value = toProxyUrl(value);
        }
      } catch (e) {}
      return origSetAttr.call(this, name, value);
    };
  } catch (e) {}

  // Patch window.open
  var origWindowOpen = window.open;
  window.open = function(url, target) {
    var resolved = toUpstreamUrl(url);
    if (resolved && window.parent && window.parent !== window) {
      window.parent.postMessage(
        { type: target === '_blank' ? 'FREDDY_PROXY_NEW_TAB' : 'FREDDY_PROXY_NAV', url: resolved },
        '*'
      );
      return null;
    }
    return origWindowOpen ? origWindowOpen.apply(window, arguments) : null;
  };

  function extractUrl(el) {
    if (!el) return null;
    var direct = el.getAttribute('data-freddy-url');
    if (direct) return direct;
    var href = el.getAttribute('href') || el.getAttribute('action');
    return toUpstreamUrl(href);
  }

  document.addEventListener('click', function(e) {
    var anchor = e.target && e.target.closest ? e.target.closest('a[href]') : null;
    if (!anchor) return;
    var rawHref = anchor.getAttribute('href') || '';
    if (!rawHref || rawHref.startsWith('#') || rawHref.startsWith('javascript:')) return;
    var targetUrl = extractUrl(anchor);
    if (targetUrl && window.parent && window.parent !== window) {
      e.preventDefault();
      var openNew = anchor.getAttribute('target') === '_blank';
      window.parent.postMessage(
        { type: openNew ? 'FREDDY_PROXY_NEW_TAB' : 'FREDDY_PROXY_NAV', url: targetUrl },
        '*'
      );
    }
  }, true);

  document.addEventListener('submit', function(e) {
    var form = e.target;
    if (!form) return;
    var method = (form.getAttribute('method') || 'get').toLowerCase();
    var targetUrl = extractUrl(form) || BASE_URL;
    if (method === 'get') {
      try {
        var u = new URL(targetUrl);
        var data = new FormData(form);
        data.forEach(function(_val, key) {
          u.searchParams.delete(key);
        });
        data.forEach(function(val, key) {
          if (typeof val === 'string') u.searchParams.append(key, val);
        });
        if (window.parent && window.parent !== window) {
          e.preventDefault();
          window.parent.postMessage({ type: 'FREDDY_PROXY_NAV', url: u.toString() }, '*');
        }
      } catch (err) {}
    } else {
      try {
        form.setAttribute('action', '/api/proxy?url=' + encodeURIComponent(targetUrl) + '&sid=' + encodeURIComponent(PX_SID));
      } catch (err) {}
    }
  }, true);
})();
</script>`;

  if (/<head[^>]*>/i.test(stripped)) {
    stripped = stripped.replace(/<head[^>]*>/i, (match) => `${match}${navBridgeScript}`);
  } else if (/<\/body>/i.test(stripped)) {
    stripped = stripped.replace(/<\/body>/i, `${navBridgeScript}</body>`);
  } else {
    stripped = `${navBridgeScript}${stripped}`;
  }

  return stripped;
}

function renderGoogleSearchFallbackHtml(targetUrl: string, sid: string): string {
  const safeTarget = escapeHtmlText(targetUrl);
  return `<!doctype html>
<html>
  <head>
    <meta charset="utf-8" />
    <title>Google Search — Freddy's Proxy</title>
    <style>
      body { margin: 0; font-family: system-ui, -apple-system, sans-serif; background: #0f172a; color: #f8fafc; min-height: 100vh; display: flex; align-items: center; justify-content: center; padding: 24px; box-sizing: border-box; }
      .box { max-width: 540px; width: 100%; background: rgba(30, 41, 59, 0.88); border: 1px solid rgba(66, 133, 244, 0.35); border-radius: 18px; padding: 28px; text-align: center; box-shadow: 0 20px 50px rgba(0,0,0,0.4); }
      h1 { font-size: 26px; margin: 0 0 8px; letter-spacing: -0.02em; }
      .g1 { color: #4285F4; } .g2 { color: #EA4335; } .g3 { color: #FBBC05; } .g4 { color: #34A853; }
      p { font-size: 13px; color: #94a3b8; line-height: 1.55; margin: 0 0 18px; }
      form { display: flex; gap: 8px; margin-bottom: 14px; }
      input { flex: 1; padding: 11px 14px; border-radius: 12px; border: 1px solid rgba(148, 163, 184, 0.3); background: #090d16; color: #f8fafc; font-size: 14px; outline: none; }
      button, a.ext { padding: 11px 16px; border-radius: 12px; font-size: 13px; font-weight: 600; cursor: pointer; text-decoration: none; border: none; }
      button { background: #4285F4; color: #fff; }
      .links { display: flex; justify-content: center; gap: 12px; flex-wrap: wrap; margin-top: 10px; }
      a.ext { background: rgba(255,255,255,0.08); color: #e2e8f0; border: 1px solid rgba(148, 163, 184, 0.2); padding: 8px 12px; font-size: 12px; }
    </style>
  </head>
  <body>
    <div class="box">
      <h1><span class="g1">G</span><span class="g2">o</span><span class="g3">o</span><span class="g1">g</span><span class="g4">l</span><span class="g2">e</span> Search</h1>
      <p>Google paused the homepage request from this cloud IP, but direct Google searches load right through Freddy&apos;s proxy.</p>
      <form onsubmit="event.preventDefault(); var q = document.getElementById('gq').value.trim(); if (!q) return; var u = 'https://www.google.com/search?q=' + encodeURIComponent(q) + '&hl=en'; if (window.parent && window.parent !== window) { window.parent.postMessage({ type: 'FREDDY_PROXY_NAV', url: u }, '*'); } else { location.href = '/api/proxy?url=' + encodeURIComponent(u) + '&sid=${escapeHtmlText(sid)}'; }">
        <input id="gq" type="text" placeholder="Search Google..." autofocus />
        <button type="submit">Search</button>
      </form>
      <div class="links">
        <a class="ext" href="/api/proxy?url=${encodeURIComponent('https://www.google.com/search?q=Freddy%27s&hl=en')}&sid=${encodeURIComponent(sid)}">Try Live Search</a>
        <a class="ext" href="${safeTarget}" target="_blank" rel="noreferrer">Open Direct Link</a>
      </div>
    </div>
  </body>
</html>`;
}

function renderProxyErrorHtml(targetUrl: string, reason: string): string {
  const safeUrl = escapeHtmlText(targetUrl);
  const safeReason = escapeHtmlText(reason);
  return `<!doctype html>
<html>
  <head>
    <meta charset="utf-8" />
    <title>Proxy Connection Notice</title>
    <style>
      body { margin: 0; font-family: system-ui, -apple-system, sans-serif; background: #090d16; color: #f1f5f9; display: flex; align-items: center; justify-content: center; min-height: 100vh; padding: 24px; box-sizing: border-box; }
      .card { max-width: 520px; width: 100%; background: rgba(15, 23, 42, 0.9); border: 1px solid rgba(56, 189, 248, 0.25); border-radius: 16px; padding: 24px; }
      h1 { font-size: 18px; margin: 0 0 8px; }
      p { font-size: 13px; line-height: 1.6; color: #94a3b8; margin: 0 0 14px; word-break: break-word; }
      code { font-family: monospace; color: #38bdf8; }
      .actions { display: flex; gap: 10px; flex-wrap: wrap; }
      a, button { font-size: 12px; font-weight: 600; padding: 9px 14px; border-radius: 10px; text-decoration: none; cursor: pointer; border: 1px solid rgba(56, 189, 248, 0.3); }
      .primary { background: #06b6d4; color: #04131a; border-color: transparent; }
      .ghost { background: transparent; color: #f1f5f9; }
    </style>
  </head>
  <body>
    <div class="card">
      <h1>Unable to load site through proxy</h1>
      <p>Target: <code>${safeUrl}</code></p>
      <p>${safeReason}</p>
      <div class="actions">
        <button class="primary" onclick="location.reload()">Retry</button>
        <a class="ghost" href="${safeUrl}" target="_blank" rel="noreferrer">Open Direct Link</a>
      </div>
    </div>
  </body>
</html>`;
}

function getUpstreamOriginReferer(req: Request, targetUrl: URL): string {
  const rawRef = typeof req.headers.referer === 'string' ? req.headers.referer : '';
  if (rawRef.includes('/api/proxy?')) {
    try {
      const refParsed = new URL(rawRef);
      const inner = refParsed.searchParams.get('url');
      if (inner) return inner;
    } catch {
      // ignore
    }
  }
  return `${targetUrl.origin}/`;
}

interface ProxyUpstreamResponse {
  status: number;
  headers: {
    get: (name: string) => string | null;
    getSetCookie: () => string[];
  };
  text: () => Promise<string>;
  arrayBuffer: () => Promise<ArrayBuffer>;
}

function proxyHttpFetch(
  targetUrl: string,
  options: {
    method: string;
    headers: Record<string, string>;
    body?: Buffer;
    signal: AbortSignal;
  }
): Promise<ProxyUpstreamResponse> {
  return new Promise((resolve, reject) => {
    const parsed = new URL(targetUrl);
    const mod = parsed.protocol === 'https:' ? https : http;

    const reqHeaders: Record<string, string> = {
      ...options.headers,
      'Accept-Encoding': 'gzip, deflate, br',
    };
    if (options.body && options.body.length > 0) {
      reqHeaders['Content-Length'] = String(options.body.length);
    }

    const upstreamReq = mod.request(
      parsed,
      {
        method: options.method,
        headers: reqHeaders,
        maxHeaderSize: 131072,
      },
      (upstreamRes) => {
        const status = upstreamRes.statusCode ?? 502;
        const rawSetCookie = upstreamRes.headers['set-cookie'];
        const setCookies = Array.isArray(rawSetCookie)
          ? rawSetCookie
          : rawSetCookie
            ? [rawSetCookie]
            : [];

        const makeHeaders = () => ({
          get(name: string): string | null {
            const val = upstreamRes.headers[name.toLowerCase()];
            if (Array.isArray(val)) return val.join(', ');
            return typeof val === 'string' ? val : null;
          },
          getSetCookie(): string[] {
            return setCookies;
          },
        });

        const cleanupSignal = () => {
          options.signal.removeEventListener('abort', onAbort);
        };

        const isRedirect =
          (status === 301 || status === 302 || status === 303 || status === 307 || status === 308) &&
          Boolean(upstreamRes.headers.location);

        if (isRedirect || status === 204 || status === 304 || options.method === 'HEAD') {
          upstreamRes.resume();
          cleanupSignal();
          resolve({
            status,
            headers: makeHeaders(),
            async text() {
              return '';
            },
            async arrayBuffer() {
              return new ArrayBuffer(0);
            },
          });
          return;
        }

        const chunks: Buffer[] = [];
        let stream: NodeJS.ReadableStream = upstreamRes;
        const encoding = (upstreamRes.headers['content-encoding'] || '').toLowerCase();
        if (encoding.includes('br')) {
          stream = upstreamRes.pipe(zlib.createBrotliDecompress());
        } else if (encoding.includes('gzip')) {
          stream = upstreamRes.pipe(zlib.createGunzip());
        } else if (encoding.includes('deflate')) {
          stream = upstreamRes.pipe(zlib.createInflate());
        }

        stream.on('data', (chunk: Buffer | string) => {
          chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
        });

        stream.on('end', () => {
          cleanupSignal();
          const fullBuf = Buffer.concat(chunks);
          resolve({
            status,
            headers: makeHeaders(),
            async text(): Promise<string> {
              return fullBuf.toString('utf8');
            },
            async arrayBuffer(): Promise<ArrayBuffer> {
              return fullBuf.buffer.slice(fullBuf.byteOffset, fullBuf.byteOffset + fullBuf.byteLength);
            },
          });
        });

        stream.on('error', (err) => {
          cleanupSignal();
          reject(err);
        });
      }
    );

    const onAbort = () => {
      const abortErr = new Error('The operation was aborted.');
      abortErr.name = 'AbortError';
      upstreamReq.destroy(abortErr);
    };

    if (options.signal.aborted) {
      onAbort();
      return;
    }
    options.signal.addEventListener('abort', onAbort, { once: true });

    upstreamReq.on('error', (err) => {
      options.signal.removeEventListener('abort', onAbort);
      reject(err);
    });

    if (options.body && options.body.length > 0) {
      upstreamReq.write(options.body);
    }
    upstreamReq.end();
  });
}

async function handleProxyRequest(
  req: Request,
  res: Response,
  rawUrl: string,
  explicitSid?: string
): Promise<void> {
  if (!rawUrl) {
    res.status(400).send(renderProxyErrorHtml('', 'A valid http:// or https:// URL is required.'));
    return;
  }

  let currentUrl: URL;
  try {
    currentUrl = new URL(/^https?:\/\//i.test(rawUrl) ? rawUrl : `https://${rawUrl}`);
  } catch {
    res.status(400).send(renderProxyErrorHtml(rawUrl, 'Invalid URL format.'));
    return;
  }

  if (currentUrl.protocol !== 'http:' && currentUrl.protocol !== 'https:') {
    res.status(400).send(renderProxyErrorHtml(rawUrl, 'Only HTTP and HTTPS targets are supported.'));
    return;
  }

  if (isBlockedProxyHost(currentUrl.hostname)) {
    res
      .status(403)
      .send(renderProxyErrorHtml(currentUrl.href, 'Private or local network addresses are blocked.'));
    return;
  }

  const sid = resolveProxySessionId(req, res, explicitSid);
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 14000);

  try {
    let method = req.method.toUpperCase();
    let bodyBuf =
      method !== 'GET' && method !== 'HEAD' && Buffer.isBuffer(req.body) && req.body.length > 0
        ? req.body
        : undefined;

    let upstream: ProxyUpstreamResponse | null = null;
    const maxRedirects = 8;

    for (let hop = 0; hop <= maxRedirects; hop++) {
      const upstreamHeaders: Record<string, string> = {
        'User-Agent':
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
        Accept:
          typeof req.headers.accept === 'string'
            ? req.headers.accept
            : 'text/html,application/xhtml+xml,application/xml;q=0.9,image/webp,*/*;q=0.8',
        'Accept-Language':
          typeof req.headers['accept-language'] === 'string'
            ? req.headers['accept-language']
            : 'en-US,en;q=0.9',
        Referer: getUpstreamOriginReferer(req, currentUrl),
      };

      if (req.headers.origin) {
        upstreamHeaders.Origin = currentUrl.origin;
      }

      const passthroughHeaders = [
        'range',
        'if-range',
        'if-modified-since',
        'if-none-match',
        'x-goog-authuser',
        'x-goog-api-key',
        'x-goog-visitor-id',
        'x-goog-encode-response-if-executable',
        'x-client-data',
        'x-same-domain',
        'x-youtube-client-name',
        'x-youtube-client-version',
        'x-youtube-page-cl',
        'x-youtube-page-label',
        'x-youtube-identity-token',
        'x-requested-with',
      ];
      for (const hName of passthroughHeaders) {
        const val = req.headers[hName];
        if (typeof val === 'string' && val) {
          upstreamHeaders[hName] = val;
        }
      }

      const cookieStr = buildCookieHeaderForUrl(sid, currentUrl);
      if (cookieStr) {
        upstreamHeaders.Cookie = cookieStr;
      }

      if (bodyBuf && typeof req.headers['content-type'] === 'string') {
        upstreamHeaders['Content-Type'] = req.headers['content-type'];
      }

      upstream = await proxyHttpFetch(currentUrl.href, {
        method,
        signal: controller.signal,
        headers: upstreamHeaders,
        body: bodyBuf,
      });

      const setCookies = upstream.headers.getSetCookie();
      for (const sc of setCookies) {
        storeRawCookieString(sid, sc, currentUrl);
      }

      const isRedirect =
        upstream.status === 301 ||
        upstream.status === 302 ||
        upstream.status === 303 ||
        upstream.status === 307 ||
        upstream.status === 308;
      const locationHeader = upstream.headers.get('location');

      if (!isRedirect || !locationHeader || hop === maxRedirects) {
        break;
      }

      const nextUrl = new URL(locationHeader, currentUrl.href);
      if (nextUrl.protocol !== 'http:' && nextUrl.protocol !== 'https:') {
        break;
      }
      if (isBlockedProxyHost(nextUrl.hostname)) {
        res
          .status(403)
          .send(renderProxyErrorHtml(nextUrl.href, 'Redirect target resolved to a blocked host.'));
        return;
      }

      if (upstream.status === 303 || ((upstream.status === 301 || upstream.status === 302) && method === 'POST')) {
        method = 'GET';
        bodyBuf = undefined;
      }
      currentUrl = nextUrl;
    }

    if (!upstream) {
      res.status(502).send(renderProxyErrorHtml(currentUrl.href, 'No response received from target site.'));
      return;
    }

    const finalUrl = currentUrl.href;
    const contentType = upstream.headers.get('content-type') || 'application/octet-stream';

    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Headers', '*');
    res.setHeader('Access-Control-Expose-Headers', '*');

    // Handle Google /sorry/index rate-limit screen gracefully
    if (
      (upstream.status === 429 || currentUrl.pathname.startsWith('/sorry/')) &&
      isGoogleFamilyHost(currentUrl.hostname) &&
      contentType.includes('text/html')
    ) {
      res.status(200);
      res.setHeader('Content-Type', 'text/html; charset=utf-8');
      res.send(renderGoogleSearchFallbackHtml(finalUrl, sid));
      return;
    }

    if (contentType.includes('text/html') || contentType.includes('application/xhtml+xml')) {
      const html = await upstream.text();
      const rewritten = rewriteHtmlForProxy(html, finalUrl, sid);
      res.status(upstream.status);
      res.setHeader('Content-Type', 'text/html; charset=utf-8');
      res.setHeader('X-Freddy-Final-Url', finalUrl);
      res.send(rewritten);
      return;
    }

    if (contentType.includes('text/css')) {
      const css = await upstream.text();
      const rewrittenCss = rewriteCssUrls(css, finalUrl, sid);
      res.status(upstream.status);
      res.setHeader('Content-Type', 'text/css; charset=utf-8');
      res.send(rewrittenCss);
      return;
    }

    const forwardHeaders = ['content-range', 'accept-ranges', 'content-length'];
    for (const fh of forwardHeaders) {
      const val = upstream.headers.get(fh);
      if (val) res.setHeader(fh, val);
    }

    const buffer = Buffer.from(await upstream.arrayBuffer());
    res.status(upstream.status);
    res.setHeader('Content-Type', contentType);
    if (!req.headers.range && upstream.status === 200) {
      res.setHeader('Cache-Control', 'public, max-age=300');
    }
    res.send(buffer);
  } catch (error) {
    const reason =
      error instanceof Error
        ? error.name === 'AbortError'
          ? 'The target website took too long to respond (14s timeout).'
          : error.message
        : 'Network error while reaching the destination website.';
    res.status(502).setHeader('Content-Type', 'text/html; charset=utf-8');
    res.send(renderProxyErrorHtml(currentUrl.href, reason));
  } finally {
    clearTimeout(timeout);
  }
}

const EPHEMERAL_HMAC_SECRET = crypto.randomBytes(32);

function getServerSigningKey(): Buffer | string {
  const envSecret = process.env.SESSION_SECRET?.trim();
  return envSecret || EPHEMERAL_HMAC_SECRET;
}

function loadFirebaseAppletConfig(): { projectId: string; recaptchaSiteKey: string } {
  try {
    const raw = fs.readFileSync(path.resolve(__dirname, 'firebase-applet-config.json'), 'utf8');
    const parsed = JSON.parse(raw) as { projectId?: string; recaptchaSiteKey?: string };
    return {
      projectId: typeof parsed.projectId === 'string' ? parsed.projectId.trim() : '',
      recaptchaSiteKey: typeof parsed.recaptchaSiteKey === 'string' ? parsed.recaptchaSiteKey.trim() : '',
    };
  } catch {
    return { projectId: '', recaptchaSiteKey: '' };
  }
}

function getRecaptchaConfig(): {
  mode: 'google' | 'challenge';
  siteKey: string | null;
  secretKey: string | null;
} {
  const appletCfg = loadFirebaseAppletConfig();
  const siteKey = process.env.RECAPTCHA_SITE_KEY?.trim() || appletCfg.recaptchaSiteKey || null;
  const secretKey = process.env.RECAPTCHA_SECRET_KEY?.trim() || null;
  if (siteKey && secretKey) {
    return { mode: 'google', siteKey, secretKey };
  }
  return { mode: 'challenge', siteKey: null, secretKey: null };
}

type ChallengeIconType = 'diamond' | 'sun' | 'zap' | 'cpu';

interface StoredCaptchaChallenge {
  expectedIds: number[];
  expiresAt: number;
}

const activeCaptchaChallenges = new Map<string, StoredCaptchaChallenge>();
const MAX_CAPTCHA_CHALLENGES = 1500;

function signHmacPayload(payloadObj: Record<string, unknown>): string {
  const payloadB64 = Buffer.from(JSON.stringify(payloadObj), 'utf8').toString('base64url');
  const sig = crypto
    .createHmac('sha256', getServerSigningKey())
    .update(payloadB64)
    .digest('base64url');
  return `${payloadB64}.${sig}`;
}

function verifyHmacPayload<T extends Record<string, unknown>>(token: string): T | null {
  if (typeof token !== 'string' || !token.includes('.') || token.length > 2048) return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [payloadB64, sig] = parts;
  const expectedSig = crypto
    .createHmac('sha256', getServerSigningKey())
    .update(payloadB64)
    .digest('base64url');
  const sigBuf = Buffer.from(sig, 'utf8');
  const expBuf = Buffer.from(expectedSig, 'utf8');
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }
  try {
    const decoded = JSON.parse(Buffer.from(payloadB64, 'base64url').toString('utf8')) as T;
    if (typeof decoded.expiresAt === 'number' && decoded.expiresAt < Date.now()) {
      return null;
    }
    return decoded;
  } catch {
    return null;
  }
}

let cachedFirebaseCerts: { certs: Record<string, string>; expiresAt: number } | null = null;

async function getFirebasePublicCerts(): Promise<Record<string, string>> {
  if (cachedFirebaseCerts && cachedFirebaseCerts.expiresAt > Date.now()) {
    return cachedFirebaseCerts.certs;
  }
  const resp = await fetch(
    'https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com'
  );
  if (!resp.ok) {
    throw new Error(`Unable to fetch Google public auth certificates (${resp.status}).`);
  }
  const cacheControl = resp.headers.get('cache-control') || '';
  const maxAgeMatch = cacheControl.match(/max-age=(\d+)/i);
  const maxAgeMs = maxAgeMatch ? Number(maxAgeMatch[1]) * 1000 : 3600_000;
  const certs = (await resp.json()) as Record<string, string>;
  cachedFirebaseCerts = { certs, expiresAt: Date.now() + Math.max(60_000, maxAgeMs) };
  return certs;
}

interface VerifiedFirebaseJwt {
  uid: string;
  email: string;
  emailVerified: boolean;
  name?: string;
  picture?: string;
  signInProvider: string;
}

async function verifyFirebaseIdToken(
  idToken: string,
  expectedProjectId: string
): Promise<VerifiedFirebaseJwt> {
  const parts = idToken.split('.');
  if (parts.length !== 3) {
    throw new Error('Malformed Firebase ID token.');
  }
  const [headerB64, payloadB64, signatureB64] = parts;
  const header = JSON.parse(Buffer.from(headerB64, 'base64url').toString('utf8')) as {
    alg?: string;
    kid?: string;
  };
  const payload = JSON.parse(Buffer.from(payloadB64, 'base64url').toString('utf8')) as {
    aud?: string;
    iss?: string;
    sub?: string;
    exp?: number;
    iat?: number;
    auth_time?: number;
    email?: string;
    email_verified?: boolean;
    name?: string;
    picture?: string;
    firebase?: { sign_in_provider?: string };
  };

  if (header.alg !== 'RS256' || !header.kid) {
    throw new Error('Unsupported Firebase token signing algorithm.');
  }

  const certs = await getFirebasePublicCerts();
  const certPem = certs[header.kid];
  if (!certPem) {
    throw new Error('Unknown Firebase signing key ID.');
  }

  const verifier = crypto.createVerify('RSA-SHA256');
  verifier.update(`${headerB64}.${payloadB64}`);
  verifier.end();
  const signatureValid = verifier.verify(certPem, Buffer.from(signatureB64, 'base64url'));
  if (!signatureValid) {
    throw new Error('Firebase ID token signature check failed.');
  }

  const nowSec = Math.floor(Date.now() / 1000);
  if (payload.aud !== expectedProjectId) {
    throw new Error('Firebase ID token audience mismatch.');
  }
  if (payload.iss !== `https://securetoken.google.com/${expectedProjectId}`) {
    throw new Error('Firebase ID token issuer mismatch.');
  }
  if (typeof payload.exp !== 'number' || payload.exp <= nowSec) {
    throw new Error('Firebase ID token has expired.');
  }
  if (typeof payload.iat !== 'number' || payload.iat > nowSec + 300) {
    throw new Error('Firebase ID token issued-at timestamp is invalid.');
  }
  if (!payload.sub || typeof payload.sub !== 'string' || payload.sub.length > 128) {
    throw new Error('Firebase ID token subject missing.');
  }

  return {
    uid: payload.sub,
    email: typeof payload.email === 'string' ? payload.email : '',
    emailVerified: Boolean(payload.email_verified),
    name: typeof payload.name === 'string' ? payload.name : undefined,
    picture: typeof payload.picture === 'string' ? payload.picture : undefined,
    signInProvider: payload.firebase?.sign_in_provider || 'google.com',
  };
}

async function startServer(): Promise<void> {
  const app = express();
  app.use('/api/proxy', express.raw({ type: '*/*', limit: '5mb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    const recaptcha = getRecaptchaConfig();
    res.json({
      ok: true,
      geminiConfigured: Boolean(getConfiguredGeminiKey()),
      recaptchaMode: recaptcha.mode,
    });
  });

  app.get('/api/auth/config', (_req: Request, res: Response) => {
    const appletCfg = loadFirebaseAppletConfig();
    const recaptcha = getRecaptchaConfig();
    res.json({
      recaptchaMode: recaptcha.mode,
      recaptchaSiteKey: recaptcha.siteKey,
      firebaseProjectId: appletCfg.projectId,
    });
  });

  app.get('/api/recaptcha/challenge', (_req: Request, res: Response) => {
    const now = Date.now();
    for (const [key, entry] of activeCaptchaChallenges.entries()) {
      if (entry.expiresAt <= now) {
        activeCaptchaChallenges.delete(key);
      }
    }
    while (activeCaptchaChallenges.size >= MAX_CAPTCHA_CHALLENGES) {
      const oldestKey = activeCaptchaChallenges.keys().next().value;
      if (!oldestKey) break;
      activeCaptchaChallenges.delete(oldestKey);
    }

    const targets: Array<{ type: Exclude<ChallengeIconType, 'cpu'>; label: string }> = [
      { type: 'diamond', label: 'Select all tiles showing a Diamond' },
      { type: 'sun', label: 'Select all tiles showing a Sun' },
      { type: 'zap', label: 'Select all tiles showing a Lightning Bolt' },
    ];
    const picked = targets[crypto.randomInt(0, targets.length)];
    const decoys: ChallengeIconType[] = ['diamond', 'sun', 'zap', 'cpu'].filter(
      (t): t is ChallengeIconType => t !== picked.type
    );

    const targetCount = 3;
    const rawPool: ChallengeIconType[] = [];
    for (let i = 0; i < targetCount; i++) rawPool.push(picked.type);
    for (let i = targetCount; i < 9; i++) {
      rawPool.push(decoys[crypto.randomInt(0, decoys.length)]);
    }
    // Fisher-Yates shuffle with crypto.randomInt
    for (let i = rawPool.length - 1; i > 0; i--) {
      const j = crypto.randomInt(0, i + 1);
      const tmp = rawPool[i];
      rawPool[i] = rawPool[j];
      rawPool[j] = tmp;
    }

    const tiles = rawPool.map((type, idx) => ({ id: idx, type }));
    const expectedIds = tiles.filter((t) => t.type === picked.type).map((t) => t.id);
    const challengeId = crypto.randomUUID();
    const expiresAt = now + 180_000;

    activeCaptchaChallenges.set(challengeId, { expectedIds, expiresAt });
    const challengeSig = signHmacPayload({ challengeId, expiresAt });

    res.json({
      challengeId,
      promptLabel: picked.label,
      tiles,
      challengeSig,
      expiresAt,
    });
  });

  app.post('/api/recaptcha/verify', express.json({ limit: '32kb' }), async (req: Request, res: Response) => {
    const body = req.body as {
      mode?: unknown;
      token?: unknown;
      challengeId?: unknown;
      challengeSig?: unknown;
      selectedIds?: unknown;
    };

    const now = Date.now();

    if (body?.mode === 'google-recaptcha') {
      const recaptcha = getRecaptchaConfig();
      if (recaptcha.mode !== 'google' || !recaptcha.secretKey) {
        res.status(400).json({
          verified: false,
          error: 'Google reCAPTCHA keys are not configured on the server.',
        });
        return;
      }

      const token = typeof body.token === 'string' ? body.token.trim() : '';
      if (!token || token.length > 4096) {
        res.status(400).json({ verified: false, error: 'A valid reCAPTCHA response token is required.' });
        return;
      }

      try {
        const params = new URLSearchParams({
          secret: recaptcha.secretKey,
          response: token,
        });
        const forwardedFor = req.headers['x-forwarded-for'];
        const remoteIp =
          typeof forwardedFor === 'string'
            ? forwardedFor.split(',')[0]?.trim()
            : req.socket.remoteAddress;
        if (remoteIp) {
          params.set('remoteip', remoteIp);
        }

        const verifyRes = await fetch('https://www.google.com/recaptcha/api/siteverify', {
          method: 'POST',
          headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
          body: params.toString(),
        });
        if (!verifyRes.ok) {
          res.status(502).json({
            verified: false,
            error: `Google reCAPTCHA verification service returned ${verifyRes.status}.`,
          });
          return;
        }
        const verifyData = (await verifyRes.json()) as {
          success?: boolean;
          hostname?: string;
          challenge_ts?: string;
          'error-codes'?: string[];
        };

        if (!verifyData.success) {
          res.status(400).json({
            verified: false,
            error: 'Google reCAPTCHA verification failed. Please retry the checkbox.',
            errorCodes: verifyData['error-codes'] || [],
          });
          return;
        }

        const expiresAt = now + 900_000;
        const verificationToken = signHmacPayload({
          provider: 'google-recaptcha-v2',
          verifiedAt: now,
          expiresAt,
          hostname: verifyData.hostname || '',
        });

        res.json({
          verified: true,
          provider: 'google-recaptcha-v2',
          verifiedAt: now,
          expiresAt,
          hostname: verifyData.hostname || null,
          challengeTs: verifyData.challenge_ts || null,
          verificationToken,
        });
        return;
      } catch (err) {
        res.status(502).json({
          verified: false,
          error: err instanceof Error ? err.message : 'Failed to reach Google reCAPTCHA server.',
        });
        return;
      }
    }

    // Server-signed human verification challenge fallback
    const challengeId = typeof body?.challengeId === 'string' ? body.challengeId.trim() : '';
    const challengeSig = typeof body?.challengeSig === 'string' ? body.challengeSig.trim() : '';
    const selectedRaw = Array.isArray(body?.selectedIds) ? body.selectedIds : null;

    if (!challengeId || !challengeSig || !selectedRaw) {
      res.status(400).json({ verified: false, error: 'Missing challenge verification payload.' });
      return;
    }

    const sigData = verifyHmacPayload<{ challengeId?: string; expiresAt?: number }>(challengeSig);
    if (!sigData || sigData.challengeId !== challengeId) {
      res.status(400).json({
        verified: false,
        expired: true,
        error: 'Challenge expired or invalid. Requesting a fresh check...',
      });
      return;
    }

    const stored = activeCaptchaChallenges.get(challengeId);
    if (!stored || stored.expiresAt <= now) {
      activeCaptchaChallenges.delete(challengeId);
      res.status(400).json({
        verified: false,
        expired: true,
        error: 'Challenge expired. Please refresh and try again.',
      });
      return;
    }

    const uniqueSelected = Array.from(
      new Set(
        selectedRaw.filter((n): n is number => typeof n === 'number' && Number.isInteger(n) && n >= 0 && n <= 8)
      )
    ).sort((a, b) => a - b);

    const expectedSorted = [...stored.expectedIds].sort((a, b) => a - b);
    const matches =
      expectedSorted.length === uniqueSelected.length &&
      expectedSorted.every((val, idx) => val === uniqueSelected[idx]);

    if (!matches) {
      res.status(400).json({
        verified: false,
        error: 'Selection did not match the requested pattern. Please try again.',
      });
      return;
    }

    // Consume challenge so it cannot be replayed
    activeCaptchaChallenges.delete(challengeId);

    const expiresAt = now + 900_000;
    const verificationToken = signHmacPayload({
      provider: 'freddy-server-challenge',
      verifiedAt: now,
      expiresAt,
    });

    res.json({
      verified: true,
      provider: 'freddy-server-challenge',
      verifiedAt: now,
      expiresAt,
      verificationToken,
    });
  });

  app.post('/api/auth/verify-session', express.json({ limit: '32kb' }), async (req: Request, res: Response) => {
    const authHeader = typeof req.headers.authorization === 'string' ? req.headers.authorization : '';
    const bearerToken = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
    const body = req.body as { idToken?: unknown; verificationToken?: unknown } | undefined;
    const idToken = bearerToken || (typeof body?.idToken === 'string' ? body.idToken.trim() : '');

    if (!idToken) {
      res.status(401).json({ ok: false, error: 'Missing Google Sign-In ID token.' });
      return;
    }

    const appletCfg = loadFirebaseAppletConfig();
    if (!appletCfg.projectId) {
      res.status(500).json({ ok: false, error: 'Firebase project ID is not configured.' });
      return;
    }

    try {
      const verifiedUser = await verifyFirebaseIdToken(idToken, appletCfg.projectId);
      const verificationToken =
        typeof body?.verificationToken === 'string' ? body.verificationToken.trim() : '';
      const receiptPayload = verificationToken
        ? verifyHmacPayload<{ provider?: string; verifiedAt?: number }>(verificationToken)
        : null;

      res.json({
        ok: true,
        ...verifiedUser,
        recaptchaVerified: Boolean(receiptPayload),
        recaptchaProvider: receiptPayload?.provider || null,
        recaptchaVerifiedAt: receiptPayload?.verifiedAt || null,
      });
    } catch (err) {
      res.status(401).json({
        ok: false,
        error: err instanceof Error ? err.message : 'Unable to verify Google Sign-In token.',
      });
    }
  });

  app.get('/api/lumin-embed', (req: Request, res: Response) => {
    const useProxy = req.query.proxy === '1';
    const sdkUrl = 'https://cdn.jsdelivr.net/gh/luminsdk/script@latest/lumin.min.js';
    const scriptSrc = useProxy ? `/api/proxy?url=${encodeURIComponent(sdkUrl)}` : sdkUrl;
    const proxyBridge = useProxy
      ? `<script>
(function() {
  function rewriteExt(u) {
    if (typeof u !== 'string') return u;
    if (u.indexOf('http://') === 0 || u.indexOf('https://') === 0) {
      if (u.indexOf(window.location.origin) === 0) return u;
      return '/api/proxy?url=' + encodeURIComponent(u);
    }
    return u;
  }
  if (window.fetch) {
    var origFetch = window.fetch.bind(window);
    window.fetch = function(input, init) {
      if (typeof input === 'string') return origFetch(rewriteExt(input), init);
      if (input && input.url) {
        var next = rewriteExt(input.url);
        if (next !== input.url) return origFetch(new Request(next, input), init);
      }
      return origFetch(input, init);
    };
  }
  if (window.XMLHttpRequest) {
    var origOpen = XMLHttpRequest.prototype.open;
    XMLHttpRequest.prototype.open = function(m, url) {
      var args = Array.prototype.slice.call(arguments);
      args[1] = rewriteExt(url);
      return origOpen.apply(this, args);
    };
  }
  var desc = Object.getOwnPropertyDescriptor(HTMLIFrameElement.prototype, 'src');
  if (desc && desc.set && desc.get) {
    Object.defineProperty(HTMLIFrameElement.prototype, 'src', {
      configurable: true,
      get: function() { return desc.get.call(this); },
      set: function(v) { return desc.set.call(this, rewriteExt(v)); }
    });
  }
})();
</script>`
      : '';

    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.send(`<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>Lumin SDK Games</title>
    <style>
      html, body {
        margin: 0;
        padding: 0;
        background: #090d16;
        color: #f8fafc;
        min-height: 100%;
        font-family: system-ui, -apple-system, sans-serif;
      }
      #games {
        min-height: 100vh;
        width: 100%;
      }
    </style>
    ${proxyBridge}
  </head>
  <body>
    <div id="games"></div>

    <script src="${scriptSrc}"></script>
    <script>
      Lumin.init({
        container: '#games',
        theme: 'dark'
      });
    </script>
  </body>
</html>`);
  });

  app.get('/api/search', async (req: Request, res: Response) => {
    const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';
    if (!q) {
      res.status(400).json({ error: 'Search query is required.' });
      return;
    }
    const payload = await fetchLiveWebResults(q);
    res.json({ query: q, ...payload });
  });

  app.post('/api/proxy/cookie', (req: Request, res: Response) => {
    const sid = resolveProxySessionId(req, res);
    const rawTarget = typeof req.query.url === 'string' ? req.query.url : '';
    let cookieStr = '';
    if (Buffer.isBuffer(req.body)) {
      try {
        const parsed = JSON.parse(req.body.toString('utf8')) as { cookie?: string };
        cookieStr = typeof parsed.cookie === 'string' ? parsed.cookie : '';
      } catch {
        cookieStr = '';
      }
    } else if (req.body && typeof (req.body as { cookie?: unknown }).cookie === 'string') {
      cookieStr = (req.body as { cookie: string }).cookie;
    }

    if (cookieStr && rawTarget) {
      try {
        storeRawCookieString(sid, cookieStr, new URL(rawTarget));
      } catch {
        // ignore invalid cookie URL
      }
    }
    res.status(204).end();
  });

  app.all('/api/proxy', async (req: Request, res: Response) => {
    const rawUrl = typeof req.query.url === 'string' ? req.query.url.trim() : '';
    await handleProxyRequest(req, res, rawUrl);
  });

  let hydrogenCooldownUntil = 0;

  function formatFriendlyGeminiError(error: unknown): string {
    const raw = error instanceof Error ? error.message : String(error || 'Failed to reach Gemini.');
    if (raw.includes('PERMISSION_DENIED') || raw.includes('API_KEY_INVALID') || raw.includes('403')) {
      return 'Gemini API key error. Please check your GEMINI_API_KEY in Settings > Secrets.';
    }
    if (raw.includes('RESOURCE_EXHAUSTED') || raw.includes('429')) {
      return 'Gemini rate limit or quota reached. Please try again shortly or verify your key in Settings > Secrets.';
    }
    if (raw.includes('503') || raw.includes('UNAVAILABLE') || raw.includes('high demand')) {
      return 'Google Gemini models are temporarily busy. Please try again in a few seconds.';
    }
    try {
      const parsed = JSON.parse(raw) as { error?: { message?: string } };
      if (parsed?.error?.message) {
        return formatFriendlyGeminiError(new Error(parsed.error.message));
      }
    } catch {
      // not JSON
    }
    return raw.length > 260 ? `${raw.slice(0, 260)}...` : raw;
  }

  app.post('/api/ai/chat', express.json({ limit: '1mb' }), async (req: Request, res: Response) => {
    const apiKey = getConfiguredGeminiKey();
    if (!apiKey) {
      res.status(503).json({
        code: 'NO_API_KEY',
        error: 'GEMINI_API_KEY is not configured in environment secrets.',
      });
      return;
    }

    const body = req.body as {
      messages?: ChatMessageInput[];
      systemInstruction?: string;
    };

    const messages = (Array.isArray(body.messages) ? body.messages : []).filter(
      (m) => m && (m.role === 'user' || m.role === 'assistant') && typeof m.content === 'string' && m.content.trim()
    );
    const latestUserMessage = [...messages].reverse().find((m) => m.role === 'user');
    if (!latestUserMessage) {
      res.status(400).json({ error: 'A user message is required.' });
      return;
    }

    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');

    const systemInstruction =
      typeof body.systemInstruction === 'string' && body.systemInstruction.trim()
        ? body.systemInstruction.trim()
        : "You are Freddy's built-in Google Gemini AI Agent. Be concise, accurate, and format code in markdown fenced blocks.";

    const interactionInput =
      messages.length === 1
        ? messages[0].content.trim()
        : messages.map((m) => ({
            type: (m.role === 'assistant' ? 'model_output' : 'user_input') as 'model_output' | 'user_input',
            content: [{ type: 'text' as const, text: m.content.trim() }],
          }));

    const ai = createGeminiClient(apiKey);
    const now = Date.now();
    const candidateModels =
      now < hydrogenCooldownUntil
        ? ['gemini-3.5-flash-lite']
        : ['gemini-4-hydrogen', 'gemini-3.5-flash-lite'];

    let lastError: unknown = null;
    let streamedAnyText = false;

    for (const modelName of candidateModels) {
      const attemptController = new AbortController();
      const firstTokenTimer =
        modelName === 'gemini-4-hydrogen'
          ? setTimeout(() => attemptController.abort(), 8000)
          : null;
      try {
        const stream = await ai.interactions.create(
          {
            model: modelName,
            input: interactionInput,
            system_instruction: systemInstruction,
            stream: true,
            store: false,
          },
          { signal: attemptController.signal }
        );

        for await (const event of stream) {
          if (event.event_type === 'step.delta' && event.delta?.type === 'text' && event.delta.text) {
            if (firstTokenTimer) clearTimeout(firstTokenTimer);
            streamedAnyText = true;
            res.write(`data: ${JSON.stringify({ text: event.delta.text })}\n\n`);
          }
        }
        if (firstTokenTimer) clearTimeout(firstTokenTimer);

        res.write(`data: ${JSON.stringify({ done: true, model: modelName })}\n\n`);
        res.end();
        return;
      } catch (error) {
        if (firstTokenTimer) clearTimeout(firstTokenTimer);
        lastError = error;
        const errStr = error instanceof Error ? error.message : String(error || '');
        const isAbort =
          attemptController.signal.aborted ||
          (error instanceof Error && (error.name === 'AbortError' || error.message.includes('AbortError')));
        const isTransientOverload =
          isAbort ||
          errStr.includes('503') ||
          errStr.includes('UNAVAILABLE') ||
          errStr.includes('429') ||
          errStr.includes('high demand');

        if (modelName === 'gemini-4-hydrogen' && isTransientOverload) {
          hydrogenCooldownUntil = Date.now() + 300_000;
        }
        if (streamedAnyText || !isTransientOverload) {
          break;
        }
      }
    }

    res.write(`data: ${JSON.stringify({ error: formatFriendlyGeminiError(lastError) })}\n\n`);
    res.end();
  });

  // Fallback router for root-relative paths emitted by proxied Google / web apps
  const internalRoutes = new Set([
    '/api/health',
    '/api/auth/config',
    '/api/auth/verify-session',
    '/api/recaptcha/challenge',
    '/api/recaptcha/verify',
    '/api/search',
    '/api/ai/chat',
    '/api/lumin-embed',
    '/api/proxy',
    '/api/proxy/cookie',
  ]);

  app.use(express.raw({ type: '*/*', limit: '5mb' }), async (req: Request, res: Response, next) => {
    if (
      internalRoutes.has(req.path) ||
      req.path.startsWith('/src/') ||
      req.path.startsWith('/@') ||
      req.path.startsWith('/node_modules/')
    ) {
      next();
      return;
    }
    const referer = typeof req.headers.referer === 'string' ? req.headers.referer : '';
    if (!referer.includes('/api/proxy?')) {
      next();
      return;
    }
    try {
      const refUrl = new URL(referer);
      const upstreamBase = refUrl.searchParams.get('url');
      const refSid = refUrl.searchParams.get('sid') || undefined;
      if (!upstreamBase) {
        next();
        return;
      }
      const targetUrl = new URL(req.originalUrl, upstreamBase).href;
      const acceptsHtml =
        typeof req.headers.accept === 'string' &&
        req.headers.accept.includes('text/html') &&
        !req.headers['x-requested-with'];
      const isDocNav =
        req.method.toUpperCase() === 'GET' &&
        (req.headers['sec-fetch-dest'] === 'document' ||
          req.headers['sec-fetch-dest'] === 'iframe' ||
          req.headers['sec-fetch-mode'] === 'navigate' ||
          acceptsHtml);
      if (isDocNav) {
        const sid = resolveProxySessionId(req, res, refSid);
        res.redirect(307, buildProxyPath(targetUrl, sid));
        return;
      }
      await handleProxyRequest(req, res, targetUrl, refSid);
    } catch {
      next();
    }
  });

  if (!IS_PROD) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    if (fs.existsSync(distPath)) {
      app.use(express.static(distPath));
      app.get('*', (_req: Request, res: Response) => {
        res.sendFile(path.join(distPath, 'index.html'));
      });
    }
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Freddy's server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
