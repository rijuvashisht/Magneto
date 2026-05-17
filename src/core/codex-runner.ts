/**
 * codex-runner.ts — Cross-model second opinion with convergence scoring.
 *
 * Sends the SAME prompt (diff / code snippet / question) to 2-3 LLMs in
 * parallel and computes a convergence score:
 *   - 3/3 agree on a finding → HIGH confidence (real issue)
 *   - 2/3 agree              → MEDIUM confidence (worth investigating)
 *   - 1/3 unique finding     → LOW confidence (model-specific noise or unique insight)
 *
 * Supported backends (all optional — skipped if key/host not configured):
 *   - OpenAI   (OPENAI_API_KEY)
 *   - Anthropic (ANTHROPIC_API_KEY)
 *   - Ollama   (OLLAMA_HOST, default http://localhost:11434)
 *   - Gemini   (GEMINI_API_KEY or GOOGLE_AI_KEY)
 */

import { logger } from '../utils/logger';

// ─── Types ────────────────────────────────────────────────────────────────────

export type CodexBackend = 'openai' | 'anthropic' | 'ollama' | 'gemini';

export type CodexMode = 'review' | 'challenge' | 'consult';

export interface CodexConfig {
  /** Which backends to use. Defaults to all that have credentials. */
  backends?: CodexBackend[];
  /** Per-request timeout in ms. Default 60s. */
  timeout?: number;
  /** Max spend in USD for this run. Default $0.50. */
  costBudget?: number;
  /** OpenAI model override. Default: gpt-4o */
  openaiModel?: string;
  /** Anthropic model override. Default: claude-3-5-haiku-20241022 */
  anthropicModel?: string;
  /** Ollama model override. Default: llama3.1 */
  ollamaModel?: string;
  /** Gemini model override. Default: gemini-1.5-flash */
  geminiModel?: string;
  /** Ollama host. Default: http://localhost:11434 */
  ollamaHost?: string;
}

export interface ModelFinding {
  /** Short category tag, e.g. "security", "perf", "logic", "style" */
  category: string;
  /** One-line summary */
  summary: string;
  /** Detail paragraph */
  detail: string;
  /** 0..1 severity as reported by the model */
  severity: number;
  /** Line/file reference if the model provided one */
  location?: string;
}

export interface ModelResponse {
  backend: CodexBackend;
  model: string;
  rawText: string;
  findings: ModelFinding[];
  durationMs: number;
  estimatedCostUsd: number;
  error?: string;
}

export interface ConvergenceFinding {
  /** How many models reported this finding */
  agreementCount: number;
  /** Which backends agreed */
  backends: CodexBackend[];
  /** 'high' | 'medium' | 'low' */
  confidence: 'high' | 'medium' | 'low';
  /** Merged finding (summary from first reporter) */
  finding: ModelFinding;
}

export interface CodexReport {
  mode: CodexMode;
  prompt: string;
  startedAt: string;
  finishedAt: string;
  durationMs: number;
  backendsUsed: CodexBackend[];
  backendsSkipped: Array<{ backend: CodexBackend; reason: string }>;
  responses: ModelResponse[];
  convergence: ConvergenceFinding[];
  summary: {
    highConfidence: number;
    mediumConfidence: number;
    lowConfidence: number;
    totalFindings: number;
    modelsAgreed: boolean;
  };
  totalCostUsd: number;
}

// ─── Prompt templates ─────────────────────────────────────────────────────────

const SYSTEM_PROMPTS: Record<CodexMode, string> = {
  review: `You are an expert senior engineer doing a focused code review.
Identify real bugs, security issues, performance problems, and design flaws.
Return your findings as a JSON array with this structure:
[{"category":"<security|perf|logic|style|test>","summary":"<one line>","detail":"<paragraph>","severity":<0.0-1.0>,"location":"<file:line or empty>"}]
Return ONLY the JSON array, no other text.`,

  challenge: `You are an adversarial security researcher. Your job is to BREAK this code.
Find injection vulnerabilities, race conditions, memory leaks, auth bypasses, DoS vectors.
Return findings as JSON array:
[{"category":"<security|race|dos|auth|memory>","summary":"<attack vector>","detail":"<how to exploit>","severity":<0.0-1.0>,"location":"<file:line or empty>"}]
Return ONLY the JSON array, no other text.`,

  consult: `You are a principal engineer consulting on this code.
Provide your honest expert assessment: what's well done, what concerns you, and what you'd change.
Return findings as JSON array:
[{"category":"<strength|concern|suggestion>","summary":"<one line>","detail":"<paragraph>","severity":<0.0-1.0>,"location":""}]
Return ONLY the JSON array, no other text.`,
};

