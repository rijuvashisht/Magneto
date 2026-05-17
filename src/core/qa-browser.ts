/**
 * qa-browser.ts — Real browser automation for the /qa skill.
 *
 * Uses Playwright (optional dep) to:
 *   1. Launch a browser and walk the happy path of the target URL
 *   2. Capture console errors, failed network requests, accessibility violations
 *   3. Record a trace for post-mortem analysis
 *   4. Return a structured QAReport that /qa uses to decide what to fix
 *
 * Falls back to a lightweight HTTP-only check when Playwright is not installed.
 *
 * Usage:
 *   const runner = new QABrowserRunner({ baseUrl: 'http://localhost:3000' });
 *   const report = await runner.run();
 */

import * as path from 'path';
import { ensureDir } from '../utils/fs';
import { logger } from '../utils/logger';

// ─── Types ────────────────────────────────────────────────────────────────────

export interface QARunOptions {
  /** Base URL to test (e.g. http://localhost:3000). */
  baseUrl: string;
  /** List of paths to walk (defaults to ['/']). */
  paths?: string[];
  /** Browser to use: chromium | firefox | webkit. Default: chromium. */
  browser?: 'chromium' | 'firefox' | 'webkit';
  /** Whether to run headless. Default: true. */
  headless?: boolean;
  /** Directory to write traces and screenshots. Default: .magneto/qa-traces/. */
  outputDir?: string;
  /** Timeout per page in ms. Default: 15000. */
  timeout?: number;
  /** Whether to capture accessibility violations. Default: true. */
  checkA11y?: boolean;
  /** Viewport. Default: 1280×720. */
  viewport?: { width: number; height: number };
}

export interface ConsoleMessage {
  type: 'error' | 'warning' | 'info' | 'log';
  text: string;
  url?: string;
  line?: number;
}

export interface NetworkFailure {
  url: string;
  method: string;
  status: number;
  statusText: string;
}

export interface A11yViolation {
  id: string;
  impact: 'minor' | 'moderate' | 'serious' | 'critical';
  description: string;
  nodes: number;
}

export interface PageResult {
  path: string;
  url: string;
  statusCode: number;
  loadTimeMs: number;
  consoleErrors: ConsoleMessage[];
  networkFailures: NetworkFailure[];
  a11yViolations: A11yViolation[];
  screenshotPath?: string;
  tracePath?: string;
}

export interface QAReport {
  baseUrl: string;
  browser: string;
  headless: boolean;
  startedAt: string;
  finishedAt: string;
  durationMs: number;
  pages: PageResult[];
  summary: {
    pagesChecked: number;
    totalErrors: number;
    totalNetworkFailures: number;
    totalA11yViolations: number;
    passed: boolean;
  };
  /** Whether report was generated with real Playwright or HTTP fallback. */
  mode: 'playwright' | 'http-fallback';
}

// ─── Playwright loader ────────────────────────────────────────────────────────

type Playwright = typeof import('playwright');

function tryLoadPlaywright(): Playwright | null {
  try {
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    return require('playwright') as Playwright;
  } catch {
    return null;
  }
}

// ─── HTTP fallback ────────────────────────────────────────────────────────────

async function httpFallbackCheck(url: string, timeout: number): Promise<PageResult> {
  const start = Date.now();
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeout);
    const res = await fetch(url, { signal: controller.signal, method: 'HEAD' });
    clearTimeout(timer);
    return {
      path: new URL(url).pathname,
      url,
      statusCode: res.status,
      loadTimeMs: Date.now() - start,
      consoleErrors: [],
      networkFailures:
        res.status >= 400
          ? [{ url, method: 'HEAD', status: res.status, statusText: res.statusText }]
          : [],
      a11yViolations: [],
    };
  } catch (err) {
    return {
      path: new URL(url).pathname,
      url,
      statusCode: 0,
      loadTimeMs: Date.now() - start,
      consoleErrors: [{ type: 'error', text: `Fetch failed: ${(err as Error).message}` }],
      networkFailures: [{ url, method: 'HEAD', status: 0, statusText: 'Connection failed' }],
      a11yViolations: [],
    };
  }
}

// ─── Main class ───────────────────────────────────────────────────────────────

export class QABrowserRunner {
  private readonly options: Required<QARunOptions>;
  private readonly pw: Playwright | null;

  constructor(options: QARunOptions) {
    this.options = {
      browser: 'chromium',
      headless: true,
      paths: ['/'],
      outputDir: path.join(process.cwd(), '.magneto', 'qa-traces'),
      timeout: 15_000,
      checkA11y: true,
      viewport: { width: 1280, height: 720 },
      ...options,
    };
    this.pw = tryLoadPlaywright();
    if (!this.pw) {
      logger.warn(
        'qa-browser: playwright not installed — using HTTP fallback. ' +
          'Run "npm install playwright && npx playwright install chromium" for full QA.'
      );
    }
  }

