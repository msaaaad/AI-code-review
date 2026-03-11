import { Router } from 'express';
import { webhookController } from '../controllers/webhook.controller';
import { verifyGitHubWebhook } from '../middlewares/webhook.middleware';

const router = Router();

// Health check — no auth needed
router.get('/health', (req, res) => webhookController.healthCheck(req, res));

// GitHub webhook — signature verified
router.post('/webhook', verifyGitHubWebhook, (req, res) =>
  webhookController.handleWebhook(req, res)
);

export default router;
