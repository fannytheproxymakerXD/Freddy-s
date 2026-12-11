import type { AiChatMessage } from '../types';

export interface StreamAiOptions {
  messages: AiChatMessage[];
  systemInstruction: string;
  personaId: string;
  onChunk: (deltaText: string, mode: 'gemini' | 'demo') => void;
  onDone: (mode: 'gemini' | 'demo') => void;
  onError: (message: string) => void;
  signal?: AbortSignal;
}

function buildSmartDemoResponse(userPrompt: string, personaId: string): string {
  const lower = userPrompt.toLowerCase();

  if (personaId === 'coding' || lower.includes('code') || lower.includes('typescript') || lower.includes('hook') || lower.includes('canvas')) {
    if (lower.includes('debounce')) {
      return `Here is a clean, typed \`useDebounce\` hook with proper effect cleanup:\n\n\`\`\`tsx\nimport { useEffect, useState } from 'react';\n\nexport function useDebounce<T>(value: T, delayMs = 250): T {\n  const [debounced, setDebounced] = useState<T>(value);\n\n  useEffect(() => {\n    const timer = window.setTimeout(() => setDebounced(value), delayMs);\n    return () => window.clearTimeout(timer);\n  }, [value, delayMs]);\n\n  return debounced;\n}\n\`\`\`\n\nEvery time \`value\` changes before \`delayMs\` elapses, the previous timer is cleared so downstream search requests only fire once the user pauses typing.`;
    }

    if (lower.includes('canvas') || lower.includes('game')) {
      return `Use \`requestAnimationFrame\` with a delta-time clamp so movement speed stays consistent across 60Hz and 120Hz displays:\n\n\`\`\`ts\nlet lastTime = performance.now();\n\nfunction loop(now: number) {\n  const dt = Math.min((now - lastTime) / 1000, 0.05);\n  lastTime = now;\n\n  updateGameState(dt);\n  renderCanvas(ctx);\n  requestAnimationFrame(loop);\n}\n\nrequestAnimationFrame(loop);\n\`\`\`\n\nClamping \`dt\` to \`0.05\` seconds prevents objects from teleporting if the browser tab is backgrounded and resumed.`;
    }

    return `Here is a modular pattern tailored to **${userPrompt.slice(0, 60)}**:\n\n\`\`\`ts\nexport async function fetchWithTimeout<T>(url: string, timeoutMs = 4000): Promise<T> {\n  const controller = new AbortController();\n  const timer = setTimeout(() => controller.abort(), timeoutMs);\n\n  try {\n    const response = await fetch(url, { signal: controller.signal });\n    if (!response.ok) {\n      throw new Error(\`Request failed with status \${response.status}\`);\n    }\n    return (await response.json()) as T;\n  } finally {\n    clearTimeout(timer);\n  }\n}\n\`\`\`\n\nConnect a \`GEMINI_API_KEY\` in the **Settings > Secrets** panel to enable live Gemini responses for any custom codebase question.`;
  }

  if (personaId === 'homework') {
    if (lower.includes('quadratic') || lower.includes('factor') || lower.includes('3x')) {
      return `Let's solve this cleanly step by step:\n\n1. **Identify the equation**: Take \`3x + 7 = 22\` (or for a quadratic \`x² + 5x + 6 = 0\`, find two numbers that multiply to \`6\` and add to \`5\`).\n2. **Isolate the variable**: Subtract \`7\` from both sides to get \`3x = 15\`.\n3. **Divide by the coefficient**: \`x = 15 / 3 = 5\`.\n4. **Verify by substitution**: \`3(5) + 7 = 15 + 7 = 22\` — confirmed.\n\nIf you have another problem, paste the full equation and I will walk through each step.`;
    }
    return `Here is a structured study breakdown for **"${userPrompt.slice(0, 70)}"**:\n\n1. **Core Concept**: Focus first on the underlying cause-and-effect relationship rather than memorizing isolated dates or formulas.\n2. **Key Takeaways**: Group the topic into three memorable pillars—definition, real-world mechanism, and edge-case exception.\n3. **Quick Self-Check**: Try explaining the concept aloud in two sentences without looking at notes.\n\nAdd a \`GEMINI_API_KEY\` in the server Secrets panel anytime for live, topic-specific tutoring across any subject.`;
  }

  if (personaId === 'game-guide') {
    return `Here are winning tactics for **Freddy's Games Hub**:\n\n1. **Prime Dash (GN-Math)**: Read the target rule banner immediately after each wave clear—lanes shift faster after score \`150\`, so stay centered when uncertain to cut travel time in half.\n2. **Geometry Breaker**: Hit the ball with the outer third of your paddle to create sharp rebound angles that bounce behind the top brick rows for automatic multi-combos.\n3. **Cyber Defense (Lumin SDK)**: Prioritize fast orange interceptor drones before they enter the inner orbit ring.\n\nPress the **Fullscreen** button in the game theater whenever you want distraction-free focus.`;
  }

  return `Here is a crisp response to **"${userPrompt.slice(0, 75)}"**:\n\n- **Quick Direction**: Break your goal into a 15-minute sprint—pick one theme backdrop (try **Mountain Sunset** or **Sunny Flower Hill**), queue a chill track in the bottom player, and keep your research open in parallel tabs.\n- **Pro Tip**: Freddy's preserves each tab's state independently, so your game, chat channel, and AI thread stay intact when you switch tabs.\n\n*Note: Running in smart local preview mode. Set \`GEMINI_API_KEY\` in the environment Secrets panel to stream live Gemini model responses.*`;
}

