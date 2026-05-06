# Module: src/runners

- **Files:** 9
- **Total lines:** 1,398
- **Total size:** 42.1 KB

## Exports

- `AntigravityRunner`
- `CascadeRunner`
- `CopilotCloudRunner`
- `CopilotLocalRunner`
- `GeminiRunner`
- `OllamaRunner`
- `OpenAIRunner`
- `PromptBuilderOptions`
- `buildSystemPrompt`
- `buildUserPrompt`
- `RunnerType`
- `RunnerCompressedFile`
- `RunnerCompressionStats`
- `RunnerInput`
- `RunnerOutput`
- `Runner`
- `detectAgentEnvironment`
- `createRunner`

## Dependencies

### External
- `fs`
- `path`
- `openai`

### Internal
- `./types`
- `../utils/logger`
- `../core/token-tracker`
- `./prompt-builder`
- `../core/context`
- `../core/security-engine`
- `./openai`
- `./copilot-local`
- `./copilot-cloud`
- `./cascade`
- `./antigravity`
- `./gemini`
- `./ollama`

## Files

### `antigravity.ts`

- **Path:** `src/runners/antigravity.ts`
- **Lines:** 68 | **Size:** 1.9 KB
- **Classes:** `AntigravityRunner`
- **Functions:** `taskId`
- **Exports:** `AntigravityRunner`

### `cascade.ts`

- **Path:** `src/runners/cascade.ts`
- **Lines:** 188 | **Size:** 6.9 KB
- **Classes:** `CascadeRunner`
- **Functions:** `taskId`, `protectedPaths`, `taskId`
- **Exports:** `CascadeRunner`

### `copilot-cloud.ts`

- **Path:** `src/runners/copilot-cloud.ts`
- **Lines:** 96 | **Size:** 2.6 KB
- **Classes:** `CopilotCloudRunner`
- **Functions:** `data`
- **Exports:** `CopilotCloudRunner`

### `copilot-local.ts`

- **Path:** `src/runners/copilot-local.ts`
- **Lines:** 73 | **Size:** 2.3 KB
- **Classes:** `CopilotLocalRunner`
- **Exports:** `CopilotLocalRunner`

### `gemini.ts`

- **Path:** `src/runners/gemini.ts`
- **Lines:** 89 | **Size:** 2.7 KB
- **Classes:** `GeminiRunner`
- **Functions:** `taskId`, `ext`
- **Exports:** `GeminiRunner`

### `ollama.ts`

- **Path:** `src/runners/ollama.ts`
- **Lines:** 361 | **Size:** 11.1 KB
- **Classes:** `OllamaRunner`
- **Interfaces:** `OllamaChatResponse`, `ParsedAgentResponse`
- **Functions:** `body`, `names`, `data`, `fetchWithTimeout`, `safeParseJson`
- **Exports:** `OllamaRunner`

### `openai.ts`

- **Path:** `src/runners/openai.ts`
- **Lines:** 198 | **Size:** 5.5 KB
- **Classes:** `OpenAIRunner`
- **Exports:** `OpenAIRunner`

### `prompt-builder.ts`

- **Path:** `src/runners/prompt-builder.ts`
- **Lines:** 175 | **Size:** 5.2 KB
- **Interfaces:** `PromptBuilderOptions`
- **Functions:** `buildSystemPrompt`, `buildUserPrompt`, `tags`, `renderFileSection`, `renderCompressedFiles`, `renderFilenameListFallback`
- **Exports:** `PromptBuilderOptions`, `buildSystemPrompt`, `buildUserPrompt`

### `types.ts`

- **Path:** `src/runners/types.ts`
- **Lines:** 150 | **Size:** 4.0 KB
- **Interfaces:** `RunnerCompressedFile`, `RunnerCompressionStats`, `RunnerInput`, `RunnerOutput`, `Runner`
- **Types:** `RunnerType`
- **Functions:** `detectAgentEnvironment`, `createRunner`
- **Exports:** `RunnerType`, `RunnerCompressedFile`, `RunnerCompressionStats`, `RunnerInput`, `RunnerOutput`, `Runner`, `detectAgentEnvironment`, `createRunner`
