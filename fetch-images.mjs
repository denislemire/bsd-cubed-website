// SPDX-License-Identifier: BSD-2-Clause
import {createHash} from 'node:crypto';
import {readFile, writeFile} from 'node:fs/promises';

const images = JSON.parse(await readFile(new URL('./images.json', import.meta.url), 'utf8'));
const digest = bytes => createHash('sha256').update(bytes).digest('hex');

for (const [name, sha] of Object.entries(images)) {
  if (!/^[a-z0-9-]+\.png$/.test(name) || !/^[0-9a-f]{64}$/.test(sha)) {
    throw new Error('Invalid image manifest entry: ' + name);
  }
  const path = new URL('./public/assets/' + name, import.meta.url);
  try {
    if (digest(await readFile(path)) === sha) continue;
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
  }
  const response = await fetch('https://pkg.bsd3.sh/website/assets/' + sha + '.png',
    {signal: AbortSignal.timeout(30000)});
  if (!response.ok) throw new Error(name + ': HTTP ' + response.status);
  const bytes = new Uint8Array(await response.arrayBuffer());
  if (digest(bytes) !== sha) throw new Error('Checksum mismatch for ' + name);
  await writeFile(path, bytes);
}
