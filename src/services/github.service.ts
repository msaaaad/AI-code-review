import axios, { AxiosInstance } from 'axios';
import { config } from '../config';
import { logger } from '../utils/logger';
import { PullRequestFile, ReviewComment, ReviewResult } from '../types';

export class GitHubService {
  private client: AxiosInstance;

  constructor() {
    this.client = axios.create({
      baseURL: 'https://api.github.com',
      headers: {
        Authorization: `Bearer ${config.github.token}`,
        Accept: 'application/vnd.github.v3+json',
        'X-GitHub-Api-Version': '2022-11-28',
      },
      timeout: 30000,
    });
  }

  async getPullRequestFiles(owner: string, repo: string, prNumber: number): Promise<PullRequestFile[]> {
    try {
      const response = await this.client.get<PullRequestFile[]>(
        `/repos/${owner}/${repo}/pulls/${prNumber}/files`,
        { params: { per_page: config.review.maxFilesPerReview } }
      );
      return response.data.filter(
        (file) => file.status !== 'removed' && file.patch // Only reviewable files
      );
    } catch (error) {
      logger.error('Failed to fetch PR files', { owner, repo, prNumber, error });
      throw new Error('Could not fetch pull request files from GitHub');
    }
  }

  async postReviewComment(
    owner: string,
    repo: string,
    prNumber: number,
    commitSha: string,
    result: ReviewResult
  ): Promise<void> {
    try {
      // Post inline comments
      const inlineComments = result.comments.filter((c) => c.line && c.path);
      for (const comment of inlineComments) {
        await this.postInlineComment(owner, repo, prNumber, commitSha, comment);
      }

      // Post overall review summary
      await this.submitReview(owner, repo, prNumber, commitSha, result);

      logger.info('Review posted successfully', { owner, repo, prNumber });
    } catch (error) {
      logger.error('Failed to post review', { error });
      throw new Error('Could not post review to GitHub');
    }
  }

  private async postInlineComment(
    owner: string,
    repo: string,
    prNumber: number,
    commitSha: string,
    comment: ReviewComment
  ): Promise<void> {
    try {
      await this.client.post(`/repos/${owner}/${repo}/pulls/${prNumber}/comments`, {
        body: this.formatComment(comment),
        commit_id: commitSha,
        path: comment.path,
        line: comment.line,
        side: 'RIGHT',
      });
    } catch (error) {
      // Inline comment may fail if line is not in diff — fallback silently
      logger.warn('Inline comment failed, skipping', { path: comment.path, line: comment.line });
    }
  }

  private async submitReview(
    owner: string,
    repo: string,
    prNumber: number,
    commitSha: string,
    result: ReviewResult
  ): Promise<void> {
    const eventMap: Record<ReviewResult['overallAssessment'], string> = {
      approve: 'APPROVE',
      request_changes: 'REQUEST_CHANGES',
      comment: 'COMMENT',
    };

    const scoreEmoji = result.score >= 8 ? '🟢' : result.score >= 5 ? '🟡' : '🔴';
    const body = `## 🤖 AI Code Review\n\n${scoreEmoji} **Score: ${result.score}/10**\n\n${result.summary}\n\n---\n*Reviewed by AI Code Reviewer using OpenRouter (${config.openRouter.model})*`;

    await this.client.post(`/repos/${owner}/${repo}/pulls/${prNumber}/reviews`, {
      commit_id: commitSha,
      body,
      event: eventMap[result.overallAssessment],
    });
  }

  private formatComment(comment: ReviewComment): string {
    const icons: Record<ReviewComment['severity'], string> = {
      critical: '🚨 **Critical**',
      warning: '⚠️ **Warning**',
      suggestion: '💡 **Suggestion**',
      praise: '✅ **Good**',
    };
    return `${icons[comment.severity]}: ${comment.body}`;
  }

  async deleteExistingBotReviews(owner: string, repo: string, prNumber: number): Promise<void> {
    try {
      const reviews = await this.client.get(`/repos/${owner}/${repo}/pulls/${prNumber}/reviews`);
      const botReviews = reviews.data.filter(
        (r: any) => r.user?.login?.includes('bot') || r.body?.includes('AI Code Review')
      );
      // GitHub doesn't allow deleting reviews via API — dismiss them instead
      for (const review of botReviews) {
        await this.client.put(`/repos/${owner}/${repo}/pulls/${prNumber}/reviews/${review.id}/dismissals`, {
          message: 'Superseded by new review',
        }).catch(() => {}); // Non-critical — ignore errors
      }
    } catch {
      // Non-critical operation
    }
  }
}

export const githubService = new GitHubService();
