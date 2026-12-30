import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { cpSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { basename, isAbsolute, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { inspectCandidate } from './package-store-candidate.mjs';
import { renderGuide } from './unpacked-guide.mjs';
import { archiveFiles } from './archive.mjs';

const digest = bytes => createHash('sha256').update(bytes).digest('hex');

// Public, dependency-free user bundle; no native binary or installation authority.
// Input is an already-built production candidate, not a rebuild or user profile.
export function packageUnpacked(candidate, output) {
  assert(isAbsolute(candidate ?? '') && isAbsolute(output ?? ''), 'Supply absolute candidate and new output directories');
  assert(!existsSync(output), 'Output already exists; never overwrite a delivery');
  const source = inspectCandidate(join(candidate, 'extension'));
  const build = JSON.parse(readFileSync(join(candidate, 'BUILD.json'), 'utf8'));
  assert.equal(build.contract, 'a0.browser-bridge.store-candidate.v1');
  assert.deepEqual(build.files, source.hashes, 'Candidate differs from its build receipt');
  mkdirSync(output, { mode: 0o700 });
  const root = join(output, 'Agent-Zero-Browser');
  mkdirSync(root);
  cpSync(join(candidate, 'extension'), join(root, 'extension'), { recursive: true, force: false, errorOnExist: true });
  assert.deepEqual(inspectCandidate(join(root, 'extension')).hashes, source.hashes);
  writeFileSync(join(root, 'START-HERE.html'), renderGuide(), { flag: 'wx' });
  writeFileSync(join(root, 'README.txt'), 'Open START-HERE.html in your browser.\n\nExtract this ZIP to a permanent folder. In chrome://extensions enable Developer mode, select Load unpacked, and choose the extension subfolder. Keep it for future Chrome launches.\n\nClick Agent Zero in the Chrome toolbar, enter your instance URL, and sign in with your usual Agent Zero account.\n', { flag: 'wx' });
  cpSync(new URL('../THIRD_PARTY_NOTICES.md', import.meta.url), join(root, 'THIRD_PARTY_NOTICES.md'));
  const files = ['THIRD_PARTY_NOTICES.md', 'README.txt', 'START-HERE.html', ...source.files.map(path => `extension/${path}`)].sort();
  const hashes = files.map(path => ({ path, sha256: digest(readFileSync(join(root, path))) }));
  const receipt = {
    contract: 'a0.browser-bridge.unpacked-bundle.v1', extension_id: build.extension_id,
    version: source.manifest.version, source_sha256: build.source_sha256,
    extension_platforms: ['macos', 'windows', 'linux'],
    store_published: false, full_cross_platform_ready: false, files: hashes,
  };
  writeFileSync(join(root, 'BUNDLE.json'), JSON.stringify(receipt, null, 2) + '\n', { flag: 'wx' });
  files.push('BUNDLE.json');
  const archive = join(output, `agent-zero-browser-${source.manifest.version}-unpacked.zip`);
  archiveFiles(archive, output, files.map(path => `Agent-Zero-Browser/${path}`));
  assert.deepEqual(inspectCandidate(join(candidate, 'extension')).hashes, source.hashes, 'Input changed during packaging');
  const sha256 = digest(readFileSync(archive));
  writeFileSync(join(output, 'SHA256SUMS'), `${sha256}  ${basename(archive)}\n`, { flag: 'wx' });
  return { archive, sha256, ...receipt };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    assert.equal(process.argv.length, 4, 'Usage: node scripts/package-unpacked.mjs CANDIDATE_DIRECTORY NEW_OUTPUT_DIRECTORY');
    const result = packageUnpacked(process.argv[2], process.argv[3]);
    console.log(JSON.stringify({ archive: result.archive, sha256: result.sha256, full_cross_platform_ready: false }));
  } catch (error) { console.error(`Unpacked packaging stopped: ${error.message}`); process.exitCode = 1; }
}
