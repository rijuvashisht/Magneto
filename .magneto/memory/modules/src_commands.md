# Module: src/commands

- **Files:** 21
- **Total lines:** 6,696
- **Total size:** 211.8 KB

## Exports

- `AdapterListOptions`
- `AdapterInstallOptions`
- `AdapterRemoveOptions`
- `AdapterConfigOptions`
- `adapterListCommand`
- `adapterInstallCommand`
- `adapterRemoveCommand`
- `adapterConfigCommand`
- `adapterDoctorCommand`
- `AnalyzeOptions`
- `analyzeCommand`
- `checkpointListCommand`
- `checkpointShowCommand`
- `checkpointDeleteCommand`
- `checkpointClearCommand`
- `checkpointStatsCommand`
- `DetectOptions`
- `detectCommand`
- `doctorCommand`
- `GenerateOptions`
- `generateCommand`
- `GraphBuildOptions`
- `graphBuildCommand`
- `graphQueryCommand`
- `graphShowCommand`
- `graphPathCommand`
- `graphNeighborsCommand`
- `graphStatsCommand`
- `graphCommunitiesCommand`
- `graphGodNodesCommand`
- `graphHyperedgesCommand`
- `graphExportCommand`
- `graphViewCommand`
- `InitOptions`
- `initCommand`
- `memoryLockCommand`
- `memoryUnlockCommand`
- `memoryVerifyCommand`
- `memoryStatusCommand`
- `memoryListCommand`
- `memoryShowCommand`
- `memorySearchCommand`
- `memoryDeleteCommand`
- `memoryPruneCommand`
- `memoryExportCommand`
- `memoryImportCommand`
- `memoryStatsCommand`
- `MergeOptions`
- `mergeCommand`
- `PlanOptions`
- `Task`
- `ExecutionPlan`
- `PlanStep`
- `planCommand`
- `QueryOptions`
- `queryCommand`
- `pathCommand`
- `refreshCommand`
- `RunOptions`
- `runCommand`
- `sandboxStatusCommand`
- `sandboxBuildCommand`
- `sandboxInitCommand`
- `sandboxRunCommand`
- `sandboxShellCommand`
- `sandboxDoctorCommand`
- `SddInitOptions`
- `sddInitCommand`
- `SddNewOptions`
- `sddNewCommand`
- `sddStatusCommand`
- `SddSyncOptions`
- `sddSyncCommand`
- `SecurityAuditCommandOptions`
- `securityAuditCommand`
- `securityReportCommand`
- `securityScanCommand`
- `securityFixCommand`
- `securityComplianceCommand`
- `securityCheckCommand`
- `TaskCreateOptions`
- `TaskListOptions`
- `TaskDeleteOptions`
- `taskCreateCommand`
- `taskListCommand`
- `taskValidateCommand`
- `taskDeleteCommand`
- `taskShowCommand`
- `teamInitCommand`
- `teamSpawnCommand`
- `teamStatusCommand`
- `teamTemplatesCommand`
- `teamCostReportCommand`
- `teamListCommand`
- `teamSkillListCommand`
- `teamMessagesCommand`
- `teamPauseCommand`
- `teamResumeCommand`
- `TelepathyOptions`
- `telepathyCommand`

## Dependencies

### External
- `path`
- `fs`
- `readline`
- `child_process`
- `chalk`

### Internal
- `../utils/logger`
- `../utils/paths`
- `../utils/fs`
- `../core/adapter-loader`
- `../core/detect-packs`
- `../core/context`
- `../core/security-engine`
- `../utils/task-parser`
- `../core/graph-storage`
- `../core/scaffold`
- `../core/power-pack-loader`
- `./sdd`
- `../core/sdd/detector`
- `../core/merge-results`
- `../core/graph-engine`
- `../runners/types`
- `../core/interactive-workflow`
- `../core/streaming-runner`
- `../utils/progress-renderer`
- `../core/token-tracker`
- `../core/performance-tracker`
- `../core/approval-workflow`
- `../core/sandbox-profiles`
- `../core/sdd/types`
- `../core/sdd/framework`
- `../core/security-audit`
- `../core/dependency-scanner`
- `../core/dependency-fixer`
- `../core/compliance-engine`
- `../core/security-fixer`
- `../core/vulnerability-scanner`
- `../core/llm-environment`
- `../core/agent-templates`

