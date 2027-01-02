import { Request, Response } from 'express';
import { Deal } from '../models/Deal';
import { Project } from '../models/Project';
import { ApiError } from '../utils/ApiError';
import { sendSuccess } from '../utils/apiResponse';
import { asyncHandler } from '../utils/asyncHandler';
import { getNextSequence } from '../utils/sequence';
import { logActivity, logAudit } from '../services/audit.service';
import { createDefaultProjectTasks } from '../services/automation.service';

export const listDeals = asyncHandler(async (req: Request, res: Response) => {
  const page = Math.max(1, Number(req.query.page) || 1);
  const limit = Math.min(200, Math.max(1, Number(req.query.limit) || 50));
  const search = (req.query.search as string) || '';
  const stage = req.query.stage as string | undefined;

  const filter: Record<string, unknown> = { isDeleted: req.path === '/trash' };
  if (stage) filter.stage = stage;
  if (search) {
    filter.$or = [
      { dealId: { $regex: search, $options: 'i' } },
      { title: { $regex: search, $options: 'i' } },
      { serviceCategory: { $regex: search, $options: 'i' } },
    ];
  }

  const [deals, total] = await Promise.all([
    Deal.find(filter)
      .populate('client', 'clientId name')
      .populate('lead', 'leadId personName convertedClient convertedDeal isDeleted')
      .populate('assignedTo', 'employeeId fullName')
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit),
    Deal.countDocuments(filter),
  ]);

  return sendSuccess(res, deals, 'Deals retrieved', 200, {
    page,
    limit,
    total,
    totalPages: Math.ceil(total / limit),
  });
});

export const createDeal = asyncHandler(async (req: Request, res: Response) => {
  const dealId = await getNextSequence('deal', 'HB-DEAL-');
  const deal = await Deal.create({
    ...req.body,
    dealId,
    createdBy: req.user?._id,
  });

  await logActivity({
    entityType: 'deal',
    entityId: String(deal._id),
    action: 'CREATED',
    description: `Deal ${deal.dealId} (${deal.title}) created`,
    performedBy: req.user?._id,
  });

  const populated = await Deal.findById(deal._id)
    .populate('client', 'clientId name')
    .populate('assignedTo', 'employeeId fullName');
  return sendSuccess(res, populated, 'Deal created', 201);
});

export const updateDeal = asyncHandler(async (req: Request, res: Response) => {
  const deal = await Deal.findOne({ _id: req.params.id, isDeleted: false });
  if (!deal) throw ApiError.notFound('Deal not found');

  const prevStage = deal.stage;
  Object.assign(deal, req.body);
  if (deal.stage === 'Won' && prevStage !== 'Won') {
    deal.wonAt = new Date();
    deal.probability = 100;
  }
  if (deal.stage !== prevStage && deal.stage !== 'Won') {
    deal.wonAt = undefined;
    if (deal.stage === 'Lost') deal.probability = 0;
    else if (prevStage === 'Lost' || prevStage === 'Won') deal.probability = req.body.probability ?? 50;
  }
  await deal.save();

  await logActivity({
    entityType: 'deal',
    entityId: String(deal._id),
    action: prevStage !== deal.stage ? 'STAGE_CHANGED' : 'UPDATED',
    description:
      prevStage !== deal.stage
        ? `Deal moved from ${prevStage} to ${deal.stage}`
        : `Deal ${deal.dealId} updated`,
    performedBy: req.user?._id,
  });

  const populated = await Deal.findById(deal._id)
    .populate('client', 'clientId name')
    .populate('assignedTo', 'employeeId fullName');
  return sendSuccess(res, populated, 'Deal updated');
});

export const restoreDeal = asyncHandler(async (req: Request, res: Response) => {
  const restored = await Deal.findOneAndUpdate(
    { _id: req.params.id, isDeleted: true },
    { $set: { isDeleted: false }, $unset: { deletedAt: 1 } },
    { new: true }
  );
  if (!restored) throw ApiError.notFound('Deal not found in trash');
  await logAudit({ req, action: 'RESTORE_DEAL', module: 'deals', targetId: String(req.params.id) });
  return sendSuccess(res, null, 'Deal restored');
});

export const deleteDeal = asyncHandler(async (req: Request, res: Response) => {
  const deal = await Deal.findOneAndUpdate(
    { _id: req.params.id, isDeleted: false },
    { isDeleted: true, deletedAt: new Date() },
    { new: true }
  );
  if (!deal) throw ApiError.notFound('Deal not found');
  await logAudit({ req, action: 'DELETE_DEAL', module: 'deals', targetId: String(req.params.id) });
  return sendSuccess(res, null, 'Deal deleted');
});

export const getSalesForecast = asyncHandler(async (_req: Request, res: Response) => {
  const deals = await Deal.find({ isDeleted: false });
  let totalPipeline = 0;
  let weightedForecast = 0;
  let wonRevenue = 0;
  const stageBreakdown: Record<string, { count: number; value: number }> = {};

  for (const d of deals) {
    if (!stageBreakdown[d.stage]) stageBreakdown[d.stage] = { count: 0, value: 0 };
    stageBreakdown[d.stage].count += 1;
    stageBreakdown[d.stage].value += d.value;

    if (d.stage === 'Won') {
      wonRevenue += d.value;
    } else if (d.stage !== 'Lost') {
      totalPipeline += d.value;
      weightedForecast += (d.value * (d.probability || 0)) / 100;
    }
  }

  return sendSuccess(res, {
    totalPipeline,
    weightedForecast: Math.round(weightedForecast),
    wonRevenue,
    stageBreakdown,
  });
});

export const convertDealToProject = asyncHandler(async (req: Request, res: Response) => {
  const deal = await Deal.findOne({ _id: req.params.id, isDeleted: false });
  if (!deal) throw ApiError.notFound('Deal not found');
  if (!deal.client) throw ApiError.badRequest('Deal must be linked to a client before creating a project');
  if (deal.convertedProject) throw ApiError.badRequest('Deal already converted to a project');

  const projectId = await getNextSequence('project', 'HB-PRJ-');
  const project = await Project.create({
    projectId,
    name: req.body.name || deal.title,
    client: deal.client,
    deal: deal._id,
    serviceType: deal.serviceCategory,
    projectValue: deal.value,
    budget: req.body.budget ?? deal.value,
    deadline: req.body.deadline,
    projectManager: req.body.projectManager || deal.assignedTo,
    status: 'Planning',
    createdBy: req.user?._id,
  });

  deal.stage = 'Won';
  deal.wonAt = deal.wonAt || new Date();
  deal.probability = 100;
  deal.convertedProject = project._id as never;
  await deal.save();

  await createDefaultProjectTasks(project._id as never, project.name, req.user?._id);

  return sendSuccess(res, { deal, project }, 'Deal converted to project successfully', 201);
});
