import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { expect, it, vi } from 'vitest';
import { FIELDWORK_MEDIA } from '../src/data/fieldwork-media';
import { checkJourneyAdmission } from '../src/data/journey-admission';
import { JOURNEY_RECORDS } from '../src/data/journey-records';
import * as factual from '../src/features/netlify-parity/factual-presentation';
import { referenceAssetFiles, referenceCopy } from '../src/features/netlify-parity/content';
import { checkReleaseArtifact } from './check-release-artifact';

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
