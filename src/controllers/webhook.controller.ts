import { Request, Response } from 'express';
import { reviewService } from '../services/review.service';
import { logger } from '../utils/logger';
import { GitHubPullRequestEvent } from '../types';

export class WebhookController {
  async handleWebhook(req: Request, res: Response): Promise<void> {
    const event = req.headers['x-github-event'] as string;

    // Always respond quickly to GitHub — processing happens async
    res.status(202).json({ message: 'Webhook received', event });

    if (event !== 'pull_request') {
      logger.debug('Ignoring non-PR event', { event });
      return;
    }

    const payload = req.body as GitHubPullRequestEvent;
    const reviewableActions = ['opened', 'synchronize', 'reopened'];

    if (!reviewableActions.includes(payload.action)) {
      logger.debug('Ignoring PR action', { action: payload.action });
      return;
    }

    // Process async — don't block response
    reviewService.handlePullRequestEvent(payload).catch((error) => {
      logger.error('Async review failed', { error });
    });
  }

  healthCheck(_req: Request, res: Response): void {
    res.status(200).json({
      status: 'ok',
      service: 'ai-code-reviewer',
      timestamp: new Date().toISOString(),
    });
  }
}

export const webhookController = new WebhookController();
