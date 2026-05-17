# Magneto + Token-Optimizer Integration Skill

## Overview
Integrates Token-Optimizer's zero-context token optimization with Magneto's agent orchestration for maximum efficiency.

## Commands

### `/token-optimize`
Run comprehensive token optimization analysis
```bash
token-optimizer analyze --session $SESSION_ID
```

### `/token-doctor`
Diagnose context waste and quality issues
```bash
token-optimizer doctor --verbose
```

### `/token-dashboard`
Open real-time optimization dashboard
```bash
token-optimizer dashboard --port 8080
```

### `/magneto-optimize`
Combined Magneto + Token-Optimizer optimization
```bash
magneto run --token-optimizer --compress-all
```

## Integration Points

### Pre-Task Hooks
- Scan for structural waste (stale MEMORY.md, unused skills)
- Optimize context before agent execution
- Set quality baseline for session

### Runtime Hooks
- Compress command output in real-time
- Detect and prevent context loops
- Apply delta mode for incremental changes

### Post-Task Hooks
- Analyze quality degradation
- Calculate cost savings
- Update optimization metrics

## Usage Examples

### Before starting a task
```
User: Implement user authentication
Assistant: I'll run Token-Optimizer first to ensure maximum efficiency.

[Runs token-optimizer pre-scan]
✓ Detected 45KB structural waste
✓ Cleaned 12 stale MEMORY.md entries  
✓ Optimized skill loading order
Estimated savings: 23% tokens

Now proceeding with Magneto task planning...
```

### During agent execution
```
[Runtime compression active]
✓ Delta mode: 67% reduction in file updates
✓ Bash compression: 89% reduction in command output
✓ Loop detection: Prevented 3 redundant context cycles
Current session quality: 97.2%
```

### After task completion
```
Token Optimization Summary:
📊 Tokens saved: 342,150 (89% reduction)
💰 Cost saved: $18.47
📈 Quality maintained: 96.8% (2.4% degradation)
⚡ Session efficiency: A+ grade
```

## Configuration
```json
{
  "tokenOptimizer": {
    "enabled": true,
    "preScan": true,
    "runtimeCompression": true,
    "qualityTracking": true,
    "features": {
      "deltaMode": true,
      "loopDetection": true,
      "bashCompression": true,
      "structureMap": true
    }
  }
}
```

## Best Practices
1. Always run pre-scan before complex tasks
2. Monitor quality score during long sessions
3. Use dashboard for real-time visibility
4. Review savings report after each task
5. Adjust compression levels based on quality impact

## Troubleshooting
- **High degradation**: Disable aggressive compression features
- **Missing savings**: Check for structural waste with doctor command
- **Performance issues**: Reduce dashboard refresh rate
