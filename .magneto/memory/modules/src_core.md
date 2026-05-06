# Module: src/core

- **Files:** 31
- **Total lines:** 12,293
- **Total size:** 373.1 KB

## Exports

- `Adapter`
- `GraphifyAdapter`
- `loadAdapters`
- `loadGraphifyData`
- `ApprovalStep`
- `ApprovalDecision`
- `ApprovalSession`
- `ApprovalWorkflow`
- `Checkpoint`
- `AutoCheckpointConfig`
- `CheckpointManager`
- `getGlobalCheckpointManager`
- `initGlobalCheckpointManager`
- `setGlobalCheckpointManager`
- `ComplianceFramework`
- `ComplianceControl`
- `ComplianceViolation`
- `ComplianceReport`
- `evaluateCompliance`
- `renderComplianceText`
- `renderComplianceMarkdown`
- `getAvailableFrameworks`
- `getControlsForFramework`
- `ContextBoundary`
- `ContextViolation`
- `BoundaryConfig`
- `ContextBoundaryManager`
- `getGlobalContextBoundaryManager`
- `setGlobalContextBoundaryManager`
- `TaskInput`
- `TaskClassification`
- `ExecutionContext`
- `SubAgent`
- `buildContext`
- `DecompositionConfig`
- `DecompositionStrategy`
- `ComponentExtractor`
- `SubAgentTemplate`
- `TaskComponent`
- `DecompositionResult`
- `FileBasedStrategy`
- `LayerBasedStrategy`
- `FeatureBasedStrategy`
- `DomainBasedStrategy`
- `DecompositionEngine`
- `getGlobalDecompositionEngine`
- `setGlobalDecompositionEngine`
- `DependencyFixResult`
- `DependencyFixReport`
- `runDependencyFix`
- `renderDependencyFixReport`
- `DependencyVuln`
- `GroupedVulnerability`
- `DependencyScanResult`
- `runDependencyScanner`
- `groupVulnerabilities`
- `renderDependencyScanText`
- `PackCategory`
- `DetectedPack`
- `detectPacksDetailed`
- `detectPacks`
- `GraphBuilderConfig`
- `ParsedImport`
- `ParsedExport`
- `ParsedDeclaration`
- `ParsedFile`
- `GraphBuilder`
- `getGlobalGraphBuilder`
- `setGlobalGraphBuilder`
- `GraphNode`
- `GraphEdge`
- `GraphCommunity`
- `KnowledgeGraph`
- `FileInfo`
- `ModuleSummary`
- `buildKnowledgeGraph`
- `generateGraphReport`
- `GraphStorage`
- `JsonFileStorage`
- `InMemoryStorage`
- `InteractiveSession`
- `ExecutionPlan`
- `PlanStep`
- `StepDecision`
- `AuditEntry`
- `CheckpointState`
- `InteractiveOptions`
- `StepContext`
- `InteractiveWorkflow`
- `NodeType`
- `EdgeType`
- `GraphQuery`
- `GraphStats`
- `GraphDelta`
- `createNode`
- `createEdge`
- `queryGraph`
- `findNeighborhood`
- `findPath`
- `calculateStats`
- `detectCommunities`
- `calculateMetrics`
- `LockMode`
- `LockedFileEntry`
- `MemoryLockManifest`
- `memoryDir`
- `lockFilePath`
- `sigFilePath`
- `runtimeLockPath`
- `LockOptions`
- `lockMemory`
- `UnlockOptions`
- `unlockMemory`
- `VerifyResult`
- `verifyMemory`
- `readManifest`
- `isMemoryLocked`
- `markRuntimeActive`
- `clearRuntimeActive`
- `isRuntimeActive`
- `assertMemoryWritable`
- `hashContent`
- `MemoryType`
- `Memory`
- `MemoryQuery`
- `PruneOptions`
- `MemoryStats`
- `MemoryBackend`
- `JsonFileBackend`
- `MemoryStore`
- `cosineSimilarity`
- `createMemoryStore`
- `getGlobalMemoryStore`
- `initGlobalMemoryStore`
- `setGlobalMemoryStore`
- `Finding`
- `Risk`
- `AgentOutput`
- `Contradiction`
- `MergedOutput`
- `mergeResults`
- `PerformanceMetric`
- `SessionPerformance`
- `PerformanceSummary`
- `PerformanceTracker`
- `getGlobalPerformanceTracker`
- `resetGlobalPerformanceTracker`
- `PowerPack`
- `PackCheck`
- `loadPowerPacks`
- `SandboxProfile`
- `SandboxConstraints`
- `getProfile`
- `listProfiles`
- `resolveProfilePaths`
- `SandboxRuntime`
- `SandboxStatus`
- `SandboxRunResult`
- `detectSandboxRuntimes`
- `preferredRuntime`
- `isImageBuilt`
- `getSandboxStatus`
- `generateDockerfile`
- `writeDockerfileTemplate`
- `buildSandboxImage`
- `generateMacOsSandboxProfile`
- `SandboxRunOptions`
- `runInSandbox`
- `generateWindowsSandboxWsb`
- `ScaffoldOptions`
- `scaffold`
- `AuditOptions`
- `AuditReport`
- `runSecurityAudit`
- `renderText`
- `renderMarkdown`
- `renderJson`
- `saveReport`
- `SecurityRisk`
- `TelepathyLevel`
- `ExecutionMode`
- `SecurityEvaluation`
- `SecurityConfig`
- `evaluateSecurity`
- `FixResult`
- `AutoFixReport`
- `runAutoFix`
- `getFixableRuleIds`
- `StreamingConfig`
- `StreamEvent`
- `StreamSession`
- `BackpressureConfig`
- `BackpressureController`
- `StreamingRunner`
- `getGlobalStreamingRunner`
- `setGlobalStreamingRunner`
- `SubAgentContext`
- `SubAgentResult`
- `OrchestrationConfig`
- `SubAgentStatusReport`
- `SubAgentOrchestrator`
- `getGlobalSubAgentOrchestrator`
- `setGlobalSubAgentOrchestrator`
- `ExternalTask`
- `RequirementDoc`
- `AutoTaskConfig`
- `loadCompletedTasks`
- `markTaskCompleted`
- `isTaskCompleted`
- `resetCompletedTasks`
- `discoverTasks`
- `autoClassifyTask`
- `executeWithTelepathy`
- `TokenMetric`
- `SessionMetrics`
- `TrackerConfig`
- `TokenMetricCollector`
- `getGlobalTokenCollector`
- `resetGlobalTokenCollector`
- `FindingSeverity`
- `VulnerabilityFinding`
- `ScanRule`
- `ScanResult`
- `runVulnerabilityScanner`
- `getBuiltInRules`

