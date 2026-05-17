# Hierarchical Agent Governance with Magneto

This document explains how to set up multi-level governance for Paperclip agent teams using Magneto as the compliance and safety layer.

## The Problem

In a typical AI agent organization:
- **CEO Agent** makes strategic decisions but needs visibility into sub-agent actions
- **Architect Agent** designs systems but needs to enforce patterns on dev teams  
- **Backend/Frontend/Test Agents** do the work but shouldn't have unlimited autonomy
- **Security Agent** needs to review before anything ships
- **DevOps Agent** can deploy but only with proper approvals

Without governance:
- Any agent could invoke `magneto ship` and break production
- No separation of duties (SOC2 violation)
- No audit trail of who approved what
- No spending controls per agent

## The Solution

Magneto's `AgentGovernance` class provides **role-based hierarchical governance**:

```
┌─────────────────────────────────────────────────────────────────────┐
│                        CEO AGENT                                    │
│  • Full permissions (can do anything)                              │
│  • Can approve for all agents                                      │
│  • Monthly budget: $10K tokens                                     │
│  • Can delegate authority down the chain                           │
└─────────────────────────────────────────────────────────────────────┘
                              │
                              ▼ delegates to
┌─────────────────────────────────────────────────────────────────────┐
│                     ARCHITECT AGENT                                 │
│  • Technical design authority                                      │
│  • Can approve for: backend, frontend, tester                      │
│  • Cannot ship to production (SOC2)                                │
│  • Must review before commit                                       │
└─────────────────────────────────────────────────────────────────────┘
                              │
              ┌───────────────┼───────────────┐
              ▼               ▼               ▼
┌─────────────────┐ ┌─────────────────┐ ┌─────────────────┐
│  BACKEND AGENT  │ │ FRONTEND AGENT  │ │  TESTER AGENT   │
│                 │ │                 │ │                 │
│ • Cannot ship   │ │ • Cannot ship   │ │ • Can audit     │
│ • Architect     │ │ • Architect     │ │ • Independent   │
│   approves    │ │   approves      │ │   verification  │
└─────────────────┘ └─────────────────┘ └─────────────────┘

┌─────────────────────────────────────────────────────────────────────┐
│                    SECURITY AGENT (cross-cutting)                   │
│  • Reviews all code before ship                                    │
│  • Can set guard/freeze                                            │
│  • Can approve security ops for DevOps                             │
└─────────────────────────────────────────────────────────────────────┘

┌─────────────────────────────────────────────────────────────────────┐
│                     DEVOPS AGENT (shipping)                         │
│  • Only role that can invoke `magneto ship`                        │
│  • But only when delegated by CEO                                  │
│  • Requires security approval first                                │
└─────────────────────────────────────────────────────────────────────┘
```

## How It Works

### 1. Role-Based Permissions

Each agent is assigned a role with specific allowed/blocked skills:

```typescript
// Backend agent permissions
{
  role: 'backend',
  blockedSkills: [
    'magneto.ship',              // SOC2: Devs can't ship
    'magneto.guard',             // Security only
    'magneto.plan-ceo-review'     // CEO only
  ],
  requiredSkills: ['magneto.review']  // Must self-review
}
```

### 2. Approval Chains

When an agent invokes a restricted skill:

```
Backend Agent tries: magneto.ship
        ↓
AgentGovernance.check(): BLOCKED
        ↓
Error: "Skill magneto.ship is blocked for backend agents"
        ↓
Backend Agent must:
  1. Complete work
  2. Run magneto.review (self-review)
  3. Request approval from Architect
  4. Architect delegates to DevOps
  5. DevOps invokes magneto.ship (with CEO delegation)
```

### 3. Delegation

CEO can delegate specific authority:

```yaml
# CEO delegates shipping authority to DevOps for one sprint
type: delegate
to: devops-agent
scope: ['magneto.ship']
limits:
  max_spending: 1000
  max_risk: high
expires_at: '2026-06-01T00:00:00Z'
```

### 4. Compliance Policies

Built-in policies enforce enterprise rules:

