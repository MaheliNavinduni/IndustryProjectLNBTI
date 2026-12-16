import { created, ok } from '../../../core/http.js';
import { audit } from '../../../core/audit.js';
import * as users from '../services/user.service.js';
import * as roles from '../services/role.service.js';
import * as logs from '../services/audit.service.js';
import * as settings from '../services/settings.service.js';
import * as backups from '../services/backup.service.js';
import { adminDashboard } from '../services/dashboard.service.js';

export const dashboard = async (req, res) => ok(res, await adminDashboard());

// Accounts
export async function listUsers(req, res) {
  const result = await users.listUsers(req.valid.query);
  ok(res, result.users, result.meta);
}
export const createStaff = async (req, res) => created(res, await users.createStaff(req, req.valid.body));
export const updateStaff = async (req, res) => ok(res, await users.updateStaff(req, req.valid.params.id, req.valid.body));
export const setStatus = async (req, res) => ok(res, await users.setStatus(req, req.valid.params.id, req.valid.body));
export const unlock = async (req, res) => ok(res, await users.unlock(req, req.valid.params.id));
export const sendPasswordLink = async (req, res) => ok(res, await users.sendPasswordLink(req, req.valid.params.id));

// Roles
export const listRoles = async (req, res) => ok(res, await roles.listRoles());
export async function setRolePermissions(req, res) {
  await roles.setRolePermissions(req, req.valid.params.id, req.valid.body.permissions);
  ok(res, await roles.listRoles());
}

// Logs
export async function listAuditLogs(req, res) {
  const result = await logs.listAuditLogs(req.valid.query);
  ok(res, result.logs, result.meta);
}
export const auditFilters = async (req, res) => ok(res, await logs.auditFilters());
export async function listLoginHistory(req, res) {
  const result = await logs.listLoginHistory(req.valid.query);
  ok(res, result.attempts, result.meta);
}
export async function listPaymentEvents(req, res) {
  const result = await logs.listPaymentEvents(req.valid.query);
  ok(res, result.events, result.meta);
}

// Settings
export const readSettings = async (req, res) => ok(res, await settings.readSettings());
export async function updateSettings(req, res) {
  await settings.updateSettings(req, req.valid.body);
  ok(res, await settings.readSettings());
}
export const rotateWebhookSecret = async (req, res) => ok(res, await settings.rotateWebhookSecret(req));

// Backups
export const listBackups = async (req, res) => ok(res, await backups.listBackups());
export async function createBackup(req, res) {
  const backup = await backups.createBackup('manual');
  await audit(req, { action: 'BACKUP_CREATED', entity: 'Backup', entityId: backup.name });
  created(res, backup);
}
export async function downloadBackup(req, res) {
  const file = await backups.backupPath(req.params.name);
  await audit(req, { action: 'BACKUP_DOWNLOADED', entity: 'Backup', entityId: req.params.name });
  res.download(file);
}
export const restoreBackup = async (req, res) =>
  ok(res, await backups.restoreBackup(req, req.params.name, req.valid.body.confirmation));