## Dependencies

### External
- `fs`
- `path`
- `readline`
- `events`
- `util`
- `crypto`
- `os`
- `child_process`
- `glob`

### Internal
- `../utils/logger`
- `../utils/paths`
- `../utils/fs`
- `./vulnerability-scanner`
- `./dependency-scanner`
- `./decomposition-engine`
- `./knowledge-graph`
- `./sandbox-profiles`
- `./memory-store`
- `../runners/types`

## Files

### `adapter-loader.ts`

- **Path:** `src/core/adapter-loader.ts`
- **Lines:** 231 | **Size:** 8.2 KB
- **Interfaces:** `Adapter`, `GraphifyAdapter`
- **Functions:** `loadAdapters`, `wireOpenClawAdapter`, `wireClaudeAdapter`, `wireAntigravityAdapter`, `wireManusAdapter`, `loadGraphifyData`, `mapGraphToMemory`, `updateConfigWithAdapter`, `adapters`
- **Exports:** `Adapter`, `GraphifyAdapter`, `loadAdapters`, `loadGraphifyData`

### `approval-workflow.ts`

- **Path:** `src/core/approval-workflow.ts`
- **Lines:** 268 | **Size:** 8.3 KB
- **Classes:** `ApprovalWorkflow`
- **Interfaces:** `ApprovalStep`, `ApprovalDecision`, `ApprovalSession`
- **Exports:** `ApprovalStep`, `ApprovalDecision`, `ApprovalSession`, `ApprovalWorkflow`

### `checkpoint-manager.ts`

