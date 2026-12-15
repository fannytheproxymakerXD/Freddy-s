import React, { useEffect, useRef, useState } from 'react';
import {
  Bot,
  Check,
  Copy,
  Info,
  Send,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { AI_PERSONAS } from '../data/portalCatalog';
import type { ThemeConfig } from '../data/themes';
import { checkGeminiStatus, streamAiResponse } from '../services/aiService';
import type { AiChatMessage } from '../types';

interface AiAgentViewProps {
  theme: ThemeConfig;
  personaId: string;
  messages: AiChatMessage[];
  compact?: boolean;
  onChangePersona: (personaId: string) => void;
  onUpdateMessages: (updater: (prev: AiChatMessage[]) => AiChatMessage[]) => void;
}

function CodeBlock({
  code,
  lang,
  theme,
}: {
  code: string;
  lang: string;
  theme: ThemeConfig;
}) {
  const [copied, setCopied] = useState(false);

  const handleCopy = () => {
    void navigator.clipboard.writeText(code);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1600);
  };

  return (
    <div
      className="my-2.5 rounded-xl border overflow-hidden"
      style={{
        backgroundColor: theme.isDark ? '#06080f' : '#0f172a',
        borderColor: theme.borderColor,
        color: '#e2e8f0',
      }}
    >
      <div className="flex items-center justify-between px-3 py-1.5 border-b border-white/10 text-[11px] font-mono text-slate-400">
        <span>{lang || 'code'}</span>
        <button
          type="button"
          onClick={handleCopy}
          className="flex items-center gap-1 text-slate-300 hover:text-white transition-colors"
        >
          {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
          <span>{copied ? 'Copied' : 'Copy'}</span>
        </button>
      </div>
      <pre className="p-3.5 overflow-x-auto text-xs leading-relaxed font-mono">
        <code>{code}</code>
      </pre>
    </div>
  );
}

function renderFormattedMessage(content: string, theme: ThemeConfig) {
  const segments = content.split(/```([a-zA-Z0-9_-]*)\n([\s\S]*?)```/g);
  const nodes: React.ReactNode[] = [];

  for (let i = 0; i < segments.length; i++) {
    if (i % 3 === 0) {
      const textChunk = segments[i];
      if (!textChunk) continue;
      const lines = textChunk.split('\n');
      nodes.push(
        <div key={`txt-${i}`} className="space-y-1.5">
          {lines.map((line, lIdx) => {
            const parts = line.split(/(\*\*[^*]+\*\*|`[^`]+`)/g);
            return (
              <p key={lIdx} className="text-sm leading-relaxed min-h-[1em]">
                {parts.map((part, pIdx) => {
                  if (part.startsWith('**') && part.endsWith('**')) {
                    return (
                      <strong key={pIdx} className="font-semibold">
                        {part.slice(2, -2)}
                      </strong>
                    );
                  }
                  if (part.startsWith('`') && part.endsWith('`')) {
                    return (
                      <code
                        key={pIdx}
                        className="px-1.5 py-0.5 rounded text-xs font-mono"
                        style={{
                          backgroundColor: theme.isDark
                            ? 'rgba(255,255,255,0.09)'
                            : 'rgba(15,23,42,0.08)',
                        }}
                      >
                        {part.slice(1, -1)}
                      </code>
                    );
                  }
                  return <React.Fragment key={pIdx}>{part}</React.Fragment>;
                })}
              </p>
            );
          })}
        </div>
      );
    } else if (i % 3 === 1) {
      const lang = segments[i] || 'code';
      const code = segments[i + 1] ?? '';
      nodes.push(<CodeBlock key={`code-${i}`} lang={lang} code={code} theme={theme} />);
      i += 1;
    }
  }

  return nodes;
}

export const AiAgentView: React.FC<AiAgentViewProps> = ({
  theme,
  personaId,
  messages,
  compact = false,
  onChangePersona,
  onUpdateMessages,
}) => {
  const [input, setInput] = useState('');
  const [isStreaming, setIsStreaming] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [geminiConfigured, setGeminiConfigured] = useState<boolean | null>(null);
  const [showKeyGuide, setShowKeyGuide] = useState(false);
  const bottomRef = useRef<HTMLDivElement | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  const activePersona = AI_PERSONAS.find((p) => p.id === personaId) ?? AI_PERSONAS[0];

  useEffect(() => {
    void checkGeminiStatus().then(setGeminiConfigured);
  }, []);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isStreaming]);

  const sendPrompt = async (promptText: string) => {
    const trimmed = promptText.trim();
    if (!trimmed || isStreaming) return;

    setErrorMsg(null);
    setInput('');

    const nowLabel = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    const userMsg: AiChatMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      content: trimmed,
      timestamp: nowLabel,
    };
    const assistantId = `a-${Date.now() + 1}`;
    const placeholderAssistant: AiChatMessage = {
      id: assistantId,
      role: 'assistant',
      content: '',
      timestamp: nowLabel,
    };

    const nextHistory = [...messages, userMsg];
    onUpdateMessages(() => [...nextHistory, placeholderAssistant]);
    setIsStreaming(true);

    const controller = new AbortController();
    abortRef.current = controller;

    await streamAiResponse({
      messages: nextHistory,
      systemInstruction: activePersona.systemInstruction,
      personaId: activePersona.id,
      signal: controller.signal,
      onChunk: (delta, mode) => {
        onUpdateMessages((prev) =>
          prev.map((m) =>
            m.id === assistantId ? { ...m, content: m.content + delta, mode } : m
          )
        );
      },
      onDone: (mode) => {
        onUpdateMessages((prev) =>
          prev.map((m) => (m.id === assistantId ? { ...m, mode } : m))
        );
        setIsStreaming(false);
      },
      onError: (message) => {
        onUpdateMessages((prev) =>
          prev.filter((m) => !(m.id === assistantId && !m.content.trim()))
        );
        setErrorMsg(message);
        setIsStreaming(false);
      },
    });
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void sendPrompt(input);
  };

  const handleClear = () => {
    abortRef.current?.abort();
    setIsStreaming(false);
    setErrorMsg(null);
    onUpdateMessages(() => []);
  };

  return (
    <div className="flex-1 flex flex-col min-h-0">
      {/* Header & Persona Selector */}
      <div
        className={`border-b backdrop-blur-xl ${compact ? 'p-3' : 'px-6 py-4'}`}
        style={{ backgroundColor: theme.cardBg, borderColor: theme.borderColor }}
      >
        <div className="max-w-4xl mx-auto flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div
              className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0"
              style={{ backgroundColor: theme.accentSoft, color: theme.accentHex }}
            >
              <Bot className="w-5 h-5" />
            </div>
            <div>
              <div className="font-display font-bold text-base">Freddy AI Agent</div>
              <div className="text-xs" style={{ color: theme.textSecondary }}>
                {geminiConfigured
                  ? 'Connected to Google Gemini'
                  : 'Smart Preview Mode · Ready for GEMINI_API_KEY'}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setShowKeyGuide((p) => !p)}
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs font-medium hover:opacity-90"
              style={{ borderColor: theme.borderColor, color: theme.textSecondary }}
            >
              <Info className="w-3.5 h-3.5" style={{ color: theme.accentHex }} />
              <span>API Setup</span>
            </button>
            {messages.length > 0 && (
              <button
                type="button"
                onClick={handleClear}
                className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs font-medium hover:opacity-90"
                style={{ borderColor: theme.borderColor, color: theme.textSecondary }}
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Clear</span>
              </button>
            )}
          </div>
        </div>

        {/* Persona Switcher */}
        <div className="max-w-4xl mx-auto mt-3 flex flex-wrap items-center gap-1.5">
          {AI_PERSONAS.map((persona) => {
            const active = persona.id === activePersona.id;
            return (
              <button
                key={persona.id}
                type="button"
                onClick={() => onChangePersona(persona.id)}
                className="px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap"
                style={{
                  backgroundColor: active
                    ? theme.accentHex
                    : theme.isDark
                      ? 'rgba(255,255,255,0.05)'
                      : 'rgba(15,23,42,0.06)',
                  color: active ? theme.accentContrastText : theme.textSecondary,
                }}
              >
                {persona.name}
              </button>
            );
          })}
        </div>

        {showKeyGuide && (
          <div
            className="max-w-4xl mx-auto mt-3 p-3 rounded-xl border text-xs leading-relaxed"
            style={{
              backgroundColor: theme.isDark ? 'rgba(6, 9, 18, 0.7)' : 'rgba(255, 255, 255, 0.85)',
              borderColor: theme.borderColor,
              color: theme.textSecondary,
            }}
          >
            To stream live Gemini answers, set <code className="font-mono">GEMINI_API_KEY</code> in{' '}
            <strong>Settings &gt; Secrets</strong> (or your server <code className="font-mono">.env</code>{' '}
            file). All requests route through <code className="font-mono">POST /api/ai/chat</code> in{' '}
            <code className="font-mono">server.ts</code> via <code className="font-mono">src/services/aiService.ts</code>.
          </div>
        )}
      </div>

      {/* Conversation Feed */}
      <div className="flex-1 overflow-y-auto freddy-scroll px-4 sm:px-6 py-5">
        <div className="max-w-4xl mx-auto space-y-4">
          {messages.length === 0 ? (
            <div
              className="p-6 rounded-2xl border backdrop-blur-xl"
              style={{ backgroundColor: theme.cardBg, borderColor: theme.borderColor }}
            >
              <div className="flex items-center gap-2 text-xs font-semibold mb-2" style={{ color: theme.accentHex }}>
                <Sparkles className="w-4 h-4" />
                <span>{activePersona.name}</span>
              </div>
              <p className="text-sm mb-4" style={{ color: theme.textSecondary }}>
                {activePersona.description}
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                {activePersona.starterPrompts.map((prompt) => (
                  <button
                    key={prompt}
                    type="button"
                    onClick={() => void sendPrompt(prompt)}
                    className="text-left p-3 rounded-xl border text-xs font-medium transition-colors hover:opacity-90"
                    style={{
                      backgroundColor: theme.isDark
                        ? 'rgba(255,255,255,0.03)'
                        : 'rgba(255,255,255,0.75)',
                      borderColor: theme.borderColor,
                    }}
                  >
                    {prompt}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            messages.map((msg) => {
              const isUser = msg.role === 'user';
              return (
                <div
                  key={msg.id}
                  className={`flex ${isUser ? 'justify-end' : 'justify-start'}`}
                >
                  <div
                    className={`max-w-[88%] rounded-2xl border px-4 py-3 backdrop-blur-xl ${
                      isUser ? '' : 'w-full sm:w-auto sm:min-w-[320px]'
                    }`}
                    style={{
                      backgroundColor: isUser ? theme.accentSoft : theme.cardBg,
                      borderColor: isUser ? theme.accentHex : theme.borderColor,
                    }}
                  >
                    <div
                      className="flex items-center justify-between gap-4 text-[11px] mb-1.5"
                      style={{ color: theme.textSecondary }}
                    >
                      <span className="font-semibold" style={{ color: isUser ? theme.accentHex : theme.textPrimary }}>
                        {isUser ? 'You' : `${activePersona.name}`}
                      </span>
                      <span className="tabular-nums">
                        {msg.timestamp}
                        {!isUser && msg.mode && (
                          <> · {msg.mode === 'gemini' ? 'Gemini' : 'Demo'}</>
                        )}
                      </span>
                    </div>

                    {msg.content ? (
                      renderFormattedMessage(msg.content, theme)
                    ) : (
                      <div className="text-xs italic" style={{ color: theme.textSecondary }}>
                        Thinking...
                      </div>
                    )}
                  </div>
                </div>
              );
            })
          )}

          {errorMsg && (
            <div
              className="p-3.5 rounded-xl border text-xs text-rose-400"
              style={{ backgroundColor: theme.cardBg, borderColor: theme.borderColor }}
            >
              {errorMsg}
            </div>
          )}

          <div ref={bottomRef} />
        </div>
      </div>

      {/* Prompt Composer */}
      <form
        onSubmit={handleSubmit}
        className={`border-t backdrop-blur-xl ${compact ? 'p-3' : 'px-6 py-4'}`}
        style={{ backgroundColor: theme.chromeBg, borderColor: theme.borderColor }}
      >
        <div className="max-w-4xl mx-auto flex items-center gap-2.5">
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder={`Ask ${activePersona.name} anything...`}
            className="flex-1 px-4 py-2.5 rounded-xl border text-sm outline-none min-w-0"
            style={{
              backgroundColor: theme.isDark ? 'rgba(9, 13, 22, 0.75)' : 'rgba(255, 255, 255, 0.9)',
              borderColor: theme.borderColor,
              color: theme.textPrimary,
            }}
          />
          <button
            type="submit"
            disabled={!input.trim() || isStreaming}
            className="px-4 py-2.5 rounded-xl text-xs font-semibold flex items-center gap-2 transition-opacity disabled:opacity-45 shrink-0 whitespace-nowrap"
            style={{
              backgroundColor: theme.accentHex,
              color: theme.accentContrastText,
            }}
          >
            <Send className="w-4 h-4" />
            <span>{isStreaming ? 'Streaming' : 'Send'}</span>
          </button>
        </div>
      </form>
    </div>
  );
};
