import { Request, Response } from 'express';
import path from 'path';
import fs from 'fs';
import { DocumentModel } from '../models/Document';
import { env } from '../config/env';
import { ApiError } from '../utils/ApiError';
import { sendSuccess } from '../utils/apiResponse';
import { asyncHandler } from '../utils/asyncHandler';

export const listDocuments = asyncHandler(async (req: Request, res: Response) => {
  const filter: Record<string, unknown> = { isDeleted: false };
  if (req.query.documentType) filter.documentType = req.query.documentType;
  if (req.query.client) filter.client = req.query.client;
  if (req.query.project) filter.project = req.query.project;
  if (req.query.search) {
    filter.$or = [
      { title: { $regex: String(req.query.search), $options: 'i' } },
      { originalName: { $regex: String(req.query.search), $options: 'i' } },
    ];
  }

  // Confidential documents check
  const isSuperOrDirector = ['super_admin', 'director'].includes(req.user?.role.slug || '');
  if (!isSuperOrDirector) {
    filter.$and = [
      {
        $or: [
          { isConfidential: false },
          { allowedRoles: req.user?.role._id },
          { uploadedBy: req.user?._id },
        ],
      },
    ];
  }

  const docs = await DocumentModel.find(filter)
    .populate('client', 'clientId name')
    .populate('project', 'projectId name')
    .populate('uploadedBy', 'name')
    .sort({ createdAt: -1 });

  return sendSuccess(res, docs, 'Documents retrieved');
});

export const uploadDocument = asyncHandler(async (req: Request, res: Response) => {
  if (!req.file) throw ApiError.badRequest('File is required');

  const doc = await DocumentModel.create({
    title: req.body.title || req.file.originalname,
    documentType: req.body.documentType || 'Company Document',
    fileName: req.file.filename,
    originalName: req.file.originalname,
    mimeType: req.file.mimetype,
    sizeBytes: req.file.size,
    storageProvider: env.STORAGE_PROVIDER,
    storagePath: req.file.path,
    client: req.body.client || undefined,
    project: req.body.project || undefined,
    employee: req.body.employee || undefined,
    isConfidential: req.body.isConfidential === 'true' || req.body.isConfidential === true,
    uploadedBy: req.user?._id,
  });

  const populated = await DocumentModel.findById(doc._id)
    .populate('client', 'clientId name')
    .populate('project', 'projectId name')
    .populate('uploadedBy', 'name');
  return sendSuccess(res, populated, 'Document uploaded', 201);
});

export const downloadDocument = asyncHandler(async (req: Request, res: Response) => {
  const doc = await DocumentModel.findOne({ _id: req.params.id, isDeleted: false });
  if (!doc) throw ApiError.notFound('Document not found');

  const isSuperOrDirector = ['super_admin', 'director'].includes(req.user?.role.slug || '');
  if (
    doc.isConfidential &&
    !isSuperOrDirector &&
    String(doc.uploadedBy) !== req.user?._id &&
    !doc.allowedRoles.some((r: unknown) => String(r) === String(req.user?.role._id))
  ) {
    throw ApiError.forbidden('You do not have permission to access this confidential document');
  }

  const absPath = path.resolve(doc.storagePath);
  if (!fs.existsSync(absPath)) {
    throw ApiError.notFound('File not found on storage');
  }

  return res.download(absPath, doc.originalName);
});

export const deleteDocument = asyncHandler(async (req: Request, res: Response) => {
  const doc = await DocumentModel.findOneAndUpdate(
    { _id: req.params.id, isDeleted: false },
    { isDeleted: true },
    { new: true }
  );
  if (!doc) throw ApiError.notFound('Document not found');
  return sendSuccess(res, null, 'Document deleted');
});
