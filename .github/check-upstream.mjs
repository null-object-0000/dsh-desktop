import { readFileSync } from 'node:fs';
import { createHash, createHmac } from 'node:crypto';
import { isDeepStrictEqual } from 'node:util';

const baseline = JSON.parse(readFileSync(new URL('upstream.json', import.meta.url)));
const env = process.env;
async function json(url, github = false) {
  const headers = github && env.GH_TOKEN ? { Authorization: 'Bearer ' + env.GH_TOKEN } : {};
  const res = await fetch(url, { headers, redirect: 'error', signal: AbortSignal.timeout(30000) });
  if (!res.ok) throw Error(url + ' HTTP ' + res.status);
  return res.json();
}
const api = path => json('https://api.github.com/repos/' + path, true);
function valid(value, pattern) {
  if (typeof value !== 'string' || !pattern.test(value)) throw Error('Invalid upstream metadata');
  return value;
}
const sha = /^[0-9a-f]{40}$/;
async function inspect() {
  if ('cli' in baseline) {
    const [npm, release, head] = await Promise.all([
      json('https://registry.npmjs.org/@vibe-cafe%2fvibe-usage/latest'),
      api('vibe-cafe/vibe-usage-app/releases/latest'),
      api('vibe-cafe/vibe-usage-app/commits/HEAD'),
    ]);
    return { cli: valid(npm.version, /^\d+\.\d+\.\d+$/),
      macRelease: valid(release.tag_name, /^v?\d+\.\d+\.\d+$/), macHead: valid(head.sha, sha) };
  }
  const tags = await api('deepseek-ai/deepseek-harness/tags?per_page=100');
  const latest = tags.find(t => /^dsh-v\d+\.\d+\.\d+(-[\w.-]+)?$/.test(t.name));
  if (!latest) throw Error('Missing DSH tag');
  return { tag: latest.name, commit: valid(latest.commit.sha, sha) };
}
const current = await inspect();
const repository = 'null-object-0000/' + ('cli' in baseline ? 'vibe-usage-linux' : 'dsh-desktop');
const delivery = createHash('sha256').update(JSON.stringify({repository, current})).digest('hex');
const changed = !isDeepStrictEqual(current, baseline);
console.log(JSON.stringify({repository, current, changed, delivery}));

if (env.GITHUB_OUTPUT) {
  const { appendFileSync } = await import('node:fs');
  appendFileSync(env.GITHUB_OUTPUT, `changed=${changed}\ndelivery=${delivery}\n`);
}
if (process.argv.includes('--send')) {
  const smoke = env.SMOKE === 'true';
  if (!smoke && (!changed || delivery !== env.EXPECTED)) throw Error('Upstream changed during check; retry');
  if (env.GITHUB_REPOSITORY !== repository) throw Error('Unexpected repository');
  const url = new URL(env.HOOK_URL);
  if (url.protocol !== 'https:' || !env.HOOK_KEY) throw Error('Missing HTTPS endpoint or key');
  const body = JSON.stringify({ repository: smoke ? 'filter-test' : repository,
    delivery: smoke ? 'test-' + env.GITHUB_RUN_ID : delivery, current });
  const signature = createHmac('sha256', env.HOOK_KEY).update(body).digest('hex');
  try {
    const r = await fetch(url, { method: 'POST', redirect: 'error', signal: AbortSignal.timeout(30000),
      headers: { 'Content-Type': 'application/json', 'X-Hub-Signature-256': 'sha256=' + signature }, body });
    if (r.status !== 202 || !(await r.json()).deliveryId) throw Error();
  } catch {
    throw Error('T3 did not confirm receipt. Check relay and signature.');
  }
  console.log(smoke ? 'Signed filter test accepted' : 'T3 confirmed receipt');
}
