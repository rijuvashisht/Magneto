This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://nextjs.org/docs/app/api-reference/cli/create-next-app).

## Getting Started

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Features

This project showcases Magneto AI's multi-agent orchestration capabilities:

### 🤖 Multi-Agent System
- **LLM Environment Detection** - Auto-detects VS Code/Copilot, Cursor, Windsurf, Claude Code
- **Cost-Effective Model Selection** - Smart tiering (Haiku for research, Opus for architecture)
- **Pre-built Skills** - Security audit, performance analysis, API design, test coverage
- **Parallel & Synchronous Execution** - Research runs in parallel, planning runs sequentially
- **Worktree Isolation** - Each agent gets isolated git worktree or directory

### 💰 Cost Optimization
- **70% Cost Savings** - Using cheap models for research/review tasks
- **Research Caching** - Avoid redundant expensive LLM calls
- **Budget Tracking** - Per-team cost monitoring with warnings

### 🛠️ Built-in Agent Skills
| Skill | Cost | Mode | Purpose |
|-------|------|------|---------|
| security-audit | Low | Parallel | Find vulnerabilities |
| performance-analysis | Low | Parallel | Identify bottlenecks |
| api-designer | Medium | Sync | Design API specs |
| test-coverage | Low | Parallel | Analyze test gaps |
| architecture-reviewer | High | Sync | System design review |

### 📋 CLI Commands
```bash
# Initialize a team
magneto team init "Implement feature X" --workflow hybrid --budget 10.00

# Spawn agents with smart defaults
magneto team spawn --team <id> --type research --name "explore-codebase"
magneto team spawn --team <id> --skill security-audit --target "src/auth/"

# Monitor costs
magneto team cost-report <team-id>
```

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.
