import { Request } from 'express';
import { Types } from 'mongoose';
import { AuditLog } from '../models/AuditLog';
import { ActivityLog, IActivityLog } from '../models/ActivityLog';

export const logAudit = async (params: {
  req?: Request;
  userId?: string | Types.ObjectId;
  userEmail?: string;
  action: string;
  module: string;
  targetId?: string;
  details?: Record<string, unknown>;
  status?: 'SUCCESS' | 'FAILURE';
}): Promise<void> => {
  try {
    await AuditLog.create({
      user: params.userId || params.req?.user?._id,
      userEmail: params.userEmail || params.req?.user?.email,
      action: params.action,
      module: params.module,
      targetId: params.targetId,
      ipAddress: params.req?.ip,
      userAgent: params.req?.get('user-agent'),
      details: params.details,
      status: params.status || 'SUCCESS',
    });
  } catch {
    // Non-blocking audit log failure
  }
};

export const logActivity = async (params: {
  entityType: IActivityLog['entityType'];
  entityId: string | Types.ObjectId;
  action: string;
  description: string;
  performedBy?: string | Types.ObjectId;
  metadata?: Record<string, unknown>;
}): Promise<void> => {
  try {
    await ActivityLog.create({
      entityType: params.entityType,
      entityId: params.entityId,
      action: params.action,
      description: params.description,
      performedBy: params.performedBy,
      metadata: params.metadata,
    });
  } catch {
    // Non-blocking activity log failure
  }
};