## Files

### `adapter.ts`

- **Path:** `src/commands/adapter.ts`
- **Lines:** 568 | **Size:** 16.5 KB
- **Interfaces:** `AdapterListOptions`, `AdapterInstallOptions`, `AdapterRemoveOptions`, `AdapterConfigOptions`, `AdapterInfo`
- **Functions:** `adapterListCommand`, `adapterInstallCommand`, `adapterRemoveCommand`, `adapterConfigCommand`, `adapterDoctorCommand`, `getAdapterInfo`, `getInstalledAdapters`, `diagnoseAdapter`, `configManus`, `updateManusConfig`, `removeFromConfig`, `showNextSteps`, `promptForApiKey`, `promptForInput`, `promptForBoolean`, `confirm`
- **Exports:** `AdapterListOptions`, `AdapterInstallOptions`, `AdapterRemoveOptions`, `AdapterConfigOptions`, `adapterListCommand`, `adapterInstallCommand`, `adapterRemoveCommand`, `adapterConfigCommand`, `adapterDoctorCommand`

### `analyze.ts`

- **Path:** `src/commands/analyze.ts`
- **Lines:** 934 | **Size:** 31.6 KB
- **Interfaces:** `AnalyzeOptions`, `FileInfo`, `ModuleSummary`
- **Functions:** `analyzeCommand`, `scanFiles`, `parseFile`, `parseJavaScriptLike`, `parseJavaLike`, `parsePython`, `parseGo`, `groupByModule`, `renderModuleSummary`, `buildDependencyMap`, `buildFileIndex`, `buildRootSummary`, `formatBytes`, `writeGraphHtml`, `runGraphifyDeep`
- **Exports:** `AnalyzeOptions`, `analyzeCommand`

### `checkpoint.ts`

- **Path:** `src/commands/checkpoint.ts`
- **Lines:** 146 | **Size:** 4.5 KB
- **Functions:** `checkpointListCommand`, `checkpointShowCommand`, `checkpointDeleteCommand`, `checkpointClearCommand`, `checkpointStatsCommand`
- **Exports:** `checkpointListCommand`, `checkpointShowCommand`, `checkpointDeleteCommand`, `checkpointClearCommand`, `checkpointStatsCommand`

### `detect.ts`

- **Path:** `src/commands/detect.ts`
- **Lines:** 106 | **Size:** 3.0 KB
- **Interfaces:** `DetectOptions`
- **Functions:** `detectCommand`, `renderConfidence`
- **Exports:** `DetectOptions`, `detectCommand`

### `doctor.ts`

- **Path:** `src/commands/doctor.ts`
- **Lines:** 85 | **Size:** 3.1 KB
- **Interfaces:** `DiagnosticResult`
- **Functions:** `doctorCommand`, `checkPath`, `checkPathOptional`
- **Exports:** `doctorCommand`

### `generate.ts`

- **Path:** `src/commands/generate.ts`
- **Lines:** 422 | **Size:** 14.4 KB
- **Interfaces:** `GenerateOptions`
- **Functions:** `generateCommand`, `buildPrompt`, `loadRolePacks`, `applyCompression`, `ratioPct`, `loadScopedFiles`, `loadMemoryContext`, `getRoleDescription`, `getTaskInstructions`, `estimateTokens`
- **Exports:** `GenerateOptions`, `generateCommand`

### `graph.ts`

