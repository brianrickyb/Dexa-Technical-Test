import { toJakartaDate } from '@dexa/shared';
import { Injectable, Logger, NotFoundException, type OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { randomUUID } from 'node:crypto';
import { createReadStream, type ReadStream } from 'node:fs';
import { copyFile, mkdir, readdir, stat, unlink, writeFile } from 'node:fs/promises';
import { dirname, join, resolve, sep } from 'node:path';

/** Sample photos for the seeded attendance (compiled into dist/assets/seed). */
const SEED_ASSETS_DIR = join(import.meta.dirname, '..', 'assets', 'seed');

/**
 * Attendance photos on local disk (a Docker volume in compose). Files are written
 * under <UPLOAD_DIR>/<yyyy>/<mm>/<uuid>.<ext>; only that relative path travels to
 * attendance-service, never the bytes. The directory is not served statically:
 * photos are read back through an authorized endpoint.
 */
@Injectable()
export class PhotoStorage implements OnModuleInit {
  private readonly logger = new Logger(PhotoStorage.name);
  readonly root: string;

  constructor(config: ConfigService) {
    this.root = resolve(config.get<string>('UPLOAD_DIR', 'uploads'));
  }

  async onModuleInit(): Promise<void> {
    await mkdir(this.root, { recursive: true });
    await this.installSeedPhotos();
  }

  /** Stores the bytes under a fresh random name and returns the relative path. */
  async save(bytes: Buffer, extension: string, now = new Date()): Promise<string> {
    const [year, month] = toJakartaDate(now).split('-');
    const relativePath = `${year}/${month}/${randomUUID()}.${extension}`;
    const absolutePath = this.resolve(relativePath);
    await mkdir(dirname(absolutePath), { recursive: true });
    await writeFile(absolutePath, bytes, { flag: 'wx' });
    return relativePath;
  }

  async remove(relativePath: string): Promise<void> {
    try {
      await unlink(this.resolve(relativePath));
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'ENOENT') {
        this.logger.warn(`Could not delete ${relativePath}: ${(error as Error).message}`);
      }
    }
  }

  async open(relativePath: string): Promise<{ stream: ReadStream; size: number }> {
    const absolutePath = this.resolve(relativePath);
    try {
      const info = await stat(absolutePath);
      return { stream: createReadStream(absolutePath), size: info.size };
    } catch {
      throw new NotFoundException('Photo file not found');
    }
  }

  /** Absolute path for a stored relative path, refusing anything that escapes the root. */
  resolve(relativePath: string): string {
    const absolutePath = resolve(this.root, relativePath);
    if (!absolutePath.startsWith(this.root + sep)) {
      throw new NotFoundException('Photo file not found');
    }
    return absolutePath;
  }

  private async installSeedPhotos(): Promise<void> {
    const target = join(this.root, 'seed');
    try {
      const files = await readdir(SEED_ASSETS_DIR);
      await mkdir(target, { recursive: true });
      await Promise.all(
        files.map((file) =>
          copyFile(join(SEED_ASSETS_DIR, file), join(target, file)).catch(() => undefined),
        ),
      );
    } catch (error) {
      this.logger.warn(`Seed photos not installed: ${(error as Error).message}`);
    }
  }
}