- **Path:** `src/core/checkpoint-manager.ts`
- **Lines:** 343 | **Size:** 8.7 KB
- **Classes:** `CheckpointManager`
- **Interfaces:** `Checkpoint`, `AutoCheckpointConfig`
- **Functions:** `taskCheckpoints`, `getGlobalCheckpointManager`, `initGlobalCheckpointManager`, `setGlobalCheckpointManager`
- **Exports:** `Checkpoint`, `AutoCheckpointConfig`, `CheckpointManager`, `getGlobalCheckpointManager`, `initGlobalCheckpointManager`, `setGlobalCheckpointManager`

### `compliance-engine.ts`

- **Path:** `src/core/compliance-engine.ts`
- **Lines:** 319 | **Size:** 11.6 KB
- **Interfaces:** `ComplianceControl`, `ComplianceViolation`, `ComplianceReport`
- **Types:** `ComplianceFramework`
- **Functions:** `evaluateCompliance`, `renderComplianceText`, `renderComplianceMarkdown`, `getAvailableFrameworks`, `getControlsForFramework`
- **Exports:** `ComplianceFramework`, `ComplianceControl`, `ComplianceViolation`, `ComplianceReport`, `evaluateCompliance`, `renderComplianceText`, `renderComplianceMarkdown`, `getAvailableFrameworks`, `getControlsForFramework`

### `context-boundary.ts`

- **Path:** `src/core/context-boundary.ts`
- **Lines:** 426 | **Size:** 11.8 KB
- **Classes:** `ContextBoundaryManager`
- **Interfaces:** `ContextBoundary`, `ContextViolation`, `BoundaryConfig`
- **Functions:** `depth`, `getGlobalContextBoundaryManager`, `setGlobalContextBoundaryManager`
- **Exports:** `ContextBoundary`, `ContextViolation`, `BoundaryConfig`, `ContextBoundaryManager`, `getGlobalContextBoundaryManager`, `setGlobalContextBoundaryManager`

### `context.ts`

- **Path:** `src/core/context.ts`
- **Lines:** 195 | **Size:** 5.5 KB
- **Interfaces:** `TaskInput`, `ExecutionContext`, `SubAgent`
- **Types:** `TaskClassification`
- **Functions:** `buildContext`, `classifyTask`, `chooseRoles`, `createSubAgents`, `getToolsForRole`, `getScopeForRole`, `resolveRelevantFiles`, `loadMemory`, `loadConfig`
- **Exports:** `TaskInput`, `TaskClassification`, `ExecutionContext`, `SubAgent`, `buildContext`

### `decomposition-engine.ts`

- **Path:** `src/core/decomposition-engine.ts`
- **Lines:** 520 | **Size:** 16.2 KB
- **Classes:** `DecompositionEngine`
- **Interfaces:** `DecompositionConfig`, `DecompositionStrategy`, `ComponentExtractor`, `SubAgentTemplate`, `TaskComponent`, `DecompositionResult`, `ComplexityFactors`
- **Functions:** `fileCount`, `scopeCount`, `dependencyCount`, `crossCuttingCount`, `score`, `getGlobalDecompositionEngine`, `setGlobalDecompositionEngine`
- **Exports:** `DecompositionConfig`, `DecompositionStrategy`, `ComponentExtractor`, `SubAgentTemplate`, `TaskComponent`, `DecompositionResult`, `FileBasedStrategy`, `LayerBasedStrategy`, `FeatureBasedStrategy`, `DomainBasedStrategy`, `DecompositionEngine`, `getGlobalDecompositionEngine`, `setGlobalDecompositionEngine`

### `dependency-fixer.ts`

- **Path:** `src/core/dependency-fixer.ts`
- **Lines:** 242 | **Size:** 7.6 KB
- **Interfaces:** `DependencyFixResult`, `DependencyFixReport`, `PackageJson`
- **Functions:** `findPackageJsons`, `walk`, `preserveRangePrefix`, `runDependencyFix`, `renderDependencyFixReport`
- **Exports:** `DependencyFixResult`, `DependencyFixReport`, `runDependencyFix`, `renderDependencyFixReport`

### `dependency-scanner.ts`

