import { execFileSync } from 'node:child_process';

const zipAndVerify = `
from pathlib import Path
from sys import argv
from zipfile import ZIP_DEFLATED, ZipFile

archive, *paths = argv[1:]
with ZipFile(archive, "x", ZIP_DEFLATED) as output:
    for path in paths:
        output.write(path, path)
with ZipFile(archive) as output:
    if sorted(output.namelist()) != sorted(paths):
        raise ValueError("ZIP inventory differs from the verified files")
    for path in paths:
        if output.read(path) != Path(path).read_bytes():
            raise ValueError("ZIP contents differ at " + path)
`;

export function archiveFiles(archive, directory, files) {
  const python = process.platform === 'win32' ? 'python' : 'python3';
  execFileSync(python, ['-c', zipAndVerify, archive, ...files], { cwd: directory, timeout: 30_000 });
}
