import { env } from '../config/env';
import { logger } from '../config/logger';
import { EmailLog } from '../models/EmailLog';
import { WhatsAppMessage } from '../models/WhatsAppMessage';
import { Lead } from '../models/Lead';
import { Employee } from '../models/Employee';
import { createNotification, notifyRoleUsers } from './notification.service';
import { logActivity } from './audit.service';
import { ActivityLog } from '../models/ActivityLog';
import { CompanySetting } from '../models/CompanySetting';
import { sendEmail } from './email.service';
import { isAnyUserOnlineOnCRM } from './socket.service';
import { Types } from 'mongoose';

export const isWhatsAppConfigured = (): boolean => {
  return Boolean(env.WHATSAPP_ACCESS_TOKEN && env.WHATSAPP_PHONE_NUMBER_ID);
};

export const normalizeWhatsAppPhone = (raw?: string): string | null => {
  if (!raw) return null;
  const digits = raw.replace(/\D/g, '');
  if (!digits) return null;

  if (digits.length === 10 && /^[6-9]/.test(digits)) {
    return `91${digits}`;
  }
  if (digits.length === 11 && digits.startsWith('0') && /^[6-9]/.test(digits.slice(1))) {
    return `91${digits.slice(1)}`;
  }
  if (digits.length >= 10 && digits.length <= 15) {
    return digits;
  }
  return null;
};

export interface SendWhatsAppOptions {
  to: string;
  mode: 'template' | 'text';
  templateName?: string;
  languageCode?: string;
  bodyParams?: string[];
  textBody?: string;
  relatedEntityType?: string;
  relatedEntityId?: string | Types.ObjectId;
  sentBy?: string | Types.ObjectId;
}

export const sendWhatsAppMessage = async (
  options: SendWhatsAppOptions
): Promise<{ sent: boolean; configured: boolean; messageId?: string; message: string }> => {
  const normalizedPhone = normalizeWhatsAppPhone(options.to);
  if (!normalizedPhone) {
    return {
      sent: false,
      configured: isWhatsAppConfigured(),
      message: 'Lead does not have a valid WhatsApp/mobile number.',
    };
  }

  const logSummary =
    options.mode === 'template'
      ? `Template: ${options.templateName || 'hello_world'}${options.bodyParams?.length ? ` (${options.bodyParams.join(', ')})` : ''}`
      : options.textBody || '';

  const leadId = options.relatedEntityType === 'lead' ? options.relatedEntityId : undefined;

  if (!isWhatsAppConfigured()) {
    await Promise.all([
      EmailLog.create({
        to: normalizedPhone,
        subject: `WhatsApp (${options.mode})`,
        body: logSummary,
        channel: 'whatsapp',
        status: 'Skipped',
        errorMessage: 'WHATSAPP_ACCESS_TOKEN or WHATSAPP_PHONE_NUMBER_ID not configured',
        relatedEntityType: options.relatedEntityType,
        relatedEntityId: options.relatedEntityId,
        sentBy: options.sentBy,
      }),
      WhatsAppMessage.create({
        lead: leadId,
        phone: normalizedPhone,
        direction: 'outbound',
        messageType: options.mode,
        body: logSummary,
        templateName: options.templateName,
        status: 'skipped',
        sentBy: options.sentBy,
      }),
    ]);

    return {
      sent: false,
      configured: false,
      message:
        'WhatsApp Business Cloud API is not configured. Add WHATSAPP_ACCESS_TOKEN and WHATSAPP_PHONE_NUMBER_ID in server/.env.',
    };
  }

  const endpoint = `https://graph.facebook.com/v21.0/${env.WHATSAPP_PHONE_NUMBER_ID}/messages`;

  const payload =
    options.mode === 'template'
      ? {
          messaging_product: 'whatsapp',
          to: normalizedPhone,
          type: 'template',
          template: {
            name: options.templateName || 'hello_world',
            language: { code: options.languageCode || 'en_US' },
            ...(options.bodyParams && options.bodyParams.length > 0
              ? {
                  components: [
                    {
                      type: 'body',
                      parameters: options.bodyParams.map((text) => ({ type: 'text', text })),
                    },
                  ],
                }
              : {}),
          },
        }
      : {
          messaging_product: 'whatsapp',
          recipient_type: 'individual',
          to: normalizedPhone,
          type: 'text',
          text: { preview_url: false, body: options.textBody || '' },
        };

  try {
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${env.WHATSAPP_ACCESS_TOKEN}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
    });

    const data = (await response.json()) as {
      messages?: Array<{ id: string }>;
      error?: { message?: string; code?: number };
    };

    if (!response.ok || data.error) {
      const errMsg = data.error?.message || `Meta WhatsApp API error (${response.status})`;
      await Promise.all([
        EmailLog.create({
          to: normalizedPhone,
          subject: `WhatsApp (${options.mode})`,
          body: logSummary,
          channel: 'whatsapp',
          status: 'Failed',
          errorMessage: errMsg,
          relatedEntityType: options.relatedEntityType,
          relatedEntityId: options.relatedEntityId,
          sentBy: options.sentBy,
        }),
        WhatsAppMessage.create({
          lead: leadId,
          phone: normalizedPhone,
          direction: 'outbound',
          messageType: options.mode,
          body: logSummary,
          templateName: options.templateName,
          status: 'failed',
          sentBy: options.sentBy,
        }),
      ]);
      return { sent: false, configured: true, message: errMsg };
    }

    const messageId = data.messages?.[0]?.id;
    await Promise.all([
      EmailLog.create({
        to: normalizedPhone,
        subject: `WhatsApp (${options.mode})`,
        body: logSummary,
        channel: 'whatsapp',
        status: 'Sent',
        relatedEntityType: options.relatedEntityType,
        relatedEntityId: options.relatedEntityId,
        sentBy: options.sentBy,
      }),
      WhatsAppMessage.create({
        lead: leadId,
        phone: normalizedPhone,
        direction: 'outbound',
        messageType: options.mode,
        body: logSummary,
        templateName: options.templateName,
        waMessageId: messageId,
        status: 'sent',
        sentBy: options.sentBy,
      }),
    ]);

    logger.info({ to: normalizedPhone, messageId }, 'WhatsApp Business API message sent');
    return {
      sent: true,
      configured: true,
      messageId,
      message: 'WhatsApp message sent via official Business Cloud API',
    };
  } catch (err) {
    const errMsg = err instanceof Error ? err.message : 'Network error calling WhatsApp API';
    await WhatsAppMessage.create({
      lead: leadId,
      phone: normalizedPhone,
      direction: 'outbound',
      messageType: options.mode,
      body: logSummary,
      templateName: options.templateName,
      status: 'failed',
      sentBy: options.sentBy,
    });
    return { sent: false, configured: true, message: errMsg };
  }
};

