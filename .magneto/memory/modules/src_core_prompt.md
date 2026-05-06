# Module: src/core/prompt

- **Files:** 4
- **Total lines:** 938
- **Total size:** 26.9 KB

## Exports

- `RankableFile`
- `RankedFile`
- `RankOptions`
- `rankFiles`
- `selectWithinBudget`
- `extractKeywords`
- `CompressContextOptions`
- `CompressedFile`
- `CompressedContext`
- `compressContext`
- `parseCompressionLevel`
- `PrepareCompressionOptions`
- `PrepareCompressionResult`
- `prepareRunnerCompression`
- `CompressionLevel`
- `CompressionOptions`
- `CompressionResult`
- `compressContent`

## Dependencies

### External
- `path`
- `fs`

### Internal
- `../context`

## Files

### `file-ranker.ts`

- **Path:** `src/core/prompt/file-ranker.ts`
- **Lines:** 235 | **Size:** 6.9 KB
- **Interfaces:** `RankableFile`, `RankedFile`, `RankOptions`
- **Functions:** `rankFiles`, `selectWithinBudget`, `scoreFile`, `countOccurrences`, `extractKeywords`, `splitIdentifier`, `clamp`
- **Exports:** `RankableFile`, `RankedFile`, `RankOptions`, `rankFiles`, `selectWithinBudget`, `extractKeywords`

### `index.ts`

- **Path:** `src/core/prompt/index.ts`
- **Lines:** 158 | **Size:** 4.5 KB
- **Interfaces:** `CompressContextOptions`, `CompressedFile`, `CompressedContext`
- **Functions:** `compressContext`, `refHints`, `parseCompressionLevel`
- **Exports:** `CompressContextOptions`, `CompressedFile`, `CompressedContext`, `compressContext`, `parseCompressionLevel`

### `runner-prepare.ts`

- **Path:** `src/core/prompt/runner-prepare.ts`
- **Lines:** 127 | **Size:** 3.6 KB
- **Interfaces:** `PrepareCompressionOptions`, `PrepareCompressionResult`
- **Functions:** `prepareRunnerCompression`
- **Exports:** `PrepareCompressionOptions`, `PrepareCompressionResult`, `prepareRunnerCompression`

### `structural-compressor.ts`

- **Path:** `src/core/prompt/structural-compressor.ts`
- **Lines:** 418 | **Size:** 12.0 KB
- **Interfaces:** `CompressionOptions`, `CompressionResult`
- **Types:** `CompressionLevel`, `Language`
- **Functions:** `compressContent`, `inferLanguage`, `stripBannerComment`, `stripBlockComments`, `removeCStyleBlockComments`, `stripLineComments`, `findUnquoted`, `stripImportBlock`, `collapseBlankLines`
- **Exports:** `CompressionLevel`, `CompressionOptions`, `CompressionResult`, `compressContent`
