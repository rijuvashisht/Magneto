# Module: tests/core

- **Files:** 16
- **Total lines:** 2,516
- **Total size:** 86.7 KB

## Exports

- `x`
- `login`

## Dependencies

### External
- `path`
- `fs`
- `os`
- `jsonwebtoken`

### Internal
- `../../src/core/power-pack-loader`
- `../../src/core/detect-packs`
- `../../src/utils/fs`
- `../../src/core/compliance-engine`
- `../../src/core/vulnerability-scanner`
- `../../src/core/dependency-scanner`
- `../../src/core/context`
- `../../src/core/merge-results`
- `../db`
- `../../src/core/prompt`
- `../../src/core/sandbox-profiles`
- `../../src/core/sandbox`
- `../../src/core/sdd/framework`
- `../../src/core/sdd/detector`
- `../../src/core/sdd/reconciler`
- `../../src/core/security-engine`
- `../../src/core/security-fixer`

## Files

### `aws-pack.test.ts`

- **Path:** `tests/core/aws-pack.test.ts`
- **Lines:** 120 | **Size:** 3.7 KB

### `compliance-engine.test.ts`

- **Path:** `tests/core/compliance-engine.test.ts`
- **Lines:** 133 | **Size:** 4.5 KB

### `context.test.ts`

- **Path:** `tests/core/context.test.ts`
- **Lines:** 128 | **Size:** 3.9 KB

### `detect-packs.test.ts`

- **Path:** `tests/core/detect-packs.test.ts`
- **Lines:** 303 | **Size:** 10.6 KB

### `framework-packs.test.ts`

- **Path:** `tests/core/framework-packs.test.ts`
- **Lines:** 162 | **Size:** 4.8 KB
- **Interfaces:** `PackJson`
- **Functions:** `validatePack`

### `java-pack.test.ts`

- **Path:** `tests/core/java-pack.test.ts`
- **Lines:** 107 | **Size:** 3.2 KB

### `memory-lock.test.ts`

- **Path:** `tests/core/memory-lock.test.ts`
- **Lines:** 182 | **Size:** 5.8 KB
- **Functions:** `makeTmpProject`

### `merge-results.test.ts`

- **Path:** `tests/core/merge-results.test.ts`
- **Lines:** 174 | **Size:** 5.2 KB

### `prompt-compression.test.ts`

- **Path:** `tests/core/prompt-compression.test.ts`
- **Lines:** 231 | **Size:** 8.6 KB
- **Functions:** `login`
- **Exports:** `x`, `login`

### `python-pack.test.ts`

- **Path:** `tests/core/python-pack.test.ts`
- **Lines:** 132 | **Size:** 3.7 KB

### `runner-prepare.test.ts`

- **Path:** `tests/core/runner-prepare.test.ts`
- **Lines:** 122 | **Size:** 3.9 KB
- **Functions:** `makeTempProject`, `login`
- **Exports:** `login`

### `sandbox-profiles.test.ts`

- **Path:** `tests/core/sandbox-profiles.test.ts`
- **Lines:** 135 | **Size:** 5.9 KB

### `sdd.test.ts`

- **Path:** `tests/core/sdd.test.ts`
- **Lines:** 252 | **Size:** 10.9 KB
- **Functions:** `mkTmp`

### `security-engine.test.ts`

- **Path:** `tests/core/security-engine.test.ts`
- **Lines:** 117 | **Size:** 3.5 KB

### `security-fixer.test.ts`

- **Path:** `tests/core/security-fixer.test.ts`
- **Lines:** 120 | **Size:** 4.4 KB
- **Functions:** `makeTmpFile`, `makefinding`

### `vulnerability-scanner.test.ts`

- **Path:** `tests/core/vulnerability-scanner.test.ts`
- **Lines:** 98 | **Size:** 4.1 KB
- **Functions:** `makeTmpDir`