- **Path:** `src/core/dependency-scanner.ts`
- **Lines:** 446 | **Size:** 15.4 KB
- **Interfaces:** `DependencyVuln`, `GroupedVulnerability`, `DependencyScanResult`, `OsvVuln`, `OsvResponse`
- **Functions:** `scoreToSeverity`, `parseOsvSeverity`, `extractFixedVersions`, `queryOsvSingle`, `parsePackageJson`, `parseRequirementsTxt`, `parsePomXml`, `parsePackageLock`, `walk`, `findManifests`, `walk`, `runDependencyScanner`, `parseSemver`, `compareSemver`, `pickRecommendedFix`, `groupVulnerabilities`, `renderDependencyScanText`
- **Exports:** `DependencyVuln`, `GroupedVulnerability`, `DependencyScanResult`, `runDependencyScanner`, `groupVulnerabilities`, `renderDependencyScanText`

### `detect-packs.ts`

- **Path:** `src/core/detect-packs.ts`
- **Lines:** 504 | **Size:** 16.8 KB
- **Interfaces:** `PackageJson`, `DetectedPack`, `DetectionContext`, `DetectionRule`
- **Types:** `PackCategory`
- **Functions:** `has`, `hasAny`, `depPresent`, `anyDep`, `readSafe`, `loadContext`, `detectPacksDetailed`, `detectPacks`
- **Exports:** `PackCategory`, `DetectedPack`, `detectPacksDetailed`, `detectPacks`

### `graph-builder.ts`

- **Path:** `src/core/graph-builder.ts`
- **Lines:** 569 | **Size:** 16.9 KB
- **Classes:** `GraphBuilder`
- **Interfaces:** `GraphBuilderConfig`, `ParsedImport`, `ParsedExport`, `ParsedDeclaration`, `ParsedFile`
- **Functions:** `walk`, `getGlobalGraphBuilder`, `setGlobalGraphBuilder`
- **Exports:** `GraphBuilderConfig`, `ParsedImport`, `ParsedExport`, `ParsedDeclaration`, `ParsedFile`, `GraphBuilder`, `getGlobalGraphBuilder`, `setGlobalGraphBuilder`

### `graph-engine.ts`

- **Path:** `src/core/graph-engine.ts`
- **Lines:** 629 | **Size:** 17.9 KB
- **Interfaces:** `GraphNode`, `GraphEdge`, `GraphCommunity`, `KnowledgeGraph`, `FileInfo`, `ModuleSummary`
- **Functions:** `buildKnowledgeGraph`, `addNode`, `addEdge`, `louvainCommunities`, `resolveImportTarget`, `segments`, `baseName`, `nameSimilarity`, `generateGraphReport`
- **Exports:** `GraphNode`, `GraphEdge`, `GraphCommunity`, `KnowledgeGraph`, `FileInfo`, `ModuleSummary`, `buildKnowledgeGraph`, `generateGraphReport`

### `graph-storage.ts`

- **Path:** `src/core/graph-storage.ts`
- **Lines:** 127 | **Size:** 3.5 KB
- **Classes:** `JsonFileStorage`, `InMemoryStorage`
- **Interfaces:** `GraphStorage`
- **Exports:** `GraphStorage`, `JsonFileStorage`, `InMemoryStorage`

### `interactive-workflow.ts`

- **Path:** `src/core/interactive-workflow.ts`
- **Lines:** 590 | **Size:** 18.6 KB
- **Classes:** `InteractiveWorkflow`
- **Interfaces:** `InteractiveSession`, `ExecutionPlan`, `PlanStep`, `StepDecision`, `AuditEntry`, `CheckpointState`, `InteractiveOptions`, `StepContext`
- **Exports:** `InteractiveSession`, `ExecutionPlan`, `PlanStep`, `StepDecision`, `AuditEntry`, `CheckpointState`, `InteractiveOptions`, `StepContext`, `InteractiveWorkflow`

### `knowledge-graph.ts`

