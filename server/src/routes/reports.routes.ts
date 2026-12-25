import { Router } from 'express';
import { getReportData } from '../controllers/reports.controller';
import { authenticate } from '../middleware/auth.middleware';
import { requirePermission } from '../middleware/rbac.middleware';

const router = Router();
router.use(authenticate);

router.get('/', requirePermission('reports', 'view'), getReportData);

export default router;
