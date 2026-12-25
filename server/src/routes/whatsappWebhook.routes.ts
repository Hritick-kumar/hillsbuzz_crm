import { Router, Request, Response } from 'express';
import { env } from '../config/env';
import { logger } from '../config/logger';
import { processWhatsAppWebhook } from '../services/whatsapp.service';

const router = Router();

// Meta Webhook Verification
router.get('/', (req: Request, res: Response) => {
  const mode = req.query['hub.mode'];
  const token = req.query['hub.verify_token'];
  const challenge = req.query['hub.challenge'];

  if (mode === 'subscribe' && token === env.WHATSAPP_WEBHOOK_VERIFY_TOKEN) {
    logger.info('Meta WhatsApp webhook verified');
    return res.status(200).send(challenge);
  }
  return res.sendStatus(403);
});

// Meta Webhook Incoming Messages & Statuses
router.post('/', async (req: Request, res: Response) => {
  // Always respond 200 OK quickly to Meta
  res.sendStatus(200);
  try {
    await processWhatsAppWebhook(req.body as Record<string, unknown>);
  } catch (err) {
    logger.error({ err }, 'Error processing WhatsApp webhook');
  }
});

export default router;
