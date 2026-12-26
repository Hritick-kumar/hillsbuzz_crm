import { Router } from 'express';
import {
  listNotifications,
  markNotificationRead,
  markAllNotificationsRead,
  getCompanySettings,
  updateCompanySettings,
  listIntegrations,
  listAuditLogs,
  listEmailLogs,
  sendTestEmail,
  globalSearch,
  triggerAutomations,
} from '../controllers/system.controller';
import { authenticate } from '../middleware/auth.middleware';
import { requirePermission } from '../middleware/rbac.middleware';

const router = Router();
router.use(authenticate);

// Notifications
router.get('/notifications', listNotifications);
router.patch('/notifications/:id/read', markNotificationRead);
router.patch('/notifications/read-all', markAllNotificationsRead);

// Global Search
router.get('/search', globalSearch);

// Settings & Integrations
router.get('/settings', requirePermission('settings', 'view'), getCompanySettings);
router.put('/settings', requirePermission('settings', 'edit'), updateCompanySettings);
router.get('/integrations', requirePermission('settings', 'view'), listIntegrations);
router.post('/automations/run', requirePermission('settings', 'edit'), triggerAutomations);

// Audit & Email Logs
router.get('/audit-logs', requirePermission('audit_logs', 'view'), listAuditLogs);
router.get('/email-logs', requirePermission('settings', 'view'), listEmailLogs);
router.post('/email-test', requirePermission('settings', 'edit'), sendTestEmail);

export default router;