```typescript
// SOC2: Separation of duties
{
  id: 'soc2-separation-of-duties',
  appliesTo: ['backend', 'frontend'],
  check: (skillId) => skillId !== 'magneto.ship',
  violationAction: 'block'
}

// Security review required
{
  id: 'security-review-required',
  appliesTo: ['devops'],
  check: (skillId, args) => {
    // Verify security.review.completed exists in audit log
    return hasRecentSecurityReview();
  },
  violationAction: 'escalate'  // Escalate to CEO
}
```

## Paperclip Configuration

See `examples/company-with-governance.yaml` for a complete setup:

```yaml
agents:
  # CEO has full authority
  - id: ceo-agent
    governance:
      role: ceo
      can_approve_for: ['architect-agent', 'devops-agent', ...]
      blocked_skills: []  # Can do anything

  # Architect governs dev teams
  - id: architect-agent
    governance:
      role: architect
      can_approve_for: ['backend-agent', 'frontend-agent', 'tester-agent']
      blocked_skills: ['magneto.ship']  # Can't ship (SOC2)

  # Dev team has limited scope
  - id: backend-agent
    governance:
      role: backend
      blocked_skills: ['magneto.ship', 'magneto.guard']
      required_skills: ['magneto.review']  # Must review before commit
```

## Governance Events

All governance actions emit Paperclip events:

```json
// Agent attempts restricted skill
{
  "type": "governance.skill.blocked",
  "payload": {
    "agentId": "backend-agent",
    "skillId": "magneto.ship",
    "reason": "Skill not allowed for backend agents"
  }
}

// Approval requested
{
  "type": "governance.subagent.approval.required",
  "payload": {
    "agentId": "backend-agent",
    "skillId": "magneto.review",
    "approver": "architect-agent"
  }
}

// Delegation created
{
  "type": "governance.delegation.created",
  "payload": {
    "from": "ceo-agent",
    "to": "devops-agent",
    "scope": ["magneto.ship"]
  }
}
```

## Audit Trail

Every governance decision is recorded:

```bash
# View governance report
magneto audit --skill governance --since 24h

# Output:
# 2026-05-17T18:00:00Z  backend-agent  governance.skill.blocked  skill=magneto.ship
# 2026-05-17T18:05:00Z  backend-agent  governance.approval.requested  approver=architect-agent
# 2026-05-17T18:10:00Z  architect-agent  governance.approval.approved
# 2026-05-17T18:15:00Z  ceo-agent  governance.delegation.created  to=devops-agent
```

## Spending Controls

Per-agent budgets prevent runaway costs:

```yaml
budgets:
  - id: dev-team-budget
    agent_ids: [backend-agent, frontend-agent, tester-agent]
    amount: 5000.00  # Monthly USD
    alerts:
      - at: 80%
        action: notify
        to: [architect-agent, ceo-agent]
      - at: 100%
        action: pause  # Stop until next month
```

## Compliance Reports

Generate governance reports for auditors:

```typescript
const report = agentGovernance.getGovernanceReport();
// {
//   totalAgents: 7,
//   agentsByRole: { ceo: 1, architect: 1, backend: 1, frontend: 1, ... },
//   activeDelegations: 3,
//   complianceViolations: 0
// }
```

## Best Practices

1. **Start restrictive**: Block everything, allow only what's needed
2. **Delegate temporarily**: Use expiring delegations for sprints
3. **Require self-review**: `magneto.review` before any approval request
4. **Security reviews**: Always require security agent before ship
5. **Audit everything**: Enable `--verify` on all governance actions
6. **Spending alerts**: Set alerts at 80% to prevent surprises

## Integration with Paperclip

The governance system integrates with Paperclip's:
- **Governance & Approvals** — Uses Paperclip board for human approval
- **Budget & Cost Control** — Tracks per-agent LLM spending
- **Activity & Events** — All governance actions in Paperclip audit
- **Org Chart** — Maps to Paperclip agent hierarchy

See `examples/company-with-governance.yaml` for a production-ready configuration.
