# Module: packages/vscode-extension/src

- **Files:** 7
- **Total lines:** 1,825
- **Total size:** 60.4 KB

## Exports

- `AgentPanelProvider`
- `activate`
- `deactivate`
- `TaskPlan`
- `SecurityCheck`
- `AnalysisResult`
- `MagnetoService`
- `PerformanceGraphProvider`
- `PerformanceMetric`
- `SessionPerformance`
- `PerformanceSummary`
- `PerformanceMetricsResponse`
- `PerformanceMetricsService`
- `TokenGraphProvider`
- `TokenMetric`
- `SessionMetrics`
- `MetricsSummary`
- `TokenMetricsResponse`
- `TokenMetricsService`

## Dependencies

### External
- `vscode`
- `child_process`
- `util`
- `path`
- `fs`
- `axios`

### Internal
- `./magnetoService`
- `./performanceMetrics`
- `./performanceGraph`
- `./agentPanel`
- `./tokenMetrics`

## Files

### `agentPanel.ts`

- **Path:** `packages/vscode-extension/src/agentPanel.ts`
- **Lines:** 597 | **Size:** 22.0 KB
- **Classes:** `AgentPanelProvider`
- **Functions:** `showTaskInput`, `planTask`, `runTask`, `securityCheck`, `analyzeProject`, `initialize`, `refreshContext`, `refreshTokenMetrics`, `showResult`, `showError`
- **Exports:** `AgentPanelProvider`

### `extension.ts`

- **Path:** `packages/vscode-extension/src/extension.ts`
- **Lines:** 88 | **Size:** 2.8 KB
- **Functions:** `activate`, `deactivate`
- **Exports:** `activate`, `deactivate`

### `magnetoService.ts`

- **Path:** `packages/vscode-extension/src/magnetoService.ts`
- **Lines:** 212 | **Size:** 6.4 KB
- **Classes:** `MagnetoService`
- **Interfaces:** `TaskPlan`, `SecurityCheck`, `AnalysisResult`
- **Exports:** `TaskPlan`, `SecurityCheck`, `AnalysisResult`, `MagnetoService`

### `performanceGraph.ts`

- **Path:** `packages/vscode-extension/src/performanceGraph.ts`
- **Lines:** 272 | **Size:** 8.0 KB
- **Classes:** `PerformanceGraphProvider`
- **Exports:** `PerformanceGraphProvider`

### `performanceMetrics.ts`

- **Path:** `packages/vscode-extension/src/performanceMetrics.ts`
- **Lines:** 176 | **Size:** 4.9 KB
- **Classes:** `PerformanceMetricsService`
- **Interfaces:** `PerformanceMetric`, `SessionPerformance`, `PerformanceSummary`, `PerformanceMetricsResponse`
- **Exports:** `PerformanceMetric`, `SessionPerformance`, `PerformanceSummary`, `PerformanceMetricsResponse`, `PerformanceMetricsService`

### `tokenGraph.ts`

- **Path:** `packages/vscode-extension/src/tokenGraph.ts`
- **Lines:** 305 | **Size:** 11.6 KB
- **Classes:** `TokenGraphProvider`
- **Exports:** `TokenGraphProvider`

### `tokenMetrics.ts`

- **Path:** `packages/vscode-extension/src/tokenMetrics.ts`
- **Lines:** 175 | **Size:** 4.6 KB
- **Classes:** `TokenMetricsService`
- **Interfaces:** `TokenMetric`, `SessionMetrics`, `MetricsSummary`, `TokenMetricsResponse`
- **Exports:** `TokenMetric`, `SessionMetrics`, `MetricsSummary`, `TokenMetricsResponse`, `TokenMetricsService`
