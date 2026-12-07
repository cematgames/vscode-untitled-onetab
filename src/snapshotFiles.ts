import * as fs from 'fs/promises';
import * as path from 'path';

export function getTimestamp(): string {
  const now = new Date();

  const pad = (n: number) => String(n).padStart(2, '0');

  return [
    now.getFullYear(),
    pad(now.getMonth() + 1),
    pad(now.getDate())
  ].join('-') + '_' + [
    pad(now.getHours()),
    pad(now.getMinutes()),
    pad(now.getSeconds())
  ].join('-') + `-${String(now.getMilliseconds()).padStart(3, '0')}`;
}

export async function getUniqueFilename(
  snapshotDir: string,
  originalName: string,
  extension: string,
  usedNames: Set<string>
): Promise<string> {
  const safeName = originalName.replace(
    /[<>:"/\\|?*\x00-\x1F]/g,
    '_'
  );

  let filename = `${safeName}.${extension}`;
  let counter = 1;

  while (usedNames.has(filename)) {
    filename = `${safeName}-${++counter}.${extension}`;
  }

  // Also avoid overwriting an existing file.
  while (true) {
    try {
      await fs.access(path.join(snapshotDir, filename));

      filename = `${safeName}-${++counter}.${extension}`;
    } catch {
      break;
    }
  }

  usedNames.add(filename);

  return filename;
}

export async function verifyWrittenFile(
  destination: string,
  expectedContent: string
): Promise<void> {
  const stats = await fs.stat(destination);

  if (!stats.isFile()) {
    throw new Error(
      'The destination exists but is not a regular file.'
    );
  }

  const writtenContent = await fs.readFile(destination, 'utf8');

  if (writtenContent !== expectedContent) {
    throw new Error(
      'The written file contents do not match the original document.'
    );
  }
}
