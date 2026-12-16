import type { ConfigService } from '@nestjs/config';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { PhotoStorage } from './photo-storage.service.js';

describe('PhotoStorage', () => {
  let dir: string;
  let storage: PhotoStorage;

  beforeEach(async () => {
    dir = await mkdtemp(join(tmpdir(), 'dexa-uploads-'));
    storage = new PhotoStorage({ get: () => dir } as unknown as ConfigService);
    await storage.onModuleInit();
  });

  afterEach(() => rm(dir, { recursive: true, force: true }));

  it('saves under yyyy/mm (Jakarta) with a random name, and removes', async () => {
    // 31 Dec 2026 20:00 UTC is already 1 Jan 2027 in Jakarta.
    const path = await storage.save(Buffer.from('img'), 'jpg', new Date('2026-12-31T20:00:00Z'));

    expect(path).toMatch(/^2027\/01\/[0-9a-f-]{36}\.jpg$/);
    expect(await readFile(join(dir, path), 'utf8')).toBe('img');

    await storage.remove(path);
    await expect(readFile(join(dir, path))).rejects.toThrow();
    await expect(storage.remove(path)).resolves.toBeUndefined(); // already gone: no error
  });

  it('never resolves a path outside the upload directory', () => {
    expect(() => storage.resolve('../secrets.env')).toThrow('Photo file not found');
    expect(() => storage.resolve('2026/../../x.jpg')).toThrow();
    expect(storage.resolve('2026/12/a.jpg')).toBe(join(dir, '2026', '12', 'a.jpg'));
  });

  it('installs the seed photos used by the demo attendance', async () => {
    expect((await storage.open('seed/wfh-1.jpg')).size).toBeGreaterThan(0);
  });
});
