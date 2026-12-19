import assert from 'node:assert/strict';
import worker from './src/worker.mjs';

const env = {PACKAGES: {get: async key => ({body: key})}};
const get = (query, method = 'GET') => worker.fetch(
  new Request('https://bsd3.sh/api/releases' + query, {method}), env);
assert.equal(await (await get('')).text(), 'releases.json');
assert.equal(await (await get('?major=15')).text(), 'releases.json');
assert.equal(await (await get('?major=16')).text(), 'releases-16.json');
assert.equal((await get('?major=17')).status, 400);
assert.equal((await get('?major=16', 'POST')).status, 405);
assert.equal(await (await get('?major=16', 'HEAD')).text(), '');

assert.equal((await get('?major=16', 'DELETE')).status, 405);
assert.equal(await (await worker.fetch(new Request('https://bsd3.sh/api/releases'), {
  PACKAGES: {get: async () => null},
})).text(), '{"release":null}');

const elements = new Map();
class Element {
  children = [];
  append(child) { this.children.push(child); }
  replaceChildren() { this.children = []; }
  get text() { return [this.textContent, ...this.children.map(c => c.text)].join(' '); }
}
globalThis.document = {
  createElement: () => new Element(),
  querySelector(id) {
    if (!elements.has(id)) elements.set(id, new Element());
    return elements.get(id);
  },
};
for (const major of ['15', '16']) {
  assert.equal(await (await get(`?major=${major}&arch=aarch64`)).text(), `releases-${major}-aarch64.json`);
}
for (const query of ['?arch=arm', '?arch=', '?arch=amd64&arch=aarch64', '?major=15&major=16']) {
  assert.equal((await get(query)).status, 400);
}
const release = (major, arch = 'amd64') => ({
  abi: `FreeBSD:${major}:${arch}`, snapshot: 'a'.repeat(40) + '-1',
  base: major === '16' ? '16.0-CURRENT' : '15.2-RELEASE', keySha256: 'b'.repeat(64),
});
globalThis.fetch = async path => {
  const params = new URL(path, 'https://bsd3.sh').searchParams;
  return Response.json({release: release(params.get('major'), params.get('arch'))});
};
await import('./public/assets/releases.mjs');
for (const major of ['15', '16']) {
  const arm = elements.get(`#release-${major}-aarch64-details`);
  assert.ok(arm.text.includes(`https://pkg.bsd3.sh/FreeBSD:${major}:aarch64/`));
  assert.ok(!arm.text.includes(':amd64'));
  assert.match(arm.text, /testing on real hardware/);
  assert.ok(arm.children.some(child => child.children.some(link =>
    link.href === 'https://github.com/denislemire/bsd-cubed/issues/new')));
  const details = elements.get(`#release-${major}-details`);
  const {abi} = release(major);
  assert.ok(details.text.includes(`test "$(pkg config ABI)" = '${abi}' &&`));
  assert.ok(details.text.includes(`https://pkg.bsd3.sh/${abi}/`));
}
globalThis.fetch = async () => Response.json({release: release('15')});
await import('./public/assets/releases.mjs?wrong-abi');
assert.match(elements.get('#release-16-message').text, /unavailable/);
