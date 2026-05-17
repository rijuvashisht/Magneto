# Paperclip Plugin for Magneto AI

## Description

Integrates Magneto AI's 24 power skills into the Paperclip agent orchestration platform. This plugin exposes all Magneto skills as Paperclip tools, enabling agents to:

- Perform structured reasoning with `/think`
- Review code with graph-aware analysis using `/review`
- Ship releases safely with `/ship`
- Maintain tamper-evident audit trails via `/audit`
- And 20 more specialized skills

## Capabilities

- **Tools**: Registers 24 Magneto skills as Paperclip tools
- **Events**: Emits Magneto audit events to Paperclip's event bus
- **Activity**: Syncs tamper-evident audit log to Paperclip Activity for governance

## Configuration

```yaml
plugins:
  - name: '@magneto/paperclip-plugin'
    config:
      magnetoPath: 'magneto'        # CLI path
      defaultSprintId: 's-202605'   # Default sprint
      syncAudit: true               # Enable audit sync
      auditSyncIntervalMs: 30000    # Sync interval
      companyId: 'my-company'        # Company ID
      verbose: false                # Debug logging
```

## Tools Provided

### Reasoning
- `magneto.think` - Structured problem solving
- `magneto.plan` - Strategic planning

### Analysis
- `magneto.review` - Graph-aware code review
- `magneto.trace` - Coverage analysis
- `magneto.drift` - Spec drift detection
- `magneto.codex.*` - Cross-model review

### Operations
- `magneto.ship` - Release automation
- `magneto.guard` - Safety controls
- `magneto.audit` - Audit log
- `magneto.retro` - Retrospectives

## Usage

Agents invoke Magneto tools like any other Paperclip tool:

```yaml
heartbeat:
  on_issue_assigned:
    - action: invoke
      tool: magneto.review
      args:
        sprint: '{{issue.sprintId}}'
```

## Audit Integration

Magneto's hash-chained audit log automatically syncs to Paperclip Activity:

```json
{
  "actor": "agent-123",
  "action": "magneto.review.completed",
  "payload": { "seq": 42, "hash": "sha256:..." }
}
```

This enables governance, budget tracking, and retrospectives from real data.

## Requirements

- Paperclip Server >= 0.1.0
- Magneto CLI >= 0.30.0 (globally installed)

## License

MIT
