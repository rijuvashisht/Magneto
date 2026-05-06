import React from 'react';
import Link from 'next/link';

export default function AgentsPage() {
  const skills = [
    {
      name: 'security-audit',
      cost: 'Low',
      mode: '⚡ Parallel',
      description: 'Reviews code for security vulnerabilities',
      focus: ['Injection flaws', 'Auth issues', 'Data exposure', 'Secrets detection']
    },
    {
      name: 'performance-analysis',
      cost: 'Low',
      mode: '⚡ Parallel',
      description: 'Analyzes code for performance bottlenecks',
      focus: ['N+1 queries', 'Inefficient loops', 'Memory leaks', 'Async bottlenecks']
    },
    {
      name: 'api-designer',
      cost: 'Medium',
      mode: '🔒 Synchronous',
      description: 'Designs REST/GraphQL API specifications',
      focus: ['Endpoint design', 'Schemas', 'Error handling', 'Documentation']
    },
    {
      name: 'test-coverage',
      cost: 'Low',
      mode: '⚡ Parallel',
      description: 'Analyzes test coverage and suggests improvements',
      focus: ['Unit tests', 'Integration tests', 'Edge cases', 'Missing coverage']
    },
    {
      name: 'architecture-reviewer',
      cost: 'High',
      mode: '🔒 Synchronous',
      description: 'Reviews overall system architecture',
      focus: ['System design', 'Scalability', 'Maintainability', 'Best practices']
    }
  ];

  const agentTypes = [
    { type: 'research', model: 'claude-haiku', mode: '⚡ Parallel', cost: '$0.25/M tokens' },
    { type: 'planner', model: 'claude-sonnet', mode: '🔒 Synchronous', cost: '$3.00/M tokens' },
    { type: 'architect', model: 'claude-opus', mode: '🔒 Synchronous', cost: '$15.00/M tokens' },
    { type: 'reviewer', model: 'claude-haiku', mode: '⚡ Parallel', cost: '$0.25/M tokens' },
    { type: 'verifier', model: 'claude-sonnet', mode: '⚡ Parallel', cost: '$3.00/M tokens' }
  ];

  return (
    <main className="min-h-screen bg-gradient-to-b from-gray-900 to-gray-800 text-white p-8">
      <div className="max-w-6xl mx-auto">
        {/* Header */}
        <div className="mb-12">
          <Link href="/" className="text-blue-400 hover:text-blue-300 mb-4 inline-block">
            ← Back to Home
          </Link>
          <h1 className="text-5xl font-bold mb-4">
            🤖 Magneto Multi-Agent System
          </h1>
          <p className="text-xl text-gray-300">
            Cost-effective, parallel AI agent orchestration for software development
          </p>
        </div>

        {/* Key Stats */}
        <div className="grid grid-cols-3 gap-6 mb-12">
          <div className="bg-gray-800 rounded-lg p-6 border border-gray-700">
            <div className="text-4xl mb-2">💰</div>
            <div className="text-3xl font-bold text-green-400">70%</div>
            <div className="text-gray-300">Cost Savings</div>
            <p className="text-sm text-gray-400 mt-2">Using cheap models for research/review</p>
          </div>
          <div className="bg-gray-800 rounded-lg p-6 border border-gray-700">
            <div className="text-4xl mb-2">⚡</div>
            <div className="text-3xl font-bold text-yellow-400">5x</div>
            <div className="text-gray-300">Faster Execution</div>
            <p className="text-sm text-gray-400 mt-2">Parallel agent processing</p>
          </div>
          <div className="bg-gray-800 rounded-lg p-6 border border-gray-700">
            <div className="text-4xl mb-2">🎯</div>
            <div className="text-3xl font-bold text-blue-400">5+</div>
            <div className="text-gray-300">Pre-built Skills</div>
            <p className="text-sm text-gray-400 mt-2">Security, performance, API design</p>
          </div>
        </div>

        {/* Agent Types with Cost Hierarchy */}
        <section className="mb-12">
          <h2 className="text-3xl font-bold mb-6">Agent Types & Cost Hierarchy</h2>
          <div className="bg-gray-800 rounded-lg overflow-hidden border border-gray-700">
            <table className="w-full">
              <thead className="bg-gray-700">
                <tr>
                  <th className="px-6 py-4 text-left">Agent Type</th>
                  <th className="px-6 py-4 text-left">Default Model</th>
                  <th className="px-6 py-4 text-left">Execution Mode</th>
                  <th className="px-6 py-4 text-left">Cost</th>
                </tr>
              </thead>
              <tbody>
                {agentTypes.map((agent, index) => (
                  <tr key={agent.type} className={index % 2 === 0 ? 'bg-gray-800' : 'bg-gray-750'}>
                    <td className="px-6 py-4 capitalize font-semibold">{agent.type}</td>
                    <td className="px-6 py-4 text-gray-300">{agent.model}</td>
                    <td className="px-6 py-4">{agent.mode}</td>
                    <td className="px-6 py-4 text-green-400">{agent.cost}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="mt-4 text-gray-400 text-sm">
            💡 Smart model selection: Research uses cheap Haiku, architecture uses expensive Opus
          </p>
        </section>

        {/* Built-in Skills */}
        <section className="mb-12">
          <h2 className="text-3xl font-bold mb-6">🛠️ Built-in Agent Skills</h2>
          <div className="grid gap-4">
            {skills.map((skill) => (
              <div key={skill.name} className="bg-gray-800 rounded-lg p-6 border border-gray-700 hover:border-blue-500 transition-colors">
                <div className="flex items-start justify-between mb-4">
                  <div>
                    <h3 className="text-xl font-semibold capitalize">{skill.name.replace('-', ' ')}</h3>
                    <p className="text-gray-400 mt-1">{skill.description}</p>
                  </div>
                  <div className="flex gap-2">
                    <span className={`px-3 py-1 rounded-full text-sm ${
                      skill.cost === 'Low' ? 'bg-green-900 text-green-300' :
                      skill.cost === 'Medium' ? 'bg-yellow-900 text-yellow-300' :
                      'bg-red-900 text-red-300'
                    }`}>
                      {skill.cost} Cost
                    </span>
                    <span className="px-3 py-1 rounded-full text-sm bg-blue-900 text-blue-300">
                      {skill.mode}
                    </span>
                  </div>
                </div>
                <div className="flex flex-wrap gap-2">
                  {skill.focus.map((item) => (
                    <span key={item} className="px-2 py-1 bg-gray-700 rounded text-sm text-gray-300">
                      {item}
                    </span>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* CLI Examples */}
        <section className="mb-12">
          <h2 className="text-3xl font-bold mb-6">📋 CLI Commands</h2>
          <div className="bg-gray-900 rounded-lg p-6 border border-gray-700 font-mono text-sm">
            <div className="mb-4">
              <span className="text-green-400">$</span> <span className="text-blue-300">magneto team init</span> <span className="text-yellow-300">"Implement OAuth"</span> --workflow hybrid --budget <span className="text-purple-300">10.00</span>
            </div>
            <div className="mb-4">
              <span className="text-green-400">$</span> <span className="text-blue-300">magneto team spawn</span> --team team-abc123 --type research --name <span className="text-yellow-300">"auth-research"</span>
            </div>
            <div className="mb-4">
              <span className="text-green-400">$</span> <span className="text-blue-300">magneto team spawn</span> --team team-abc123 --skill security-audit --target <span className="text-yellow-300">"src/auth/"</span> --parallel
            </div>
            <div className="mb-4">
              <span className="text-green-400">$</span> <span className="text-blue-300">magneto team cost-report</span> team-abc123
            </div>
            <div>
              <span className="text-green-400">$</span> <span className="text-blue-300">magneto team skill list</span>
            </div>
          </div>
        </section>

        {/* Multi-Agent Workflow */}
        <section className="mb-12">
          <h2 className="text-3xl font-bold mb-6">🔄 Multi-Agent Workflow Example</h2>
          <div className="bg-gray-800 rounded-lg p-6 border border-gray-700">
            <div className="flex items-center justify-between mb-8">
              <div className="text-center">
                <div className="text-4xl mb-2">🔍</div>
                <div className="font-semibold">Research Agent</div>
                <div className="text-sm text-gray-400">Haiku - Parallel</div>
              </div>
              <div className="text-2xl text-gray-500">→</div>
              <div className="text-center">
                <div className="text-4xl mb-2">📝</div>
                <div className="font-semibold">Planner Agent</div>
                <div className="text-sm text-gray-400">Sonnet - Sync</div>
              </div>
              <div className="text-2xl text-gray-500">→</div>
              <div className="text-center">
                <div className="text-4xl mb-2">✅</div>
                <div className="font-semibold">Reviewer Agent</div>
                <div className="text-sm text-gray-400">Haiku - Parallel</div>
              </div>
            </div>
            <p className="text-gray-300 text-center">
              Research agents run in parallel, planner consolidates findings, reviewers verify in parallel.
              <br />
              <span className="text-green-400">70% cheaper</span> than using expensive models for everything.
            </p>
          </div>
        </section>

        {/* Advanced Features */}
        <section className="mb-12">
          <h2 className="text-3xl font-bold mb-6">✨ Advanced Features</h2>
          <div className="grid grid-cols-2 gap-4">
            <div className="bg-gray-800 rounded-lg p-4 border border-gray-700">
              <h3 className="font-semibold text-lg mb-2">🔒 Worktree Isolation</h3>
              <p className="text-gray-400 text-sm">Each agent gets isolated git worktree or directory. No conflicts between agents.</p>
            </div>
            <div className="bg-gray-800 rounded-lg p-4 border border-gray-700">
              <h3 className="font-semibold text-lg mb-2">💾 Research Caching</h3>
              <p className="text-gray-400 text-sm">Cache expensive research results. Reuse across agents. Track savings.</p>
            </div>
            <div className="bg-gray-800 rounded-lg p-4 border border-gray-700">
              <h3 className="font-semibold text-lg mb-2">📍 Checkpoint System</h3>
              <p className="text-gray-400 text-sm">Save agent state mid-execution. Resume from checkpoints on failure.</p>
            </div>
            <div className="bg-gray-800 rounded-lg p-4 border border-gray-700">
              <h3 className="font-semibold text-lg mb-2">🔌 LLM Adapters</h3>
              <p className="text-gray-400 text-sm">Works with Copilot, Claude, Windsurf, Cursor, or generic OpenAI.</p>
            </div>
          </div>
        </section>

        {/* Footer */}
        <footer className="text-center text-gray-500 pt-8 border-t border-gray-700">
          <p>Built with Magneto AI Multi-Agent Orchestration</p>
          <p className="text-sm mt-2">Smart defaults · Cost optimization · Parallel execution</p>
        </footer>
      </div>
    </main>
  );
}
