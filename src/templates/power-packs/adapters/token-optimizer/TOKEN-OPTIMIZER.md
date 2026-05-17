# Magneto AI + Token-Optimizer Integration

This project uses **Magneto AI** with **Token-Optimizer** for maximum token efficiency and cost optimization.

## Quick Commands

| Command | Description |
|---------|-------------|
| `token-optimizer` | Run full token optimization analysis |
| `token-optimizer doctor` | Check for context waste and quality issues |
| `token-optimizer dashboard` | Open real-time optimization dashboard |
| `token-optimizer savings` | View cost savings and compression metrics |
| `magneto optimize` | Run Magneto + Token-Optimizer combined optimization |

## Integration Benefits

**Zero-Context Optimization**
- Token-Optimizer runs externally, consuming 0 tokens
- Pre-execution scanning detects structural waste (75-85% of context bloat)
- Post-execution analysis tracks quality degradation

**Combined Power**
- **Magneto**: File ranking, structural compression, agent orchestration
- **Token-Optimizer**: Runtime compression, quality scoring, waste detection
- **Result**: Up to 90% token reduction with maintained context quality

## Usage Workflow

### 1. Pre-Task Optimization
```bash
# Scan for structural waste before starting
token-optimizer pre-scan --task "implement auth flow"

# Magneto ranks and compresses files
magneto plan tasks/auth-flow.md --optimize
```

### 2. During Execution
```bash
# Real-time compression as agents work
magneto run --token-optimizer --compress-runtime
```

### 3. Post-Task Analysis
```bash
# Quality and cost analysis
token-optimizer post-analyze --session $(magneto session-id)

# Combined metrics dashboard
magneto metrics --token-optimizer
```

## Key Features

### Structural Waste Detection
- **Stale MEMORY.md entries**: Detects orphaned memory files
- **Unused skills**: Identifies skills that consume context but aren't used
- **Bloated configs**: Flags oversized configuration files
- **Dead MCP servers**: Finds inactive MCP connections

### Runtime Compression
- **30+ command families**: git, pytest, lint, logs, docker, etc.
- **Bash output compression**: Lossy compression for verbose command output
- **Loop detection**: Prevents repetitive context patterns
- **Delta mode**: Only send changes, not full content

### Quality Tracking
- **Degradation bands**: Monitors AI performance as context compresses
- **Attention scoring**: Tracks which context elements are actually used
- **Session continuity**: Maintains context across compaction events

## Installation

1. **Install Token-Optimizer**:
   ```bash
   # Claude Code / Codex
   pip install token-optimizer
   
   # OpenClaw
   npm install -g @openclaw/token-optimizer
   ```

2. **Enable in Magneto**:
   ```bash
   magneto adapter install token-optimizer
   magneto config set token-optimizer.enabled true
   ```

## Configuration

```json
{
  "token-optimizer": {
    "enabled": true,
    "preScan": true,
    "postAnalysis": true,
    "runtimeCompression": true,
    "qualityTracking": true,
    "features": {
      "qualityNudges": true,
      "loopDetection": true,
      "deltaMode": true,
      "structureMap": true,
      "bashCompression": true
    }
  }
}
```

## Metrics Dashboard

The combined dashboard shows:
- **Token usage**: Before/after optimization
- **Cost savings**: Real-time USD savings
- **Quality score**: AI performance degradation tracking
- **Waste breakdown**: Structural vs runtime waste percentages
- **Session trends**: Multi-session optimization patterns

## Example Output

```
Token Optimization Report
========================
Session: magneto-session-42
Duration: 23 minutes

📊 Token Savings:
  Original: 847,320 tokens
  Optimized: 94,820 tokens
  Savings: 88.8% ($12.71 saved)

🔍 Waste Detection:
  Structural: 612,450 tokens (72.3%)
  Runtime: 140,050 tokens (16.5%)
  
⚡ Active Compression:
  Delta Mode: 45,200 tokens saved
  Loop Detection: 12,300 tokens saved
  Bash Compression: 8,900 tokens saved

📈 Quality Impact:
  Pre-compression: 98.5% quality
  Post-compression: 96.2% quality
  Degradation: 2.3% (within acceptable range)
```

## Advanced Features

### Coach Mode
Get real-time optimization suggestions:
```bash
token-optimizer coach --while-running
```

### Fleet Auditor
Analyze optimization across multiple projects:
```bash
token-optimizer fleet-audit --projects ./projects/*
```

### Custom Hooks
Create custom optimization hooks:
```javascript
// .magneto/hooks/token-optimizer.js
module.exports = {
  preTask: async (task) => {
    // Custom pre-task optimization
  },
  postTask: async (results) => {
    // Custom post-task analysis
  }
};
```

## Troubleshooting

**Token-Optimizer not found**:
```bash
# Install Token-Optimizer
pip install token-optimizer

# Or check PATH
which token-optimizer
```

**High quality degradation**:
```bash
# Check what's being compressed
token-optimizer doctor --verbose

# Disable aggressive features
token-optimizer v5 disable aggressive-compression
```

**Integration issues**:
```bash
# Reset adapter
magneto adapter reset token-optimizer

# Check logs
magneto logs --component token-optimizer
```

## Documentation

- Token-Optimizer: https://github.com/alexgreensh/token-optimizer
- Magneto AI: https://github.com/rijuvashisht/Magneto
- Combined Metrics: See `.magneto/cache/token-optimizer-metrics.json`

---

*This integration provides the best of both worlds: Magneto's intelligent agent orchestration with Token-Optimizer's ruthless efficiency.*