async function streamDemoText(
  fullText: string,
  onChunk: (delta: string, mode: 'demo') => void,
  onDone: (mode: 'demo') => void,
  signal?: AbortSignal
): Promise<void> {
  const words = fullText.split(/(\s+)/);
  for (let i = 0; i < words.length; i += 2) {
    if (signal?.aborted) {
      return;
    }
    const piece = words[i] + (words[i + 1] ?? '');
    onChunk(piece, 'demo');
    await new Promise((resolve) => setTimeout(resolve, 22));
  }
  onDone('demo');
}

/**
 * Modular AI Agent fetch & stream helper.
 * Routes requests through /api/ai/chat (server-side @google/genai SDK).
 * Falls back smoothly to demo streaming only when no server GEMINI_API_KEY is configured.
 */
export async function streamAiResponse(options: StreamAiOptions): Promise<void> {
  const { messages, systemInstruction, personaId, onChunk, onDone, onError, signal } = options;
  const latestPrompt = [...messages].reverse().find((m) => m.role === 'user')?.content ?? '';

  try {
    const response = await fetch('/api/ai/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        messages: messages.map((m) => ({ role: m.role, content: m.content })),
        systemInstruction,
      }),
      signal,
    });

    if (response.status === 503) {
      const payload = (await response.json().catch(() => ({}))) as { code?: string };
      if (payload.code === 'NO_API_KEY') {
        const fallback = buildSmartDemoResponse(latestPrompt, personaId);
        await streamDemoText(fallback, onChunk, onDone, signal);
        return;
      }
    }

    if (!response.ok) {
      const errBody = (await response.json().catch(() => ({}))) as { error?: string };
      onError(errBody.error || `AI request failed (${response.status}).`);
      return;
    }

    const reader = response.body?.getReader();
    if (!reader) {
      onError('Streaming response unavailable.');
      return;
    }

    const decoder = new TextDecoder();
    let buffer = '';

    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });

      const lines = buffer.split('\n\n');
      buffer = lines.pop() ?? '';

      for (const line of lines) {
        const trimmed = line.trim();
        if (!trimmed.startsWith('data:')) continue;
        const jsonStr = trimmed.slice(5).trim();
        if (!jsonStr) continue;
        const parsed = JSON.parse(jsonStr) as { text?: string; done?: boolean; error?: string };
        if (parsed.error) {
          onError(parsed.error);
          return;
        }
        if (parsed.text) {
          onChunk(parsed.text, 'gemini');
        }
        if (parsed.done) {
          onDone('gemini');
          return;
        }
      }
    }

    onDone('gemini');
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') {
      return;
    }
    onError(error instanceof Error ? error.message : 'Unable to reach AI service.');
  }
}

export async function checkGeminiStatus(): Promise<boolean> {
  try {
    const res = await fetch('/api/health');
    if (!res.ok) return false;
    const data = (await res.json()) as { geminiConfigured?: boolean };
    return Boolean(data.geminiConfigured);
  } catch {
    return false;
  }
}