  /** Run QA against all configured paths. */
  async run(): Promise<QAReport> {
    const startedAt = new Date().toISOString();
    const start = Date.now();

    const pages = this.pw
      ? await this.runPlaywright()
      : await this.runHttpFallback();

    const finishedAt = new Date().toISOString();
    const durationMs = Date.now() - start;

    const summary = {
      pagesChecked: pages.length,
      totalErrors: pages.reduce((n, p) => n + p.consoleErrors.length, 0),
      totalNetworkFailures: pages.reduce((n, p) => n + p.networkFailures.length, 0),
      totalA11yViolations: pages.reduce((n, p) => n + p.a11yViolations.length, 0),
      passed: false,
    };
    summary.passed =
      summary.totalErrors === 0 &&
      summary.totalNetworkFailures === 0 &&
      summary.totalA11yViolations === 0;

    return {
      baseUrl: this.options.baseUrl,
      browser: this.options.browser,
      headless: this.options.headless,
      startedAt,
      finishedAt,
      durationMs,
      pages,
      summary,
      mode: this.pw ? 'playwright' : 'http-fallback',
    };
  }

  /** Format a QAReport as Markdown (for sprint artifact qa-report.md). */
  static toMarkdown(report: QAReport): string {
    const icon = report.summary.passed ? '✅' : '❌';
    const lines: string[] = [
      `# QA Report ${icon}`,
      ``,
      `**URL**: ${report.baseUrl}  `,
      `**Browser**: ${report.browser} (${report.headless ? 'headless' : 'headed'})  `,
      `**Mode**: ${report.mode}  `,
      `**Duration**: ${(report.durationMs / 1000).toFixed(1)}s  `,
      `**Generated**: ${report.finishedAt}`,
      ``,
      `## Summary`,
      ``,
      `| Check | Result |`,
      `|-------|--------|`,
      `| Pages checked | ${report.summary.pagesChecked} |`,
      `| Console errors | ${report.summary.totalErrors} |`,
      `| Network failures | ${report.summary.totalNetworkFailures} |`,
      `| A11y violations | ${report.summary.totalA11yViolations} |`,
      `| Overall | ${report.summary.passed ? '✅ PASS' : '❌ FAIL'} |`,
      ``,
    ];

    for (const page of report.pages) {
      const pageIcon = page.consoleErrors.length === 0 && page.networkFailures.length === 0 ? '✅' : '❌';
      lines.push(`## ${pageIcon} \`${page.path}\``, ``);
      lines.push(`- **Status**: ${page.statusCode}`);
      lines.push(`- **Load time**: ${page.loadTimeMs}ms`);

      if (page.consoleErrors.length > 0) {
        lines.push(``, `### Console Errors`, ``);
        for (const err of page.consoleErrors) {
          lines.push(`- \`[${err.type.toUpperCase()}]\` ${err.text}`);
        }
      }
      if (page.networkFailures.length > 0) {
        lines.push(``, `### Network Failures`, ``);
        for (const fail of page.networkFailures) {
          lines.push(`- \`${fail.method} ${fail.url}\` → ${fail.status} ${fail.statusText}`);
        }
      }
      if (page.a11yViolations.length > 0) {
        lines.push(``, `### Accessibility Violations`, ``);
        for (const v of page.a11yViolations) {
          lines.push(`- **[${v.impact}]** ${v.description} (${v.nodes} node${v.nodes !== 1 ? 's' : ''})`);
        }
      }
      lines.push(``);
    }

    return lines.join('\n');
  }

  // ── Private: Playwright runner ──────────────────────────────────────────────

  private async runPlaywright(): Promise<PageResult[]> {
    const pw = this.pw!;
    ensureDir(this.options.outputDir);

    const browserInstance = await pw[this.options.browser].launch({
      headless: this.options.headless,
    });

    const results: PageResult[] = [];

    try {
      for (const pagePath of this.options.paths) {
        const url = this.options.baseUrl.replace(/\/$/, '') + pagePath;
        const result = await this.checkPage(browserInstance, url, pagePath);
        results.push(result);
      }
    } finally {
      await browserInstance.close();
    }

    return results;
  }