- **Path:** `src/commands/graph.ts`
- **Lines:** 634 | **Size:** 19.5 KB
- **Interfaces:** `GraphBuildOptions`
- **Functions:** `graphBuildCommand`, `percent`, `graphQueryCommand`, `graphShowCommand`, `graphPathCommand`, `graphNeighborsCommand`, `graphStatsCommand`, `graphCommunitiesCommand`, `godNodes`, `graphGodNodesCommand`, `degreeA`, `degreeB`, `graphHyperedgesCommand`, `graphExportCommand`, `graphViewCommand`, `printStats`, `simplifyForViewer`, `exportToDot`, `getNodeColor`
- **Exports:** `GraphBuildOptions`, `graphBuildCommand`, `graphQueryCommand`, `graphShowCommand`, `graphPathCommand`, `graphNeighborsCommand`, `graphStatsCommand`, `graphCommunitiesCommand`, `graphGodNodesCommand`, `graphHyperedgesCommand`, `graphExportCommand`, `graphViewCommand`

### `init.ts`

- **Path:** `src/commands/init.ts`
- **Lines:** 207 | **Size:** 6.9 KB
- **Interfaces:** `InitOptions`
- **Functions:** `initCommand`, `addLicenseFile`, `printDetectionSummary`, `promptInstall`
- **Exports:** `InitOptions`, `initCommand`

### `memory-lock.ts`

- **Path:** `src/commands/memory-lock.ts`
- **Lines:** 133 | **Size:** 5.0 KB
- **Functions:** `memoryLockCommand`, `memoryUnlockCommand`, `memoryVerifyCommand`, `memoryStatusCommand`
- **Exports:** `memoryLockCommand`, `memoryUnlockCommand`, `memoryVerifyCommand`, `memoryStatusCommand`

### `memory.ts`

- **Path:** `src/commands/memory.ts`
- **Lines:** 340 | **Size:** 9.4 KB
- **Functions:** `memoryListCommand`, `memoryShowCommand`, `memorySearchCommand`, `memoryDeleteCommand`, `memoryPruneCommand`, `memoryExportCommand`, `memoryImportCommand`, `memoryStatsCommand`, `formatBytes`
- **Exports:** `memoryListCommand`, `memoryShowCommand`, `memorySearchCommand`, `memoryDeleteCommand`, `memoryPruneCommand`, `memoryExportCommand`, `memoryImportCommand`, `memoryStatsCommand`

### `merge.ts`

- **Path:** `src/commands/merge.ts`
- **Lines:** 81 | **Size:** 2.4 KB
- **Interfaces:** `MergeOptions`
- **Functions:** `mergeCommand`, `renderMarkdown`
- **Exports:** `MergeOptions`, `mergeCommand`

### `plan.ts`

- **Path:** `src/commands/plan.ts`
- **Lines:** 143 | **Size:** 3.6 KB
- **Interfaces:** `PlanOptions`, `Task`, `ExecutionPlan`, `PlanStep`
- **Functions:** `planCommand`, `generateSteps`
- **Exports:** `PlanOptions`, `Task`, `ExecutionPlan`, `PlanStep`, `planCommand`

### `query.ts`

- **Path:** `src/commands/query.ts`
- **Lines:** 276 | **Size:** 9.0 KB
- **Interfaces:** `QueryOptions`
- **Functions:** `queryCommand`, `pathCommand`, `findNode`, `traverseBFS`, `traverseDFS`, `dfs`, `estimateEdgeTokens`
- **Exports:** `QueryOptions`, `queryCommand`, `pathCommand`

### `refresh.ts`

- **Path:** `src/commands/refresh.ts`
- **Lines:** 31 | **Size:** 1.0 KB
- **Functions:** `refreshCommand`
- **Exports:** `refreshCommand`

### `run.ts`

- **Path:** `src/commands/run.ts`
- **Lines:** 448 | **Size:** 14.1 KB
- **Interfaces:** `RunOptions`
- **Functions:** `getTotalFiles`, `calculateCompressionRatio`, `runCommand`, `taskId`, `generatePlanFromTask`
- **Exports:** `RunOptions`, `runCommand`

