import axios, { AxiosInstance } from 'axios';
import { config } from '../config';
import { logger } from '../utils/logger';
import { OpenRouterMessage, OpenRouterResponse, ReviewResult } from '../types';

export class OpenRouterService {
  private client: AxiosInstance;

  constructor() {
    this.client = axios.create({
      baseURL: config.openRouter.baseUrl,
      headers: {
        Authorization: `Bearer ${config.openRouter.apiKey}`,
        'Content-Type': 'application/json',
        'HTTP-Referer': 'https://github.com/ai-code-reviewer',
        'X-Title': 'AI Code Reviewer',
      },
      timeout: 60000,
    });
  }

  async chat(messages: OpenRouterMessage[]): Promise<string> {
    try {
      const response = await this.client.post<OpenRouterResponse>('/chat/completions', {
        model: config.openRouter.model,
        messages,
        temperature: 0.3, // Lower = more consistent, focused reviews
        max_tokens: 2000,
      });

      const content = response.data.choices[0]?.message?.content;
      if (!content) throw new Error('Empty response from OpenRouter');

      logger.debug('OpenRouter usage', { usage: response.data.usage });
      return content;
    } catch (error) {
      if (axios.isAxiosError(error)) {
        logger.error('OpenRouter API error', {
          status: error.response?.status,
          data: error.response?.data,
        });
        throw new Error(`OpenRouter API failed: ${error.response?.data?.error?.message || error.message}`);
      }
      throw error;
    }
  }

  async reviewCode(
    prTitle: string,
    prDescription: string,
    diff: string,
    filename: string
  ): Promise<ReviewResult> {
    const systemPrompt = `You are an expert code reviewer with deep knowledge of software engineering best practices, security, performance, and clean code principles.

Your reviews must be:
- Constructive and specific with line references when possible
- Focused on: bugs, security vulnerabilities, performance issues, code quality, and best practices
- Balanced — praise good code, not just criticize
- Actionable — every comment should suggest an improvement

Respond ONLY with a valid JSON object in this exact format:
{
  "summary": "Brief overall summary of the PR",
  "overallAssessment": "approve" | "request_changes" | "comment",
  "score": <number 1-10>,
  "comments": [
    {
      "path": "filename",
      "line": <line number or null>,
      "body": "Detailed comment with suggestion",
      "severity": "critical" | "warning" | "suggestion" | "praise"
    }
  ]
}`;

    const userPrompt = `Review this Pull Request:

**Title:** ${prTitle}
**Description:** ${prDescription || 'No description provided'}
**File:** ${filename}

**Diff:**
\`\`\`diff
${diff}
\`\`\`

Provide a thorough code review following the JSON format specified.`;

    const raw = await this.chat([
      { role: 'system', content: systemPrompt },
      { role: 'user', content: userPrompt },
    ]);

    return this.parseReviewResult(raw);
  }

  private parseReviewResult(raw: string): ReviewResult {
    try {
      // Strip markdown code blocks if model wraps response
      const cleaned = raw.replace(/```json\n?|\n?```/g, '').trim();
      const parsed = JSON.parse(cleaned);

      return {
        summary: parsed.summary ?? 'Review completed.',
        overallAssessment: parsed.overallAssessment ?? 'comment',
        score: Math.min(10, Math.max(1, parsed.score ?? 5)),
        comments: Array.isArray(parsed.comments) ? parsed.comments : [],
      };
    } catch {
      logger.warn('Failed to parse AI response as JSON, using raw text');
      return {
        summary: raw.slice(0, 500),
        overallAssessment: 'comment',
        score: 5,
        comments: [],
      };
    }
  }
}

export const openRouterService = new OpenRouterService();