- **Path:** `src/core/knowledge-graph.ts`
- **Lines:** 510 | **Size:** 12.8 KB
- **Interfaces:** `GraphNode`, `GraphEdge`, `KnowledgeGraph`, `GraphQuery`, `GraphStats`, `GraphDelta`
- **Types:** `NodeType`, `EdgeType`
- **Functions:** `createNode`, `createEdge`, `queryGraph`, `findNeighborhood`, `findPath`, `calculateStats`, `detectCommunities`, `calculateMetrics`
- **Exports:** `NodeType`, `EdgeType`, `GraphNode`, `GraphEdge`, `KnowledgeGraph`, `GraphQuery`, `GraphStats`, `GraphDelta`, `createNode`, `createEdge`, `queryGraph`, `findNeighborhood`, `findPath`, `calculateStats`, `detectCommunities`, `calculateMetrics`

### `memory-lock.ts`

- **Path:** `src/core/memory-lock.ts`
- **Lines:** 418 | **Size:** 14.3 KB
- **Interfaces:** `LockedFileEntry`, `MemoryLockManifest`, `LockOptions`, `UnlockOptions`, `VerifyResult`
- **Types:** `LockMode`
- **Functions:** `memoryDir`, `lockFilePath`, `sigFilePath`, `runtimeLockPath`, `sha256File`, `sha256Buffer`, `deriveKey`, `signManifest`, `verifySignature`, `listMemoryFiles`, `walk`, `lockMemory`, `unlockMemory`, `verifyMemory`, `readManifest`, `isMemoryLocked`, `markRuntimeActive`, `clearRuntimeActive`, `isRuntimeActive`, `assertMemoryWritable`, `hashContent`
- **Exports:** `LockMode`, `LockedFileEntry`, `MemoryLockManifest`, `memoryDir`, `lockFilePath`, `sigFilePath`, `runtimeLockPath`, `LockOptions`, `lockMemory`, `UnlockOptions`, `unlockMemory`, `VerifyResult`, `verifyMemory`, `readManifest`, `isMemoryLocked`, `markRuntimeActive`, `clearRuntimeActive`, `isRuntimeActive`, `assertMemoryWritable`, `hashContent`

### `memory-store.ts`

- **Path:** `src/core/memory-store.ts`
- **Lines:** 521 | **Size:** 13.9 KB
- **Classes:** `JsonFileBackend`, `MemoryStore`
- **Interfaces:** `Memory`, `MemoryQuery`, `PruneOptions`, `MemoryStats`, `MemoryBackend`
- **Types:** `MemoryType`
- **Functions:** `age`, `cosineSimilarity`, `createMemoryStore`, `getGlobalMemoryStore`, `initGlobalMemoryStore`, `setGlobalMemoryStore`
- **Exports:** `MemoryType`, `Memory`, `MemoryQuery`, `PruneOptions`, `MemoryStats`, `MemoryBackend`, `JsonFileBackend`, `MemoryStore`, `cosineSimilarity`, `createMemoryStore`, `getGlobalMemoryStore`, `initGlobalMemoryStore`, `setGlobalMemoryStore`

### `merge-results.ts`

- **Path:** `src/core/merge-results.ts`
- **Lines:** 285 | **Size:** 8.3 KB
- **Interfaces:** `Finding`, `Risk`, `AgentOutput`, `Contradiction`, `MergedOutput`
- **Functions:** `mergeResults`, `deduplicateFindings`, `deduplicateRisks`, `calculateCombinedConfidence`, `detectContradictions`, `getSharedKeywords`, `determineOverallRisk`
- **Exports:** `Finding`, `Risk`, `AgentOutput`, `Contradiction`, `MergedOutput`, `mergeResults`

### `performance-tracker.ts`

- **Path:** `src/core/performance-tracker.ts`
- **Lines:** 248 | **Size:** 7.4 KB
- **Classes:** `PerformanceTracker`
- **Interfaces:** `PerformanceMetric`, `SessionPerformance`, `PerformanceSummary`
- **Functions:** `successRate`, `improvement`, `getGlobalPerformanceTracker`, `resetGlobalPerformanceTracker`
- **Exports:** `PerformanceMetric`, `SessionPerformance`, `PerformanceSummary`, `PerformanceTracker`, `getGlobalPerformanceTracker`, `resetGlobalPerformanceTracker`

### `power-pack-loader.ts`

- **Path:** `src/core/power-pack-loader.ts`
- **Lines:** 77 | **Size:** 2.2 KB
- **Interfaces:** `PowerPack`, `PackCheck`
- **Functions:** `loadPowerPacks`, `updateConfigWithPack`, `packs`
- **Exports:** `PowerPack`, `PackCheck`, `loadPowerPacks`