// ─── Cost estimates (USD per 1K tokens, input+output blended) ─────────────────

const COST_PER_1K: Record<string, number> = {
  'gpt-4o': 0.005,
  'gpt-4o-mini': 0.00015,
  'claude-3-5-haiku-20241022': 0.0004,
  'claude-3-5-sonnet-20241022': 0.006,
  'gemini-1.5-flash': 0.000075,
  'gemini-1.5-pro': 0.00175,
  llama3: 0,
  'llama3.1': 0,
};

function estimateCost(model: string, inputChars: number, outputChars: number): number {
  const rate = COST_PER_1K[model] ?? 0.002;
  const tokens = (inputChars + outputChars) / 4; // rough chars→tokens
  return (tokens / 1000) * rate;
}

// ─── JSON extraction ──────────────────────────────────────────────────────────

function extractFindings(raw: string): ModelFinding[] {
  // Try to parse as bare JSON array first
  const trimmed = raw.trim();
  const jsonMatch = trimmed.match(/\[[\s\S]*\]/);
  if (!jsonMatch) return [];
  try {
    const parsed = JSON.parse(jsonMatch[0]) as unknown[];
    return parsed
      .filter((item): item is Record<string, unknown> => typeof item === 'object' && item !== null)
      .map((item) => ({
        category: String(item['category'] ?? 'general'),
        summary: String(item['summary'] ?? ''),
        detail: String(item['detail'] ?? ''),
        severity: typeof item['severity'] === 'number' ? item['severity'] : 0.5,
        location: item['location'] ? String(item['location']) : undefined,
      }))
      .filter((f) => f.summary.length > 0);
  } catch {
    return [];
  }
}

// ─── Backend callers ──────────────────────────────────────────────────────────

async function callOpenAI(
  prompt: string,
  systemPrompt: string,
  model: string,
  timeoutMs: number
): Promise<{ text: string; durationMs: number }> {
  const OpenAI = require('openai').default as typeof import('openai').default;
  const client = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
  const start = Date.now();

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await client.chat.completions.create(
      {
        model,
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: prompt },
        ],
        temperature: 0.2,
        max_tokens: 2048,
      },
      { signal: controller.signal as AbortSignal }
    );
    clearTimeout(timer);
    return { text: res.choices[0]?.message?.content ?? '', durationMs: Date.now() - start };
  } catch (err) {
    clearTimeout(timer);
    throw err;
  }
}

async function callAnthropic(
  prompt: string,
  systemPrompt: string,
  model: string,
  timeoutMs: number
): Promise<{ text: string; durationMs: number }> {
  const start = Date.now();
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'x-api-key': process.env.ANTHROPIC_API_KEY ?? '',
        'anthropic-version': '2023-06-01',
        'content-type': 'application/json',
      },
      body: JSON.stringify({
        model,
        max_tokens: 2048,
        system: systemPrompt,
        messages: [{ role: 'user', content: prompt }],
      }),
      signal: controller.signal,
    });
    clearTimeout(timer);
    if (!res.ok) throw new Error(`Anthropic API ${res.status}: ${await res.text()}`);
    const body = (await res.json()) as {
      content: Array<{ type: string; text: string }>;
    };
    const text = body.content.filter((c) => c.type === 'text').map((c) => c.text).join('');
    return { text, durationMs: Date.now() - start };
  } catch (err) {
    clearTimeout(timer);
    throw err;
  }
}

