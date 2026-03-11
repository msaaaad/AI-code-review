import { z } from 'zod';
import dotenv from 'dotenv';

dotenv.config();

const configSchema = z.object({
  port: z.coerce.number().default(3000),
  nodeEnv: z.enum(['development', 'production', 'test']).default('development'),

  github: z.object({
    webhookSecret: z.string().min(1, 'GITHUB_WEBHOOK_SECRET is required'),
    token: z.string().min(1, 'GITHUB_TOKEN is required'),
  }),

  openRouter: z.object({
    apiKey: z.string().min(1, 'OPENROUTER_API_KEY is required'),
    model: z.string().default('google/gemini-2.0-flash-exp:free'),
    baseUrl: z.string().default('https://openrouter.ai/api/v1'),
  }),

  review: z.object({
    maxFilesPerReview: z.coerce.number().default(20),
    maxDiffLength: z.coerce.number().default(8000),
  }),
});

const parsed = configSchema.safeParse({
  port: process.env.PORT,
  nodeEnv: process.env.NODE_ENV,
  github: {
    webhookSecret: process.env.GITHUB_WEBHOOK_SECRET,
    token: process.env.GITHUB_TOKEN,
  },
  openRouter: {
    apiKey: process.env.OPENROUTER_API_KEY,
    model: process.env.OPENROUTER_MODEL,
    baseUrl: 'https://openrouter.ai/api/v1',
  },
  review: {
    maxFilesPerReview: process.env.MAX_FILES_PER_REVIEW,
    maxDiffLength: process.env.MAX_DIFF_LENGTH,
  },
});

if (!parsed.success) {
  console.error('❌ Invalid environment variables:');
  parsed.error.errors.forEach((err) => {
    console.error(`  - ${err.path.join('.')}: ${err.message}`);
  });
  process.exit(1);
}

export const config = parsed.data;
