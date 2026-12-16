// Database backups made with PostgreSQL's own tools, pg_dump and pg_restore.
import { execFile } from 'node:child_process';
import { mkdir, readdir, stat, unlink } from 'node:fs/promises';
import path from 'node:path';
import { promisify } from 'node:util';
import { env } from '../../../config/env.js';
import { prisma } from '../../../core/prisma.js';
import { audit } from '../../../core/audit.js';
import { AppError, badRequest, notFound } from '../../../core/errors.js';

const run = promisify(execFile);
const FOLDER = path.resolve('storage/backups');
const KEEP_DAILY = 14;
const NAME = /^vint-(daily|manual|before-restore)-[\dT-]+\.dump$/;

// The password goes through an environment variable, so it never appears in the
// computer's list of running commands.
function connection() {
  const url = new URL(env.DATABASE_URL);
  return {
    database: decodeURIComponent(url.pathname.slice(1)),
    options: {
      env: {
        ...process.env,
        PGHOST: url.hostname,
        PGPORT: url.port || '5432',
        PGUSER: decodeURIComponent(url.username),
        PGPASSWORD: decodeURIComponent(url.password),
        ...(url.searchParams.get('sslmode') ? { PGSSLMODE: url.searchParams.get('sslmode') } : {}),
      },
      maxBuffer: 10 * 1024 * 1024,
      windowsHide: true,
    },
  };
}

async function runTool(tool, args) {
  try {
    await run(path.join(env.PG_BIN, tool), args, connection().options);
  } catch (error) {
    console.error(`${tool} failed:`, error.stderr || error.message);
    throw new AppError(500, 'BACKUP_FAILED', error.code === 'ENOENT'
      ? `${tool} was not found. Check PG_BIN in the backend .env file.`
      : `${tool} could not finish. The server log has the details.`);
  }
}

export async function createBackup(kind = 'manual') {
  await mkdir(FOLDER, { recursive: true });
  const name = `vint-${kind}-${new Date().toISOString().slice(0, 23).replace(/[:.]/g, '-')}.dump`;
  const file = path.join(FOLDER, name);
  try {
    await runTool('pg_dump', ['--format=custom', '--no-owner', '--schema=public', `--file=${file}`, connection().database]);
  } catch (error) {
    await unlink(file).catch(() => {}); // never leave a half-written backup
    throw error;
  }
  if (kind === 'daily') await removeOldDailyBackups();
  return describe(name);
}

async function describe(name) {
  const info = await stat(path.join(FOLDER, name));
  return { name, kind: name.match(NAME)[1], size: info.size, createdAt: info.mtime };
}

export async function listBackups() {
  await mkdir(FOLDER, { recursive: true });
  const names = (await readdir(FOLDER)).filter((name) => NAME.test(name));
  const backups = await Promise.all(names.map(describe));
  return backups.sort((a, b) => b.createdAt - a.createdAt);
}

async function removeOldDailyBackups() {
  const daily = (await listBackups()).filter((backup) => backup.kind === 'daily');
  for (const backup of daily.slice(KEEP_DAILY)) await unlink(path.join(FOLDER, backup.name));
}

export async function backupIfOlderThanADay() {
  const [latest] = (await listBackups()).filter((backup) => backup.kind === 'daily');
  if (!latest || Date.now() - latest.createdAt > 24 * 60 * 60 * 1000) await createBackup('daily');
}

/** Checks the name so a request can never reach a file outside the folder. */
export async function backupPath(name) {
  if (!NAME.test(name)) throw notFound('Backup');
  const file = path.join(FOLDER, name);
  await stat(file).catch(() => { throw notFound('Backup'); });
  return file;
}

export async function restoreBackup(req, name, confirmation) {
  const file = await backupPath(name);
  if (confirmation !== name) throw badRequest('Type the backup name exactly to confirm.', { confirmation: 'The name does not match.' });
  const safety = await createBackup('before-restore');
  // One transaction: if any step fails, the database stays as it was.
  await runTool('pg_restore', [
    '--clean', '--if-exists', '--no-owner', '--single-transaction', '--exit-on-error',
    `--dbname=${connection().database}`, file,
  ]);
  const admin = await prisma.user.findUnique({ where: { id: req.user.id } });
  await audit({ ip: req.ip, user: admin ? { id: admin.id } : null }, {
    action: 'BACKUP_RESTORED', entity: 'Backup', entityId: name, newValues: { safetyBackup: safety.name },
  });
  return { safetyBackup: safety.name };
}