async function callOllama(
  prompt: string,
  systemPrompt: string,
  model: string,
  host: string,
  timeoutMs: number
): Promise<{ text: string; durationMs: number }> {
  const start = Date.now();
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(`${host}/api/chat`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        model,
        stream: false,
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: prompt },
        ],
      }),
      signal: controller.signal,
    });
    clearTimeout(timer);
    if (!res.ok) throw new Error(`Ollama ${res.status}: ${await res.text()}`);
    const body = (await res.json()) as { message?: { content?: string } };
    return { text: body.message?.content ?? '', durationMs: Date.now() - start };
  } catch (err) {
    clearTimeout(timer);
    throw err;
  }
}

async function callGemini(
  prompt: string,
  systemPrompt: string,
  model: string,
  timeoutMs: number
): Promise<{ text: string; durationMs: number }> {
  const apiKey = process.env.GEMINI_API_KEY ?? process.env.GOOGLE_AI_KEY ?? '';
  const start = Date.now();
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`;
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        system_instruction: { parts: [{ text: systemPrompt }] },
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: { temperature: 0.2, maxOutputTokens: 2048 },
      }),
      signal: controller.signal,
    });
    clearTimeout(timer);
    if (!res.ok) throw new Error(`Gemini ${res.status}: ${await res.text()}`);
    const body = (await res.json()) as {
      candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
    };
    const text =
      body.candidates?.[0]?.content?.parts?.map((p) => p.text ?? '').join('') ?? '';
    return { text, durationMs: Date.now() - start };
  } catch (err) {
    clearTimeout(timer);
    throw err;
  }
}

// ─── Convergence scoring ──────────────────────────────────────────────────────

/**
 * Group findings from multiple models that appear to describe the same issue.
 * Uses simple keyword overlap on the summary text.
 */
function scoreConvergence(responses: ModelResponse[]): ConvergenceFinding[] {
  const successfulResponses = responses.filter((r) => !r.error && r.findings.length > 0);
  if (successfulResponses.length === 0) return [];

  const totalModels = successfulResponses.length;
  const grouped: Array<{ backends: CodexBackend[]; findings: ModelFinding[] }> = [];

  for (const response of successfulResponses) {
    for (const finding of response.findings) {
      const keywords = finding.summary
        .toLowerCase()
        .replace(/[^a-z0-9\s]/g, '')
        .split(/\s+/)
        .filter((w) => w.length > 3);

      let matched = false;
      for (const group of grouped) {
        const groupKeywords = group.findings[0]!.summary
          .toLowerCase()
          .replace(/[^a-z0-9\s]/g, '')
          .split(/\s+/)
          .filter((w) => w.length > 3);

        const overlap = keywords.filter((k) => groupKeywords.includes(k)).length;
        const similarity = overlap / Math.max(keywords.length, groupKeywords.length, 1);

        if (similarity >= 0.4 && !group.backends.includes(response.backend)) {
          group.backends.push(response.backend);
          group.findings.push(finding);
          matched = true;
          break;
        }
      }

      if (!matched) {
        grouped.push({ backends: [response.backend], findings: [finding] });
      }
    }
  }

  return grouped.map((group) => {
    const count = group.backends.length;
    const confidence: 'high' | 'medium' | 'low' =
      count >= totalModels ? 'high' : count >= 2 ? 'medium' : 'low';

    // Use the finding with highest severity as the canonical one
    const canonical = group.findings.reduce((best, f) =>
      f.severity > best.severity ? f : best
    );

    return {
      agreementCount: count,
      backends: group.backends,
      confidence,
      finding: canonical,
    };
  }).sort((a, b) => {
    const order = { high: 0, medium: 1, low: 2 };
    return order[a.confidence] - order[b.confidence] || b.finding.severity - a.finding.severity;
  });
}

// ─── CodexRunner ──────────────────────────────────────────────────────────────

export class CodexRunner {
  private readonly config: Required<CodexConfig>;

  constructor(config: CodexConfig = {}) {
    this.config = {
      backends: config.backends ?? [],
      timeout: config.timeout ?? 60_000,
      costBudget: config.costBudget ?? 0.5,
      openaiModel: config.openaiModel ?? 'gpt-4o',
      anthropicModel: config.anthropicModel ?? 'claude-3-5-haiku-20241022',
      ollamaModel: config.ollamaModel ?? 'llama3.1',
      geminiModel: config.geminiModel ?? 'gemini-1.5-flash',
      ollamaHost: config.ollamaHost ?? (process.env.OLLAMA_HOST ?? 'http://localhost:11434'),
    };
  }

  /** Detect which backends have credentials / are reachable. */
  detectAvailableBackends(): Array<{ backend: CodexBackend; reason?: string }> {
    const available: Array<{ backend: CodexBackend }> = [];
    const skipped: Array<{ backend: CodexBackend; reason: string }> = [];

    if (process.env.OPENAI_API_KEY) {
      available.push({ backend: 'openai' });
    } else {
      skipped.push({ backend: 'openai', reason: 'OPENAI_API_KEY not set' });
    }

    if (process.env.ANTHROPIC_API_KEY) {
      available.push({ backend: 'anthropic' });
    } else {
      skipped.push({ backend: 'anthropic', reason: 'ANTHROPIC_API_KEY not set' });
    }

    if (process.env.GEMINI_API_KEY || process.env.GOOGLE_AI_KEY) {
      available.push({ backend: 'gemini' });
    } else {
      skipped.push({ backend: 'gemini', reason: 'GEMINI_API_KEY / GOOGLE_AI_KEY not set' });
    }

    // Ollama: optimistically include if OLLAMA_HOST is set or default is reachable
    if (process.env.OLLAMA_HOST || process.env.MAGNETO_USE_OLLAMA) {
      available.push({ backend: 'ollama' });
    } else {
      skipped.push({ backend: 'ollama', reason: 'OLLAMA_HOST not set (set to enable)' });
    }

    return [...available, ...skipped];
  }

  /** Run cross-model review and return a CodexReport. */
  async run(prompt: string, mode: CodexMode = 'review'): Promise<CodexReport> {
    const startedAt = new Date().toISOString();
    const start = Date.now();
    const systemPrompt = SYSTEM_PROMPTS[mode];

    // Determine which backends to use
    const allBackends = this.detectAvailableBackends();
    const requested =
      this.config.backends.length > 0
        ? this.config.backends
        : (allBackends.filter((b) => !('reason' in b)).map((b) => b.backend) as CodexBackend[]);

    const backendsSkipped: Array<{ backend: CodexBackend; reason: string }> = allBackends
      .filter((b): b is { backend: CodexBackend; reason: string } => 'reason' in b)
      .filter((b) => !requested.includes(b.backend));

    if (requested.length === 0) {
      logger.warn(
        '/codex: No backends available. Set OPENAI_API_KEY, ANTHROPIC_API_KEY, GEMINI_API_KEY, or OLLAMA_HOST.'
      );
    }

    logger.info(`/codex: Running ${mode} across [${requested.join(', ')}] in parallel...`);

    // Fire all backends in parallel
    const responsePromises = requested.map(
      async (backend): Promise<ModelResponse> => {
        try {
          let result: { text: string; durationMs: number };
          let model: string;

          switch (backend) {
            case 'openai':
              model = this.config.openaiModel;
              result = await callOpenAI(prompt, systemPrompt, model, this.config.timeout);
              break;
            case 'anthropic':
              model = this.config.anthropicModel;
              result = await callAnthropic(prompt, systemPrompt, model, this.config.timeout);
              break;
            case 'ollama':
              model = this.config.ollamaModel;
              result = await callOllama(
                prompt,
                systemPrompt,
                model,
                this.config.ollamaHost,
                this.config.timeout
              );
              break;
            case 'gemini':
              model = this.config.geminiModel;
              result = await callGemini(prompt, systemPrompt, model, this.config.timeout);
              break;
          }

          const findings = extractFindings(result.text);
          const cost = estimateCost(model, prompt.length, result.text.length);
          logger.debug(`/codex [${backend}]: ${findings.length} findings (${result.durationMs}ms)`);

          return {
            backend,
            model,
            rawText: result.text,
            findings,
            durationMs: result.durationMs,
            estimatedCostUsd: cost,
          };
        } catch (err) {
          const msg = err instanceof Error ? err.message : String(err);
          logger.warn(`/codex [${backend}]: failed — ${msg}`);
          return {
            backend,
            model: backend,
            rawText: '',
            findings: [],
            durationMs: 0,
            estimatedCostUsd: 0,
            error: msg,
          };
        }
      }
    );

    const responses = await Promise.all(responsePromises);
    const convergence = scoreConvergence(responses);
    const totalCostUsd = responses.reduce((sum, r) => sum + r.estimatedCostUsd, 0);

    const summary = {
      highConfidence: convergence.filter((c) => c.confidence === 'high').length,
      mediumConfidence: convergence.filter((c) => c.confidence === 'medium').length,
      lowConfidence: convergence.filter((c) => c.confidence === 'low').length,
      totalFindings: convergence.length,
      modelsAgreed: convergence.some((c) => c.confidence === 'high'),
    };

    return {
      mode,
      prompt,
      startedAt,
      finishedAt: new Date().toISOString(),
      durationMs: Date.now() - start,
      backendsUsed: requested,
      backendsSkipped,
      responses,
      convergence,
      summary,
      totalCostUsd,
    };
  }

  /** Format a CodexReport as Markdown. */
  static toMarkdown(report: CodexReport): string {
    const modeIcon =
      report.mode === 'review' ? '🔍' : report.mode === 'challenge' ? '⚔️' : '💬';
    const lines: string[] = [
      `# ${modeIcon} /codex ${report.mode.charAt(0).toUpperCase() + report.mode.slice(1)} Report`,
      ``,
      `**Backends**: ${report.backendsUsed.join(', ')}  `,
      `**Duration**: ${(report.durationMs / 1000).toFixed(1)}s  `,
      `**Cost**: ~$${report.totalCostUsd.toFixed(4)}  `,
      `**Generated**: ${report.finishedAt}`,
      ``,
    ];

    if (report.backendsSkipped.length > 0) {
      lines.push(`> ⚠️ Skipped: ${report.backendsSkipped.map((b) => `${b.backend} (${b.reason})`).join(', ')}`, ``);
    }

    lines.push(`## Convergence Summary`, ``);
    lines.push(`| Confidence | Count |`);
    lines.push(`|------------|-------|`);
    lines.push(`| 🔴 High (${report.backendsUsed.length}/${report.backendsUsed.length} agree) | ${report.summary.highConfidence} |`);
    lines.push(`| 🟡 Medium (2+ agree) | ${report.summary.mediumConfidence} |`);
    lines.push(`| 🟢 Low (unique) | ${report.summary.lowConfidence} |`);
    lines.push(``);

    if (report.convergence.length === 0) {
      lines.push(`*No findings — models agree the code looks good.*`, ``);
    } else {
      for (const c of report.convergence) {
        const icon = c.confidence === 'high' ? '🔴' : c.confidence === 'medium' ? '🟡' : '🟢';
        const backendsStr = c.backends.join(', ');
        lines.push(`### ${icon} ${c.finding.summary}`);
        lines.push(``);
        lines.push(`- **Category**: ${c.finding.category}`);
        lines.push(`- **Agreement**: ${c.agreementCount}/${report.backendsUsed.length} models (${backendsStr})`);
        lines.push(`- **Severity**: ${(c.finding.severity * 10).toFixed(1)}/10`);
        if (c.finding.location) lines.push(`- **Location**: \`${c.finding.location}\``);
        lines.push(``);
        lines.push(c.finding.detail);
        lines.push(``);
      }
    }

    lines.push(`## Raw Model Responses`, ``);
    for (const r of report.responses) {
      lines.push(`### ${r.backend} (${r.model})`);
      if (r.error) {
        lines.push(`> ❌ Error: ${r.error}`, ``);
      } else {
        lines.push(`> ${r.findings.length} findings in ${r.durationMs}ms (~$${r.estimatedCostUsd.toFixed(4)})`, ``);
      }
    }

    return lines.join('\n');
  }
}