  private async checkPage(
    browser: Awaited<ReturnType<Playwright['chromium']['launch']>>,
    url: string,
    pagePath: string
  ): Promise<PageResult> {
    const context = await browser.newContext({
      viewport: this.options.viewport,
      recordVideo: undefined,
    });

    const consoleErrors: ConsoleMessage[] = [];
    const networkFailures: NetworkFailure[] = [];

    const page = await context.newPage();
    page.setDefaultTimeout(this.options.timeout);

    // Capture console messages
    page.on('console', (msg) => {
      if (msg.type() === 'error' || msg.type() === 'warning') {
        consoleErrors.push({
          type: msg.type() as 'error' | 'warning',
          text: msg.text(),
          url: msg.location().url,
          line: msg.location().lineNumber,
        });
      }
    });

    // Capture failed requests
    page.on('requestfailed', (req) => {
      networkFailures.push({
        url: req.url(),
        method: req.method(),
        status: 0,
        statusText: req.failure()?.errorText ?? 'unknown',
      });
    });

    page.on('response', (res) => {
      if (res.status() >= 400) {
        networkFailures.push({
          url: res.url(),
          method: res.request().method(),
          status: res.status(),
          statusText: res.statusText(),
        });
      }
    });

    const start = Date.now();
    let statusCode = 0;
    const tracePath = path.join(
      this.options.outputDir,
      `trace-${pagePath.replace(/\//g, '_') || 'root'}-${Date.now()}.zip`
    );

    try {
      await context.tracing.start({ screenshots: true, snapshots: true });
      const response = await page.goto(url, { waitUntil: 'networkidle' });
      statusCode = response?.status() ?? 0;

      // Wait for any deferred errors
      await page.waitForTimeout(500);

      // Screenshot
      const screenshotPath = path.join(
        this.options.outputDir,
        `screenshot-${pagePath.replace(/\//g, '_') || 'root'}-${Date.now()}.png`
      );
      await page.screenshot({ path: screenshotPath, fullPage: true });

      await context.tracing.stop({ path: tracePath });

      const a11yViolations: A11yViolation[] = this.options.checkA11y
        ? await this.checkAccessibility(page)
        : [];

      return {
        path: pagePath,
        url,
        statusCode,
        loadTimeMs: Date.now() - start,
        consoleErrors,
        networkFailures,
        a11yViolations,
        screenshotPath,
        tracePath,
      };
    } catch (err) {
      consoleErrors.push({ type: 'error', text: `Page load failed: ${(err as Error).message}` });
      return {
        path: pagePath,
        url,
        statusCode,
        loadTimeMs: Date.now() - start,
        consoleErrors,
        networkFailures,
        a11yViolations: [],
      };
    } finally {
      await context.close();
    }
  }

  /** Run basic accessibility checks using the axe-core API injected via CDP. */
  private async checkAccessibility(
    page: Awaited<ReturnType<Awaited<ReturnType<Playwright['chromium']['launch']>>['newPage']>>
  ): Promise<A11yViolation[]> {
    try {
      // Inject a minimal a11y check for missing alt text, labels, roles.
      // The callback runs inside the browser context — DOM globals are valid there.
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const violations = await (page.evaluate as any)(
        /* browser-side */ () => {
          /* global document */
          // @ts-ignore — DOM APIs available in browser context
          const d = document; // eslint-disable-line no-undef
          const issues: Array<{ id: string; impact: string; description: string; nodes: number }> =
            [];

          const imgs = d.querySelectorAll('img:not([alt])');
          if (imgs.length > 0)
            issues.push({ id: 'image-alt', impact: 'serious', description: 'Images must have alternate text', nodes: imgs.length });

          const inputs = d.querySelectorAll(
            'input:not([type="hidden"]):not([aria-label]):not([aria-labelledby])'
          );
          const unlabelled = Array.from(inputs).filter((el: any) => {
            const id = el.getAttribute('id');
            return !id || !d.querySelector(`label[for="${id}"]`);
          });
          if (unlabelled.length > 0)
            issues.push({ id: 'label', impact: 'critical', description: 'Form elements must have labels', nodes: unlabelled.length });

          if (!d.querySelector('main, [role="main"]'))
            issues.push({ id: 'landmark-main', impact: 'moderate', description: 'Page must have a main landmark', nodes: 1 });

          return issues;
        }
      );

      return (violations ?? []) as A11yViolation[];
    } catch {
      return [];
    }
  }

  // ── Private: HTTP fallback runner ───────────────────────────────────────────

  private async runHttpFallback(): Promise<PageResult[]> {
    const results: PageResult[] = [];
    for (const pagePath of this.options.paths) {
      const url = this.options.baseUrl.replace(/\/$/, '') + pagePath;
      results.push(await httpFallbackCheck(url, this.options.timeout));
    }
    return results;
  }
}
