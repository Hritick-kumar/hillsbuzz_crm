import { Router } from 'express';
import multer from 'multer';
import path from 'path';
import fs from 'fs';
import {
  listDocuments,
  uploadDocument,
  downloadDocument,
  deleteDocument,
} from '../controllers/documents.controller';
import { authenticate } from '../middleware/auth.middleware';
import { requirePermission } from '../middleware/rbac.middleware';
import { env } from '../config/env';

const uploadDir = path.resolve(env.UPLOAD_DIR);
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, uploadDir),
  filename: (_req, file, cb) => {
    const safeName = file.originalname.replace(/[^a-zA-Z0-9._-]/g, '_');
    cb(null, `${Date.now()}-${safeName}`);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: env.MAX_FILE_SIZE_MB * 1024 * 1024 },
});

const router = Router();
router.use(authenticate);

router.get('/', requirePermission('documents', 'view'), listDocuments);
router.post('/', requirePermission('documents', 'create'), upload.single('file'), uploadDocument);
router.get('/:id/download', requirePermission('documents', 'view'), downloadDocument);
router.delete('/:id', requirePermission('documents', 'delete'), deleteDocument);

export default router;
