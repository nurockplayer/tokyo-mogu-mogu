import { spawnSync } from 'node:child_process';
import { mkdir, mkdtemp, rm, symlink, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { expect, it, vi } from 'vitest';
import { FIELDWORK_MEDIA } from '../src/data/fieldwork-media';
import { checkJourneyAdmission } from '../src/data/journey-admission';
import { JOURNEY_RECORDS } from '../src/data/journey-records';
import * as factual from '../src/features/netlify-parity/factual-presentation';
import { referenceAssetFiles, referenceCopy } from '../src/features/netlify-parity/content';
import { checkReleaseArtifact } from './release-artifact-check';

it.each(['package script', 'symlinked entry'])('rejects a bad artifact through the %s', async (invocation) => {
  const fixture = await mkdtemp(join(tmpdir(), 'release-artifact-cli-'));
  try {
    const dist = join(fixture, 'dist');
    await mkdir(dist);
    await writeFile(join(dist, 'index.html'), '<!doctype html>');
    await writeFile(join(dist, 'catalog.json'), '{}');

    let args = ['data:release-artifact', dist];
    if (invocation === 'symlinked entry') {
      const entry = join(fixture, 'check-release-artifact.ts');
      await symlink(fileURLToPath(new URL('./check-release-artifact.ts', import.meta.url)), entry);
      args = ['exec', 'tsx', entry, dist];
    }
    const result = spawnSync('pnpm', args, { encoding: 'utf8', timeout: 25_000 });
    expect(result.error).toBeUndefined();
    expect(result).toMatchObject({
      status: 1,
      stderr: expect.stringMatching(/Unexpected standalone catalog data file \[1\]\s+catalog\.json/),
      stdout: expect.stringContaining('Release artifact FAIL (2 files inspected).'),
    });
  } finally {
    await rm(fixture, { force: true, recursive: true });
  }
}, 30_000);

it('rejects short names, shortened copy and interpolated copy in public chunks', async () => {
  const dist = await mkdtemp(join(tmpdir(), 'release-artifact-'));
  const stdout = vi.spyOn(console, 'log').mockImplementation(() => {});
  const stderr = vi.spyOn(console, 'error').mockImplementation(() => {});
  try {
    const now = new Date();
    const ids = JOURNEY_RECORDS.filter((record) => checkJourneyAdmission(record, now).admitted)
      .map(({ journey }) => journey.id);
    await writeFile(join(dist, 'index.html'), `<script>window.journeys = ${JSON.stringify(ids)}</script>`);
    await writeFile(join(dist, 'shell.js'), 'export const departure = "Tokyo Station", town = "Okutama Town";');

    // Demo Spot copy with no associated denied IDs or assets in these chunks.
    await writeFile(join(dist, 'name.js'), 'export default "奧冰川神社";');
    await writeFile(join(dist, 'excerpt.js'), 'export default "discovering Okutama visitor information";');
    await writeFile(join(dist, 'template.js'), 'export default (label) => `${label}: Meet local history near Okutama Station`;');

    const code = checkReleaseArtifact(dist, {
      admittedIds: new Set(ids),
      factual,
      content: { referenceAssetFiles, referenceCopy },
      fieldworkMedia: FIELDWORK_MEDIA,
    });
    expect({ code, stderr: stderr.mock.calls.flat().join('\n'), stdout: stdout.mock.calls.flat().join('\n') }).toMatchObject({
      code: 1,
      stderr: expect.stringMatching(/Excluded or demo text \[3\](?=[\s\S]+excerpt\.js)(?=[\s\S]+name\.js)(?=[\s\S]+template\.js)/),
      stdout: expect.stringContaining('Release artifact FAIL'),
    });
  } finally {
    stdout.mockRestore();
    stderr.mockRestore();
    await rm(dist, { force: true, recursive: true });
  }
}, 30_000);