export const processWhatsAppWebhook = async (body: Record<string, unknown>): Promise<void> => {
  const entries = (body.entry as Array<Record<string, unknown>>) || [];
  for (const entry of entries) {
    const changes = (entry.changes as Array<Record<string, unknown>>) || [];
    for (const change of changes) {
      const value = (change.value as Record<string, unknown>) || {};

      // 1. Handle delivery/read statuses
      const statuses =
        (value.statuses as Array<{
          id: string;
          status: string;
          errors?: Array<{ code?: number; title?: string; message?: string }>;
        }>) || [];
      for (const st of statuses) {
        if (['sent', 'delivered', 'read', 'failed'].includes(st.status)) {
          const errDetail = st.errors?.[0]
            ? `${st.errors[0].code ? `(${st.errors[0].code}) ` : ''}${st.errors[0].title || st.errors[0].message || ''}`
            : undefined;
          const waMsg = await WhatsAppMessage.findOneAndUpdate(
            { waMessageId: st.id },
            { status: st.status, ...(errDetail ? { errorMessage: errDetail } : {}) },
            { new: true }
          );

          if (waMsg?.lead) {
            const statusText =
              st.status === 'failed'
                ? `WhatsApp delivery failed for +${waMsg.phone}${errDetail ? `: ${errDetail}` : ''}`
                : `WhatsApp message ${st.status} to +${waMsg.phone}`;
            await ActivityLog.updateOne(
              { 'metadata.waMessageId': st.id },
              { action: `WHATSAPP_${st.status.toUpperCase()}`, description: statusText }
            );

            if (st.status === 'delivered' || st.status === 'read') {
              await Lead.updateOne(
                { _id: waMsg.lead, status: 'New' },
                { status: 'Contacted', lastContactedDate: new Date() }
              );
            } else if (st.status === 'failed') {
              const errCode = st.errors?.[0]?.code;
              const isNotOnWhatsApp =
                errCode === 131026 ||
                /undeliverable|not on whatsapp|not registered/i.test(errDetail || '');

              if (isNotOnWhatsApp) {
                await Lead.updateOne(
                  { _id: waMsg.lead, status: { $in: ['New', 'Contacted'] } },
                  { status: 'Not on WhatsApp' }
                );
              } else {
                // Revert to New if this lead has no delivered/read/inbound WhatsApp messages
                const hasSuccessfulMsg = await WhatsAppMessage.exists({
                  lead: waMsg.lead,
                  $or: [
                    { direction: 'inbound' },
                    { status: { $in: ['delivered', 'read'] } },
                  ],
                });
                if (!hasSuccessfulMsg) {
                  await Lead.updateOne(
                    { _id: waMsg.lead, status: 'Contacted' },
                    { status: 'New' }
                  );
                }
              }
            }
          }
        }
      }

      // 2. Handle incoming messages from leads/customers
      const messages =
        (value.messages as Array<{
          id: string;
          from: string;
          type: string;
          text?: { body?: string };
          button?: { text?: string };
        }>) || [];

      for (const msg of messages) {
        const fromDigits = normalizeWhatsAppPhone(msg.from) || msg.from;
        const last10 = fromDigits.slice(-10);
        const textContent =
          msg.text?.body || msg.button?.text || `[${msg.type || 'media'} message received]`;

        // Match lead by phone or whatsapp containing last 10 digits
        const lead = await Lead.findOne({
          isDeleted: false,
          $or: [
            { phone: { $regex: last10 } },
            { whatsapp: { $regex: last10 } },
          ],
        });

        await WhatsAppMessage.create({
          lead: lead?._id,
          phone: fromDigits,
          direction: 'inbound',
          messageType: msg.type === 'text' ? 'text' : 'other',
          body: textContent,
          waMessageId: msg.id,
          status: 'received',
        });

        // Send email alert to company email only when no user is currently active on the CRM
        if (!isAnyUserOnlineOnCRM()) {
          try {
            const company = await CompanySetting.findOne()
              .select('contactEmail companyName')
              .lean<{ contactEmail?: string; companyName?: string }>();
            const alertEmail = company?.contactEmail || 'info@hillsbuzz.com';
            const senderLabel = lead
              ? `${lead.personName}${lead.companyName ? ` (${lead.companyName})` : ''} [${lead.leadId}]`
              : `+${fromDigits}`;
            const safeText = textContent
              .replace(/&/g, '&amp;')
              .replace(/</g, '&lt;')
              .replace(/>/g, '&gt;');
            const crmLeadsUrl = `${env.CLIENT_URL}/leads`;

            await sendEmail({
              to: alertEmail,
              subject: `New WhatsApp Reply from ${senderLabel}`,
              text: `New WhatsApp message received from ${senderLabel} (+${fromDigits}):\n\n"${textContent}"\n\nView in CRM: ${crmLeadsUrl}`,
              html: `
              <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 16px; border: 1px solid #e2e8f0; border-radius: 8px;">
                <h2 style="margin: 0 0 12px; color: #0f172a; font-size: 18px;">New WhatsApp Reply Received</h2>
                <p style="margin: 0 0 8px; color: #334155;"><strong>From:</strong> ${senderLabel}</p>
                <p style="margin: 0 0 12px; color: #334155;"><strong>Phone:</strong> +${fromDigits}</p>
                <div style="background: #f8fafc; border-left: 4px solid #4f46e5; padding: 12px; margin: 12px 0; color: #0f172a; white-space: pre-wrap;">${safeText}</div>
                <p style="margin: 16px 0 0;">
                  <a href="${crmLeadsUrl}" style="display: inline-block; background: #4f46e5; color: #ffffff; text-decoration: none; padding: 10px 16px; border-radius: 6px; font-weight: 600;">Open Leads in CRM</a>
                </p>
              </div>
            `,
              relatedEntityType: lead ? 'lead' : undefined,
              relatedEntityId: lead?._id,
            });
          } catch (emailErr) {
            logger.error({ err: emailErr, fromDigits }, 'Failed to send inbound WhatsApp email alert');
          }
        } else {
          logger.info({ fromDigits }, 'Skipped inbound WhatsApp email alert (user active on CRM)');
        }

        if (lead) {
          lead.lastContactedDate = new Date();
          await lead.save();

          await logActivity({
            entityType: 'lead',
            entityId: String(lead._id),
            action: 'WHATSAPP_RECEIVED',
            description: `Inbound WhatsApp reply from ${lead.personName}: "${textContent.slice(0, 80)}"`,
          });

          if (lead.assignedTo) {
            const emp = await Employee.findById(lead.assignedTo).select('user');
            if (emp?.user) {
              await createNotification({
                recipient: emp.user,
                title: `WhatsApp Reply from ${lead.personName}`,
                message: textContent.slice(0, 120),
                type: 'success',
                category: 'lead',
                link: `/leads?leadId=${lead._id}&open=whatsapp`,
              });
              continue;
            }
          }
        }

        await notifyRoleUsers(['super_admin', 'director', 'sales_manager'], {
          title: `New WhatsApp Message (${lead ? lead.personName : `+${fromDigits}`})`,
          message: textContent.slice(0, 120),
          type: 'info',
          category: 'lead',
          link: lead ? `/leads?leadId=${lead._id}&open=whatsapp` : '/leads',
        });
      }
    }
  }
};
