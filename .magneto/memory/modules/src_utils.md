# Module: src/utils

- **Files:** 5
- **Total lines:** 690
- **Total size:** 18.6 KB

## Exports

- `ensureDir`
- `writeJson`
- `readJson`
- `writeText`
- `readText`
- `fileExists`
- `copyDir`
- `listFiles`
- `deleteDir`
- `writeFile`
- `readStdin`
- `LogLevel`
- `setLogLevel`
- `getLogLevel`
- `logger`
- `MAGNETO_DIR`
- `GITHUB_DIR`
- `VSCODE_DIR`
- `AGENTS_DIR`
- `COPILOT_INSTRUCTIONS`
- `MAGNETO_CONFIG`
- `MAGNETO_MIN_CONFIG`
- `MAGNETO_START`
- `MAGNETO_SUBDIRS`
- `resolveProjectRoot`
- `magnetoPath`
- `githubPath`
- `vscodePath`
- `getTemplatesDir`
- `isMagnetoProject`
- `ProgressRenderOptions`
- `ProgressRenderer`
- `createProgressRenderer`
- `parseTaskFile`

## Dependencies

### External
- `fs`
- `path`
- `chalk`

### Internal
- `../core/streaming-runner`
- `../core/context`
- `./logger`

## Files

### `fs.ts`

- **Path:** `src/utils/fs.ts`
- **Lines:** 103 | **Size:** 2.6 KB
- **Functions:** `ensureDir`, `writeJson`, `readJson`, `writeText`, `readText`, `fileExists`, `copyDir`, `listFiles`, `walk`, `deleteDir`, `writeFile`, `readStdin`
- **Exports:** `ensureDir`, `writeJson`, `readJson`, `writeText`, `readText`, `fileExists`, `copyDir`, `listFiles`, `deleteDir`, `writeFile`, `readStdin`

### `logger.ts`

- **Path:** `src/utils/logger.ts`
- **Lines:** 65 | **Size:** 1.6 KB
- **Functions:** `setLogLevel`, `getLogLevel`
- **Exports:** `LogLevel`, `setLogLevel`, `getLogLevel`, `logger`

### `paths.ts`

- **Path:** `src/utils/paths.ts`
- **Lines:** 58 | **Size:** 1.8 KB
- **Functions:** `resolveProjectRoot`, `magnetoPath`, `githubPath`, `vscodePath`, `getTemplatesDir`, `isMagnetoProject`
- **Exports:** `MAGNETO_DIR`, `GITHUB_DIR`, `VSCODE_DIR`, `AGENTS_DIR`, `COPILOT_INSTRUCTIONS`, `MAGNETO_CONFIG`, `MAGNETO_MIN_CONFIG`, `MAGNETO_START`, `MAGNETO_SUBDIRS`, `resolveProjectRoot`, `magnetoPath`, `githubPath`, `vscodePath`, `getTemplatesDir`, `isMagnetoProject`

### `progress-renderer.ts`

- **Path:** `src/utils/progress-renderer.ts`
- **Lines:** 268 | **Size:** 7.4 KB
- **Classes:** `ProgressRenderer`
- **Interfaces:** `ProgressRenderOptions`
- **Functions:** `createProgressRenderer`
- **Exports:** `ProgressRenderOptions`, `ProgressRenderer`, `createProgressRenderer`

### `task-parser.ts`

- **Path:** `src/utils/task-parser.ts`
- **Lines:** 196 | **Size:** 5.2 KB
- **Functions:** `parseTaskFile`, `parseMarkdownTask`, `parseYaml`, `extractFirstHeading`
- **Exports:** `parseTaskFile`
