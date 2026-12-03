import { execFileSync } from 'node:child_process';
import { resolve } from 'node:path';
import { createServer } from 'vite';
import { checkReleaseArtifact, type ArtifactSources } from './release-artifact-check';

const dist = resolve(process.argv[2] ?? 'dist');
const decisions = JSON.parse(execFileSync('pnpm', ['--silent', 'data:journey-admission', '--json'], {
  encoding: 'utf8',
})) as { id: string; admitted: boolean }[];
const admittedIds = new Set(decisions.filter(({ admitted }) => admitted).map(({ id }) => id));
const loader = await createServer({ configFile: false, server: { middlewareMode: true, watch: null, ws: false } });
try {
  const factual = await loader.ssrLoadModule('/src/features/netlify-parity/factual-presentation.ts') as ArtifactSources['factual'];
  const content = await loader.ssrLoadModule('/src/features/netlify-parity/content.ts') as ArtifactSources['content'];
  const { FIELDWORK_MEDIA } = await loader.ssrLoadModule('/src/data/fieldwork-media.ts') as
    typeof import('../src/data/fieldwork-media');
  process.exitCode = checkReleaseArtifact(dist, { admittedIds, factual, content, fieldworkMedia: FIELDWORK_MEDIA });
} finally {
  await loader.close();
}