### `sandbox-profiles.ts`

- **Path:** `src/core/sandbox-profiles.ts`
- **Lines:** 213 | **Size:** 6.0 KB
- **Interfaces:** `SandboxConstraints`
- **Types:** `SandboxProfile`
- **Functions:** `getProfile`, `listProfiles`, `resolveProfilePaths`, `expand`
- **Exports:** `SandboxProfile`, `SandboxConstraints`, `getProfile`, `listProfiles`, `resolveProfilePaths`

### `sandbox.ts`

- **Path:** `src/core/sandbox.ts`
- **Lines:** 552 | **Size:** 20.1 KB
- **Interfaces:** `SandboxStatus`, `SandboxRunResult`, `SandboxRunOptions`
- **Types:** `SandboxRuntime`
- **Functions:** `which`, `detectSandboxRuntimes`, `preferredRuntime`, `isImageBuilt`, `getSandboxStatus`, `generateDockerfile`, `writeDockerfileTemplate`, `buildSandboxImage`, `generateMacOsSandboxProfile`, `runInSandbox`, `runUnsandboxed`, `runViaContainer`, `runViaSandboxExec`, `runViaBwrap`, `generateWindowsSandboxWsb`, `runViaWindowsSandbox`, `runViaWsl`
- **Exports:** `SandboxRuntime`, `SandboxStatus`, `SandboxRunResult`, `detectSandboxRuntimes`, `preferredRuntime`, `isImageBuilt`, `getSandboxStatus`, `generateDockerfile`, `writeDockerfileTemplate`, `buildSandboxImage`, `generateMacOsSandboxProfile`, `SandboxRunOptions`, `runInSandbox`, `generateWindowsSandboxWsb`

### `scaffold.ts`

- **Path:** `src/core/scaffold.ts`
- **Lines:** 1066 | **Size:** 31.8 KB
- **Interfaces:** `ScaffoldOptions`, `FileEntry`, `Finding`, `Risk`, `Contradiction`
- **Functions:** `scaffold`, `getDefaultConfig`, `getMinConfig`, `getStartMd`, `getCopilotInstructions`, `getMcpConfig`, `writeAgentFiles`, `writeRolePacks`, `writeSkillFiles`, `writeMemoryFiles`, `writeTaskSchemas`, `writeScripts`, `scanDirectory`
- **Exports:** `ScaffoldOptions`, `scaffold`

### `security-audit.ts`

- **Path:** `src/core/security-audit.ts`
- **Lines:** 204 | **Size:** 6.5 KB
- **Interfaces:** `AuditOptions`, `AuditReport`
- **Functions:** `severityIcon`, `severityColor`, `runSecurityAudit`, `renderText`, `renderMarkdown`, `renderJson`, `saveReport`
- **Exports:** `AuditOptions`, `AuditReport`, `runSecurityAudit`, `renderText`, `renderMarkdown`, `renderJson`, `saveReport`

### `security-engine.ts`

- **Path:** `src/core/security-engine.ts`
- **Lines:** 176 | **Size:** 5.0 KB
- **Interfaces:** `SecurityEvaluation`, `SecurityConfig`, `TaskLike`, `ContextLike`
- **Types:** `SecurityRisk`, `TelepathyLevel`, `ExecutionMode`
- **Functions:** `evaluateSecurity`, `maxTelepathy`, `extractSecurityConfig`, `matchesProtectedPath`
- **Exports:** `SecurityRisk`, `TelepathyLevel`, `ExecutionMode`, `SecurityEvaluation`, `SecurityConfig`, `evaluateSecurity`

### `security-fixer.ts`

- **Path:** `src/core/security-fixer.ts`
- **Lines:** 229 | **Size:** 7.5 KB
- **Interfaces:** `FixResult`, `AutoFixReport`
- **Types:** `Fixer`
- **Functions:** `fixMd5Sha1`, `fixMathRandom`, `fixDebugProduction`, `fixEvalUsage`, `addDotenvComment`, `makeDiff`, `runAutoFix`, `getFixableRuleIds`
- **Exports:** `FixResult`, `AutoFixReport`, `runAutoFix`, `getFixableRuleIds`

