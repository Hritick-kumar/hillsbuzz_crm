import mongoose, { ClientSession } from 'mongoose';
import { Lead } from '../models/Lead';
import { Deal } from '../models/Deal';
import { Client } from '../models/Client';
import { Project } from '../models/Project';
import { Quotation } from '../models/Quotation';
import { Invoice } from '../models/Invoice';
import { Payment } from '../models/Payment';
import { SupportTicket } from '../models/SupportTicket';
import { DocumentModel } from '../models/Document';
import { ApiError } from '../utils/ApiError';

export async function undoConversion(id: string, expectedClient: string, expectedDeal: string) {
  const db = mongoose.connection;
  const topology = await db.db!.admin().command({ hello: 1 });
  async function revert(session: ClientSession | null) {
    const lead = await Lead.findOne({ _id: id, isDeleted: false }).session(session);
    if (!lead || !lead.convertedClient || !lead.convertedDeal ||
        String(lead.convertedClient) !== expectedClient || String(lead.convertedDeal) !== expectedDeal) {
      throw ApiError.conflict('This conversion has changed. Refresh the list and try again.');
    }
    const client = lead.convertedClient;
    const deal = lead.convertedDeal;
    const account = await Client.findOne({ _id: client, leadSource: id }).session(session);
    const opportunity = await Deal.findOne({ _id: deal, client, lead: id }).session(session);
    if (!account || !opportunity) throw ApiError.conflict('The original client or deal no longer matches this lead.');

    const related = { isDeleted: false, $or: [{ client }, { deal }] };
    const linked = { client, isDeleted: false };
    if (opportunity.convertedProject ||
        await Project.exists(related).session(session) ||
        await Quotation.exists(related).session(session) ||
        await Invoice.exists(linked).session(session) ||
        await Payment.exists(linked).session(session) ||
        await SupportTicket.exists(linked).session(session) ||
        await DocumentModel.exists(linked).session(session) ||
        await Deal.exists({ ...linked, _id: { $ne: deal } }).session(session)) {
      throw ApiError.conflict('This conversion has linked work. Review projects, quotes, billing, tickets, files and other deals before reverting.');
    }

    const deletedAt = new Date();
    const status = lead.previousStatus && lead.previousStatus !== 'Won' ? lead.previousStatus : 'New';
    const rollback: Array<() => Promise<unknown>> = [];
    try {
      if (!opportunity.isDeleted) {
        const changed = await Deal.updateOne(
          { _id: deal, client, lead: id, isDeleted: false, convertedProject: null },
          { $set: { isDeleted: true, deletedAt } }, { session: session ?? undefined });
        if (!changed.modifiedCount) throw ApiError.conflict('Deal changed. Please refresh.');
        rollback.push(() => Deal.updateOne({ _id: deal, deletedAt },
          { $set: { isDeleted: false }, $unset: { deletedAt: 1 } }).exec());
      }
      if (!account.isDeleted) {
        const changed = await Client.updateOne({ _id: client, leadSource: id, isDeleted: false },
          { $set: { isDeleted: true, deletedAt } }, { session: session ?? undefined });
        if (!changed.modifiedCount) throw ApiError.conflict('Client changed. Please refresh.');
        rollback.push(() => Client.updateOne({ _id: client, deletedAt },
          { $set: { isDeleted: false }, $unset: { deletedAt: 1 } }).exec());
      }
      const changed = await Lead.updateOne(
        { _id: id, isDeleted: false, convertedClient: client, convertedDeal: deal },
        { $set: { status }, $unset: { convertedClient: 1, convertedDeal: 1, convertedAt: 1, previousStatus: 1 } },
        { session: session ?? undefined });
      if (!changed.modifiedCount) throw ApiError.conflict('Lead changed. Please refresh.');
      return { status, clientId: account.clientId, dealId: opportunity.dealId };
    } catch (error) {
      // Standalone MongoDB has no multi-document transactions.
      if (!session) await Promise.all(rollback.map(undo => undo()));
      throw error;
    }
  }
  return topology.setName || topology.msg === 'isdbgrid' ? db.transaction(revert) : revert(null);
}