### `sandbox.ts`

- **Path:** `src/commands/sandbox.ts`
- **Lines:** 178 | **Size:** 6.3 KB
- **Functions:** `sandboxStatusCommand`, `sandboxBuildCommand`, `sandboxInitCommand`, `sandboxRunCommand`, `profile`, `sandboxShellCommand`, `profile`, `sandboxDoctorCommand`
- **Exports:** `sandboxStatusCommand`, `sandboxBuildCommand`, `sandboxInitCommand`, `sandboxRunCommand`, `sandboxShellCommand`, `sandboxDoctorCommand`

### `sdd.ts`

- **Path:** `src/commands/sdd.ts`
- **Lines:** 195 | **Size:** 7.2 KB
- **Interfaces:** `SddInitOptions`, `SddNewOptions`, `SddSyncOptions`
- **Functions:** `sddInitCommand`, `sddNewCommand`, `sddStatusCommand`, `sddSyncCommand`, `parseFramework`, `pickFramework`
- **Exports:** `SddInitOptions`, `sddInitCommand`, `SddNewOptions`, `sddNewCommand`, `sddStatusCommand`, `SddSyncOptions`, `sddSyncCommand`

### `security.ts`

- **Path:** `src/commands/security.ts`
- **Lines:** 242 | **Size:** 9.7 KB
- **Interfaces:** `SecurityAuditCommandOptions`
- **Functions:** `securityAuditCommand`, `severity`, `failOn`, `securityReportCommand`, `format`, `securityScanCommand`, `securityFixCommand`, `securityComplianceCommand`, `selected`, `securityCheckCommand`
- **Exports:** `SecurityAuditCommandOptions`, `securityAuditCommand`, `securityReportCommand`, `securityScanCommand`, `securityFixCommand`, `securityComplianceCommand`, `securityCheckCommand`

### `task.ts`

- **Path:** `src/commands/task.ts`
- **Lines:** 719 | **Size:** 17.4 KB
- **Interfaces:** `TaskCreateOptions`, `TaskListOptions`, `TaskDeleteOptions`, `TaskMetadata`
- **Functions:** `taskCreateCommand`, `taskListCommand`, `taskValidateCommand`, `taskDeleteCommand`, `taskShowCommand`, `slugify`, `getDefaultRoles`, `parseTaskFile`, `pad`
- **Exports:** `TaskCreateOptions`, `TaskListOptions`, `TaskDeleteOptions`, `taskCreateCommand`, `taskListCommand`, `taskValidateCommand`, `taskDeleteCommand`, `taskShowCommand`

### `team.ts`

- **Path:** `src/commands/team.ts`
- **Lines:** 630 | **Size:** 21.5 KB
- **Interfaces:** `TeamInitOptions`, `TeamSpawnOptions`
- **Functions:** `teamInitCommand`, `teamSpawnCommand`, `teamStatusCommand`, `teamTemplatesCommand`, `teamCostReportCommand`, `percent`, `teamListCommand`, `teamSkillListCommand`, `teamMessagesCommand`, `teamPauseCommand`, `teamResumeCommand`, `createConfigFromSkill`, `createConfigFromType`, `getDefaultSystemPrompt`
- **Exports:** `teamInitCommand`, `teamSpawnCommand`, `teamStatusCommand`, `teamTemplatesCommand`, `teamCostReportCommand`, `teamListCommand`, `teamSkillListCommand`, `teamMessagesCommand`, `teamPauseCommand`, `teamResumeCommand`

### `telepathy.ts`

- **Path:** `src/commands/telepathy.ts`
- **Lines:** 178 | **Size:** 5.8 KB
- **Interfaces:** `TelepathyOptions`
- **Functions:** `isTemplateName`, `telepathyCommand`
- **Exports:** `TelepathyOptions`, `telepathyCommand`