### `streaming-runner.ts`

- **Path:** `src/core/streaming-runner.ts`
- **Lines:** 411 | **Size:** 9.7 KB
- **Classes:** `BackpressureController`, `StreamingRunner`
- **Interfaces:** `StreamingConfig`, `StreamEvent`, `StreamSession`, `BackpressureConfig`
- **Functions:** `check`, `check`, `getGlobalStreamingRunner`, `setGlobalStreamingRunner`
- **Exports:** `StreamingConfig`, `StreamEvent`, `StreamSession`, `BackpressureConfig`, `BackpressureController`, `StreamingRunner`, `getGlobalStreamingRunner`, `setGlobalStreamingRunner`

### `sub-agent-orchestrator.ts`

- **Path:** `src/core/sub-agent-orchestrator.ts`
- **Lines:** 507 | **Size:** 14.0 KB
- **Classes:** `SubAgentOrchestrator`
- **Interfaces:** `SubAgent`, `SubAgentContext`, `SubAgentResult`, `OrchestrationConfig`, `SubAgentStatusReport`
- **Functions:** `visit`, `check`, `getGlobalSubAgentOrchestrator`, `setGlobalSubAgentOrchestrator`
- **Exports:** `SubAgent`, `SubAgentContext`, `SubAgentResult`, `OrchestrationConfig`, `SubAgentStatusReport`, `SubAgentOrchestrator`, `getGlobalSubAgentOrchestrator`, `setGlobalSubAgentOrchestrator`

### `telepathy.ts`

- **Path:** `src/core/telepathy.ts`
- **Lines:** 808 | **Size:** 25.2 KB
- **Interfaces:** `ExternalTask`, `RequirementDoc`, `AutoTaskConfig`, `CompletedTaskEntry`
- **Functions:** `getCompletedTasksPath`, `loadCompletedTasks`, `markTaskCompleted`, `isTaskCompleted`, `resetCompletedTasks`, `discoverTasks`, `autoClassifyTask`, `executeWithTelepathy`, `discoverJiraTasks`, `discoverGitHubTasks`, `discoverRequirementTasks`, `discoverFileTasks`, `queryGraphContext`, `classifyTaskType`, `assignRoles`, `determineScope`, `findRelatedRequirements`, `estimateComplexity`, `calculateTelepathyLevel`, `canAutoApprove`, `queryGraph`, `generatePromptsOnly`, `generatePlan`, `executeAutonomous`, `buildScopedPrompt`, `buildPlanSteps`, `handoffToRunner`, `extractSearchTerms`, `extractTitle`
- **Exports:** `ExternalTask`, `RequirementDoc`, `AutoTaskConfig`, `loadCompletedTasks`, `markTaskCompleted`, `isTaskCompleted`, `resetCompletedTasks`, `discoverTasks`, `autoClassifyTask`, `executeWithTelepathy`

### `token-tracker.ts`

- **Path:** `src/core/token-tracker.ts`
- **Lines:** 271 | **Size:** 8.3 KB
- **Classes:** `TokenMetricCollector`
- **Interfaces:** `TokenMetric`, `SessionMetrics`, `TrackerConfig`
- **Functions:** `inputCost`, `outputCost`, `getGlobalTokenCollector`, `resetGlobalTokenCollector`
- **Exports:** `TokenMetric`, `SessionMetrics`, `TrackerConfig`, `TokenMetricCollector`, `getGlobalTokenCollector`, `resetGlobalTokenCollector`

### `vulnerability-scanner.ts`

- **Path:** `src/core/vulnerability-scanner.ts`
- **Lines:** 388 | **Size:** 13.2 KB
- **Interfaces:** `VulnerabilityFinding`, `ScanRule`, `ScanResult`
- **Types:** `FindingSeverity`
- **Functions:** `matchesScope`, `scanFileContent`, `runVulnerabilityScanner`, `getBuiltInRules`
- **Exports:** `FindingSeverity`, `VulnerabilityFinding`, `ScanRule`, `ScanResult`, `runVulnerabilityScanner`, `getBuiltInRules`
