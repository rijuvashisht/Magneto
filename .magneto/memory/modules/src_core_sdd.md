# Module: src/core/sdd

- **Files:** 8
- **Total lines:** 1,284
- **Total size:** 39.9 KB

## Exports

- `BmadAdapter`
- `ConstitutionTemplateOptions`
- `renderConstitution`
- `detectFrameworks`
- `recommendFramework`
- `getAdapter`
- `listFrameworks`
- `defaultFramework`
- `OpenSpecAdapter`
- `reconcileSpecs`
- `extractFilePaths`
- `SpecKitAdapter`
- `SddFramework`
- `SddFrameworkInfo`
- `SddInitOptions`
- `SddInitResult`
- `SddNewChangeOptions`
- `SddNewChangeResult`
- `SddStatusReport`
- `SddSyncReport`
- `SddDrift`
- `SddAdapter`

## Dependencies

### External
- `fs`
- `path`

### Internal
- `./constitution`
- `./reconciler`
- `./types`
- `./framework`
- `./openspec-adapter`
- `./speckit-adapter`
- `./bmad-adapter`

## Files

### `bmad-adapter.ts`

- **Path:** `src/core/sdd/bmad-adapter.ts`
- **Lines:** 314 | **Size:** 8.6 KB
- **Classes:** `BmadAdapter`
- **Functions:** `slugify`, `renderPersona`, `personaRole`, `capitalize`, `renderPrd`, `renderArch`, `renderStories`
- **Exports:** `BmadAdapter`

### `constitution.ts`

- **Path:** `src/core/sdd/constitution.ts`
- **Lines:** 91 | **Size:** 3.5 KB
- **Interfaces:** `ConstitutionTemplateOptions`
- **Functions:** `renderConstitution`
- **Exports:** `ConstitutionTemplateOptions`, `renderConstitution`

### `detector.ts`

- **Path:** `src/core/sdd/detector.ts`
- **Lines:** 63 | **Size:** 2.3 KB
- **Functions:** `detectFrameworks`, `recommendFramework`, `looksBrownfield`, `looksGreenfield`
- **Exports:** `detectFrameworks`, `recommendFramework`

### `framework.ts`

- **Path:** `src/core/sdd/framework.ts`
- **Lines:** 27 | **Size:** 919 B
- **Functions:** `getAdapter`, `listFrameworks`, `defaultFramework`
- **Exports:** `getAdapter`, `listFrameworks`, `defaultFramework`

### `openspec-adapter.ts`

- **Path:** `src/core/sdd/openspec-adapter.ts`
- **Lines:** 260 | **Size:** 8.0 KB
- **Classes:** `OpenSpecAdapter`
- **Functions:** `slugify`, `renderProposal`, `renderDesign`, `renderTasks`, `renderAgentsMd`, `walkMd`
- **Exports:** `OpenSpecAdapter`

### `reconciler.ts`

- **Path:** `src/core/sdd/reconciler.ts`
- **Lines:** 212 | **Size:** 7.6 KB
- **Functions:** `reconcileSpecs`, `listSpecFiles`, `listSourceFiles`, `walkMd`, `walkExt`, `safeRead`, `extractFilePaths`, `insideSpecDir`, `renderDriftReport`
- **Exports:** `reconcileSpecs`, `extractFilePaths`

### `speckit-adapter.ts`

- **Path:** `src/core/sdd/speckit-adapter.ts`
- **Lines:** 203 | **Size:** 5.5 KB
- **Classes:** `SpecKitAdapter`
- **Functions:** `slugify`, `renderSpec`, `renderPlan`, `renderTaskList`
- **Exports:** `SpecKitAdapter`

### `types.ts`

- **Path:** `src/core/sdd/types.ts`
- **Lines:** 114 | **Size:** 3.5 KB
- **Interfaces:** `SddFrameworkInfo`, `SddInitOptions`, `SddInitResult`, `SddNewChangeOptions`, `SddNewChangeResult`, `SddStatusReport`, `SddSyncReport`, `SddDrift`, `SddAdapter`
- **Types:** `SddFramework`
- **Exports:** `SddFramework`, `SddFrameworkInfo`, `SddInitOptions`, `SddInitResult`, `SddNewChangeOptions`, `SddNewChangeResult`, `SddStatusReport`, `SddSyncReport`, `SddDrift`, `SddAdapter`
