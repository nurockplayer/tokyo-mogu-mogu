import { execFile } from 'node:child_process';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { promisify } from 'node:util';
import { expect, it } from 'vitest';
import { checkJourneyAdmission } from '../src/data/journey-admission';
import { JOURNEY_RECORDS } from '../src/data/journey-records';

const run = promisify(execFile);

it('rejects short names, shortened copy and interpolated copy in public chunks', async () => {
  const dist = await mkdtemp(join(tmpdir(), 'release-artifact-'));
  try {
    const now = new Date();
    const ids = JOURNEY_RECORDS.filter((record) => checkJourneyAdmission(record, now).admitted)
      .map(({ journey }) => journey.id);
    await writeFile(join(dist, 'index.html'), `<script>window.journeys = ${JSON.stringify(ids)}</script>`);
    await expect(run('pnpm', ['--silent', 'data:release-artifact', dist])).resolves.toMatchObject({
      stdout: expect.stringContaining('Release artifact PASS'),
    });

    // Demo Spot copy with no associated denied IDs or assets in these chunks.
    await writeFile(join(dist, 'name.js'), 'export default "奧冰川神社";');
    await writeFile(join(dist, 'excerpt.js'), 'export default "discovering Okutama visitor information";');
    await writeFile(join(dist, 'template.js'), 'export default (label) => `${label}: Meet local history near Okutama Station`;');

    await expect(run('pnpm', ['--silent', 'data:release-artifact', dist])).rejects.toMatchObject({
      code: 1,
      stderr: expect.stringMatching(/Excluded or demo text \[3\](?=[\s\S]+excerpt\.js)(?=[\s\S]+name\.js)(?=[\s\S]+template\.js)/),
      stdout: expect.stringContaining('Release artifact FAIL'),
    });
  } finally {
    await rm(dist, { force: true, recursive: true });
  }
}, 30_000);
