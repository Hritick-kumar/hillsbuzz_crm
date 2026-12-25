import { Request, Response } from 'express';
import { Campaign } from '../models/Campaign';
import { Lead } from '../models/Lead';
import { Deal } from '../models/Deal';
import { ApiError } from '../utils/ApiError';
import { sendSuccess } from '../utils/apiResponse';
import { asyncHandler } from '../utils/asyncHandler';
import { getNextSequence } from '../utils/sequence';

export const listCampaigns = asyncHandler(async (_req: Request, res: Response) => {
  const campaigns = await Campaign.find({ isDeleted: false }).sort({ startDate: -1 }).lean();

  const enriched = await Promise.all(
    campaigns.map(async (c) => {
      const leads = await Lead.find({ campaign: c._id, isDeleted: false }).select('_id status convertedDeal');
      const leadsGenerated = leads.length;
      const convertedClients = leads.filter((l) => l.status === 'Won').length;
      const dealIds = leads.map((l) => l.convertedDeal).filter(Boolean);
      const wonDeals = await Deal.find({ _id: { $in: dealIds }, stage: 'Won', isDeleted: false }).select('value');
      const revenueGenerated = wonDeals.reduce((sum, d) => sum + d.value, 0);
      const spend = c.actualSpend || c.budget || 0;
      const roi = spend > 0 ? Math.round(((revenueGenerated - spend) / spend) * 100) : 0;

      return {
        ...c,
        leadsGenerated,
        convertedClients,
        revenueGenerated,
        roi,
      };
    })
  );

  return sendSuccess(res, enriched, 'Campaigns retrieved');
});

export const createCampaign = asyncHandler(async (req: Request, res: Response) => {
  const campaignId = await getNextSequence('campaign', 'HB-CMP-');
  const campaign = await Campaign.create({
    ...req.body,
    campaignId,
    createdBy: req.user?._id,
  });
  return sendSuccess(res, campaign, 'Campaign created', 201);
});

export const updateCampaign = asyncHandler(async (req: Request, res: Response) => {
  const campaign = await Campaign.findOneAndUpdate(
    { _id: req.params.id, isDeleted: false },
    req.body,
    { new: true }
  );
  if (!campaign) throw ApiError.notFound('Campaign not found');
  return sendSuccess(res, campaign, 'Campaign updated');
});

export const deleteCampaign = asyncHandler(async (req: Request, res: Response) => {
  const campaign = await Campaign.findOneAndUpdate(
    { _id: req.params.id, isDeleted: false },
    { isDeleted: true },
    { new: true }
  );
  if (!campaign) throw ApiError.notFound('Campaign not found');
  return sendSuccess(res, null, 'Campaign deleted');
});
