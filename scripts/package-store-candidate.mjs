import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { existsSync, lstatSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { dirname, isAbsolute, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { archiveFiles } from './archive.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const productionIdentity = JSON.parse(readFileSync(join(root, 'src/production-identity.json'), 'utf8'));
const digest = bytes => createHash('sha256').update(bytes).digest('hex');
const inputs = ['package.json', 'package-lock.json', 'vite.config.ts', 'src', 'public', 'options.html', 'sidepanel.html'];

export function fingerprint(root, names) {
  const entries = [];
  function visit(relative) {
    const path = join(root, relative);
    const info = lstatSync(path);
    assert(!info.isSymbolicLink(), `Source links are not packaged: ${relative}`);
    if (info.isDirectory()) {
      for (const name of readdirSync(path).sort()) visit(join(relative, name));
    } else {
      assert(info.isFile(), `Not a regular source file: ${relative}`);
      entries.push([relative, digest(readFileSync(path))]);
    }
  }
  for (const name of names) visit(name);
  return digest(JSON.stringify(entries));
}

// This validates packaging, not publisher ownership, platform signing or runtime readiness.
export function inspectCandidate(directory) {
  assert(lstatSync(directory).isDirectory() && !lstatSync(directory).isSymbolicLink());
  const files = [];
  function visit(relative = '') {
    for (const name of readdirSync(join(directory, relative)).sort()) {
      assert(/^[A-Za-z0-9_-][A-Za-z0-9_.-]*$/.test(name), 'Unexpected package filename');
      const path = relative ? `${relative}/${name}` : name;
      const info = lstatSync(join(directory, path));
      assert(!info.isSymbolicLink(), 'Package symlinks are forbidden');
      if (info.isDirectory()) {
        assert(['assets', 'fonts', 'icons', 'licenses'].includes(path), 'Unexpected package directory');
        visit(path);
      } else {
        assert(info.isFile() && info.nlink === 1 && info.size <= 10 * 1024 * 1024, 'Invalid package file');
        assert(/^(manifest\.json|(?:options|sidepanel)\.html|service-worker-loader\.js|assets\/[A-Za-z0-9_.-]+\.(?:js|css)|icons\/icon(?:16|48|128)\.png|fonts\/rubik-(?:variable\.ttf|OFL\.txt)|licenses\/(?:preact|material-symbols)-LICENSE\.txt)$/.test(path), 'Unexpected packaged content');
        files.push(path);
      }
    }
  }
  visit();
  assert(files.length > 0 && files.length <= 128, 'Unexpected package file count');
  const manifest = JSON.parse(readFileSync(join(directory, 'manifest.json'), 'utf8'));
  assert.equal(manifest.manifest_version, 3);
  assert.equal(manifest.name, 'Agent Zero Chrome Bridge');
  assert.equal(manifest.key, productionIdentity.manifest_public_key, 'Only the verified production public key may enter the store candidate');
  const keyHash = digest(Buffer.from(manifest.key, 'base64'));
  assert.equal(keyHash, productionIdentity.public_key_sha256);
  assert.equal(keyHash.slice(0, 32).replace(/[0-9a-f]/g, digit => String.fromCharCode(97 + parseInt(digit, 16))), productionIdentity.extension_id);
  assert.equal(manifest.content_scripts, undefined);
  assert.equal(manifest.action?.default_popup, undefined);
  assert.equal(manifest.update_url, undefined);
  assert(Number(manifest.minimum_chrome_version) >= 120);
  assert(typeof manifest.description === 'string' && manifest.description.length <= 132);
  assert(/^\d+(?:\.\d+){0,3}$/.test(manifest.version));
  assert.equal(manifest.background?.type, 'module');
  assert.deepEqual([...manifest.permissions].sort(), ['activeTab', 'scripting', 'sidePanel', 'storage']);
  assert.equal(manifest.host_permissions, undefined);
  assert.deepEqual(manifest.optional_host_permissions, ['http://*/*', 'https://*/*']);
  assert.equal(manifest.incognito, 'not_allowed');
  assert.equal(manifest.externally_connectable, undefined);
  const [pageRuntime] = manifest.web_accessible_resources ?? [];
  assert.equal(manifest.web_accessible_resources?.length, 1, 'Only the packaged page runtime may be imported');
  assert.deepEqual(pageRuntime.matches, ['http://*/*', 'https://*/*']);
  const resources = [...pageRuntime.resources].sort();
  assert.equal(resources.length, 2);
  assert.match(resources[0], /^assets\/chrome-contract-[A-Za-z0-9_-]+\.js$/);
  assert.match(resources[1], /^assets\/tab-page\.ts-[A-Za-z0-9_-]+\.js$/);
  assert(resources.every(path => files.includes(path)), 'Missing packaged page runtime');
  for (const reference of [manifest.background.service_worker, manifest.options_page,
    manifest.side_panel?.default_path, ...Object.values(manifest.icons ?? {}),
    ...Object.values(manifest.action?.default_icon ?? {}),
    'fonts/rubik-variable.ttf', 'fonts/rubik-OFL.txt', 'licenses/preact-LICENSE.txt',
    'licenses/material-symbols-LICENSE.txt']) {
    assert(files.includes(reference), 'Missing manifest, font or license file');
  }
  for (const size of [16, 48, 128]) {
    const png = readFileSync(join(directory, `icons/icon${size}.png`));
    assert(png.length >= 33 && png.subarray(0, 8).equals(Buffer.from('89504e470d0a1a0a', 'hex')));
    assert.equal(png.subarray(12, 16).toString('ascii'), 'IHDR');
    assert.equal(png.readUInt32BE(16), size);
    assert.equal(png.readUInt32BE(20), size);
  }
  return { manifest, files, hashes: files.map(path => ({ path, sha256: digest(readFileSync(join(directory, path))) })) };
}

export function packageCandidate(output) {
  assert(isAbsolute(output ?? ''), 'Supply one new absolute output directory');
  assert(!existsSync(output), 'Output already exists; never overwrite a release artifact');
  const before = fingerprint(root, inputs);
  mkdirSync(output, { mode: 0o700 });
  const candidate = join(output, 'extension');
  execFileSync(process.execPath, [join(root, 'node_modules/vite/bin/vite.js'), 'build', '--mode', 'production', '--outDir', candidate], { cwd: root, stdio: 'inherit', timeout: 120_000 });
  assert.equal(fingerprint(root, inputs), before, 'Sources changed during build; output is incomplete');
  const inspected = inspectCandidate(candidate);
  const name = `agent-zero-chrome-bridge-${inspected.manifest.version}-store-candidate.zip`;
  const archive = join(output, name);
  archiveFiles(archive, candidate, inspected.files);
  const sha256 = digest(readFileSync(archive));
  writeFileSync(join(output, 'BUILD.json'), JSON.stringify({
    contract: 'a0.browser-bridge.store-candidate.v1', version: inspected.manifest.version,
    submitted: false, production_ready: false, source_sha256: before,
    archive: name, archive_sha256: sha256, files: inspected.hashes,
    extension_id: productionIdentity.extension_id, store_status: productionIdentity.store_status,
    remaining: ['runtime_acceptance', 'store_review_and_listing_assets'],
  }, null, 2) + '\n', { flag: 'wx' });
  writeFileSync(join(output, 'SHA256SUMS'), `${sha256}  ${name}\n`, { flag: 'wx' });
  console.log(JSON.stringify({ archive, sha256, submitted: false, production_ready: false }));
  return { archive, sha256 };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    assert.equal(process.argv.length, 3, 'Usage: node scripts/package-store-candidate.mjs NEW_ABSOLUTE_DIRECTORY');
    packageCandidate(process.argv[2]);
  } catch (error) {
    console.error(`Store candidate packaging stopped: ${error.message}`);
    process.exitCode = 1;
  }
}
