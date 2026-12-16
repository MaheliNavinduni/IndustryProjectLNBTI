import { Router } from 'express';
import { idParam, validate } from '../../../middleware/validate.js';
import { requirePermission } from '../middleware/auth.js';
import * as admin from '../controllers/admin.controller.js';
import {
  auditListSchema, createStaffSchema, loginListSchema, paymentEventListSchema, permissionsSchema,
  restoreSchema, settingsSchema, statusSchema, updateStaffSchema, userListSchema,
} from '../validation/admin.validation.js';

export const adminRoutes = Router();

const canManageUsers = requirePermission('users.manage');
const canManageRoles = requirePermission('roles.manage');
const canViewAudit = requirePermission('audit.view');
const canManageSettings = requirePermission('settings.manage');
const canManageBackups = requirePermission('backups.manage');

adminRoutes.get('/dashboard', canManageUsers, admin.dashboard);

adminRoutes.get('/users', canManageUsers, validate({ query: userListSchema }), admin.listUsers);
adminRoutes.post('/users', canManageUsers, validate({ body: createStaffSchema }), admin.createStaff);
adminRoutes.put('/users/:id', canManageUsers, validate({ params: idParam, body: updateStaffSchema }), admin.updateStaff);
adminRoutes.put('/users/:id/status', canManageUsers, validate({ params: idParam, body: statusSchema }), admin.setStatus);
adminRoutes.post('/users/:id/unlock', canManageUsers, validate({ params: idParam }), admin.unlock);
adminRoutes.post('/users/:id/password-link', canManageUsers, validate({ params: idParam }), admin.sendPasswordLink);

adminRoutes.get('/roles', canManageRoles, admin.listRoles);
adminRoutes.put('/roles/:id/permissions', canManageRoles, validate({ params: idParam, body: permissionsSchema }), admin.setRolePermissions);

adminRoutes.get('/audit-logs', canViewAudit, validate({ query: auditListSchema }), admin.listAuditLogs);
adminRoutes.get('/audit-logs/filters', canViewAudit, admin.auditFilters);
adminRoutes.get('/login-history', canViewAudit, validate({ query: loginListSchema }), admin.listLoginHistory);
adminRoutes.get('/payment-events', canViewAudit, validate({ query: paymentEventListSchema }), admin.listPaymentEvents);

adminRoutes.get('/settings', canManageSettings, admin.readSettings);
adminRoutes.put('/settings', canManageSettings, validate({ body: settingsSchema }), admin.updateSettings);
adminRoutes.post('/settings/vintpay-secret', canManageSettings, admin.rotateWebhookSecret);

adminRoutes.get('/backups', canManageBackups, admin.listBackups);
adminRoutes.post('/backups', canManageBackups, admin.createBackup);
adminRoutes.get('/backups/:name', canManageBackups, admin.downloadBackup);
adminRoutes.post('/backups/:name/restore', canManageBackups, validate({ body: restoreSchema }), admin.restoreBackup);
