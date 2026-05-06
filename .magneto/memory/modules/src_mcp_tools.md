# Module: src/mcp/tools

- **Files:** 7
- **Total lines:** 563
- **Total size:** 17.3 KB

## Exports

- `handleLoadContext`
- `handleMergeResults`
- `handlePerformanceMetrics`
- `handlePlanTask`
- `handleQueryGraph`
- `handleSecurityCheck`
- `handleTokenMetrics`

## Dependencies

### External
- `path`

### Internal
- `../server`
- `../../utils/task-parser`
- `../../core/context`
- `../../utils/logger`
- `../../utils/fs`
- `../../core/merge-results`
- `../../utils/paths`
- `../../core/performance-tracker`
- `../../core/security-engine`
- `../../core/graph-engine`
- `../../core/token-tracker`

## Files

### `load-context.ts`

- **Path:** `src/mcp/tools/load-context.ts`
- **Lines:** 38 | **Size:** 1.1 KB
- **Functions:** `handleLoadContext`, `projectRoot`
- **Exports:** `handleLoadContext`

### `merge-results.ts`

- **Path:** `src/mcp/tools/merge-results.ts`
- **Lines:** 42 | **Size:** 1.2 KB
- **Functions:** `handleMergeResults`
- **Exports:** `handleMergeResults`

### `performance-metrics.ts`

- **Path:** `src/mcp/tools/performance-metrics.ts`
- **Lines:** 72 | **Size:** 2.2 KB
- **Functions:** `handlePerformanceMetrics`, `projectRoot`, `sessionId`, `taskId`
- **Exports:** `handlePerformanceMetrics`

### `plan-task.ts`

- **Path:** `src/mcp/tools/plan-task.ts`
- **Lines:** 51 | **Size:** 1.6 KB
- **Functions:** `handlePlanTask`, `projectRoot`
- **Exports:** `handlePlanTask`

### `query-graph.ts`

- **Path:** `src/mcp/tools/query-graph.ts`
- **Lines:** 218 | **Size:** 6.7 KB
- **Functions:** `handleQueryGraph`, `query`, `projectRoot`, `graphPath`, `useDFS`, `traverseBFS`, `traverseDFS`, `dfs`, `estimateEdgeTokens`, `generateQuestions`
- **Exports:** `handleQueryGraph`

### `security-check.ts`

- **Path:** `src/mcp/tools/security-check.ts`
- **Lines:** 47 | **Size:** 1.6 KB
- **Functions:** `handleSecurityCheck`, `projectRoot`
- **Exports:** `handleSecurityCheck`

### `token-metrics.ts`

- **Path:** `src/mcp/tools/token-metrics.ts`
- **Lines:** 95 | **Size:** 3.0 KB
- **Functions:** `handleTokenMetrics`, `projectRoot`, `sessionId`, `taskId`, `runner`
- **Exports:** `handleTokenMetrics`
