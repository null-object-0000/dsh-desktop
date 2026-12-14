/** Render release notes from a build manifest produced by scripts/build-tag.sh. */
import { readFileSync } from 'node:fs'

const manifestPath = process.argv[2]
if (!manifestPath) throw new Error('usage: release-notes.mjs <manifest.json>')
const manifest = JSON.parse(readFileSync(manifestPath, 'utf8'))

const lines = [
  `Unofficial Linux build of DeepSeek Harness Desktop, built from upstream tag \`${manifest.upstreamTag}\`.`,
  '',
  `- package: \`${manifest.packageName} ${manifest.packageVersion}\` (${manifest.architecture})`,
  `- channel: ${manifest.channel}`,
  `- upstream commit: \`${manifest.upstreamCommit}\``,
  '',
  'Artifacts:',
  ...manifest.artifacts.map(artifact =>
    `- \`${artifact.file}\` — ${(artifact.size / 1024 / 1024).toFixed(1)} MB, sha256 \`${artifact.sha256}\``),
  '',
  'Linux packaging includes Debian and AppImage builds, tray support and standard desktop icons.',
  'CI verifies image decoding and resizing against the packaged Electron runtime.',
  '',
  'Unofficial community packaging.',
]
process.stdout.write(`${lines.join('\n')}\n`)
