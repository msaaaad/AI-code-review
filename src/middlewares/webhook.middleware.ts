import { Request, Response, NextFunction } from 'express';
import crypto from 'crypto';
import { config } from '../config';
import { logger } from '../utils/logger';

export function verifyGitHubWebhook(req: Request, res: Response, next: NextFunction): void {
  const signature = req.headers['x-hub-signature-256'] as string;

  if (!signature) {
    logger.warn('Webhook received without signature');
    res.status(401).json({ error: 'Missing webhook signature' });
    return;
  }

  const rawBody = (req as any).rawBody as Buffer;
  if (!rawBody) {
    res.status(400).json({ error: 'No raw body available' });
    return;
  }

  const expectedSignature =
    'sha256=' + crypto.createHmac('sha256', config.github.webhookSecret).update(rawBody).digest('hex');

  const isValid = crypto.timingSafeEqual(
    Buffer.from(signature),
    Buffer.from(expectedSignature)
  );

  if (!isValid) {
    logger.warn('Invalid webhook signature', { received: signature });
    res.status(401).json({ error: 'Invalid webhook signature' });
    return;
  }

  next();
}

// Middleware to capture raw body for signature verification
export function captureRawBody(req: Request, res: Response, next: NextFunction): void {
  let data = Buffer.alloc(0);

  req.on('data', (chunk: Buffer) => {
    data = Buffer.concat([data, chunk]);
  });

  req.on('end', () => {
    (req as any).rawBody = data;
    next();
  });
}
