import { readdirSync, readFileSync } from 'node:fs';
import { join, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';

const src = fileURLToPath(new URL('../src/', import.meta.url));
const ui = join('components', 'ui') + sep;

for (const file of readdirSync(src, { recursive: true })) {
  if (file.startsWith(ui) || !/\.[cm]?[jt]sx?$/.test(file)) continue;

  const source = readFileSync(join(src, file), 'utf8');
  const { importedFiles } = ts.preProcessFile(source, true, true);
  for (const { fileName, pos } of importedFiles) {
    if (
      fileName !== '@base-ui/react' &&
      !fileName.startsWith('@base-ui/react/')
    ) {
      continue;
    }

    const line = source.slice(0, pos).split('\n').length;
    console.error(
      `src/${file}:${line} imports ${fileName}. Use a shadcn primitive from @/components/ui/ or add it there first.`,
    );
    process.exitCode = 1;
  }
}
