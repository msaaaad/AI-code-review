import { githubService } from './github.service';
import { openRouterService } from './openrouter.service';
import { logger } from '../utils/logger';
import { config } from '../config';
import { GitHubPullRequestEvent, ReviewResult, PullRequestFile } from '../types';

export class ReviewService {
  async handlePullRequestEvent(event: GitHubPullRequestEvent): Promise<void> {
    const { pull_request: pr, repository } = event;
    const [owner, repo] = repository.full_name.split('/');
    const prNumber = pr.number;

    logger.info('Starting PR review', {
      repo: repository.full_name,
      pr: prNumber,
      title: pr.title,
    });

    try {
      // 1. Dismiss old bot reviews on re-sync
      if (event.action === 'synchronize') {
        await githubService.deleteExistingBotReviews(owner, repo, prNumber);
      }

      // 2. Fetch changed files
      const files = await githubService.getPullRequestFiles(owner, repo, prNumber);

      if (files.length === 0) {
        logger.info('No reviewable files found', { prNumber });
        return;
      }

      logger.info(`Reviewing ${files.length} file(s)`, { prNumber });

      // 3. Review each file individually and aggregate
      const aggregatedResult = await this.reviewFiles(files, pr.title, pr.body || '');

      // 4. Post the review back to GitHub
      await githubService.postReviewComment(owner, repo, prNumber, pr.head.sha, aggregatedResult);

      logger.info('Review completed', {
        prNumber,
        score: aggregatedResult.score,
        assessment: aggregatedResult.overallAssessment,
        commentsPosted: aggregatedResult.comments.length,
      });
    } catch (error) {
      logger.error('Review pipeline failed', { prNumber, error });
      throw error;
    }
  }

  private async reviewFiles(
    files: PullRequestFile[],
    prTitle: string,
    prDescription: string
  ): Promise<ReviewResult> {
    const allComments: ReviewResult['comments'] = [];
    const scores: number[] = [];
    const summaries: string[] = [];

    for (const file of files) {
      if (!file.patch) continue;

      const truncatedDiff = this.truncateDiff(file.patch);

      try {
        const result = await openRouterService.reviewCode(
          prTitle,
          prDescription,
          truncatedDiff,
          file.filename
        );

        allComments.push(...result.comments);
        scores.push(result.score);
        summaries.push(`**${file.filename}**: ${result.summary}`);

        logger.debug('File reviewed', { filename: file.filename, score: result.score });
      } catch (error) {
        logger.warn('Failed to review file', { filename: file.filename, error });
      }
    }

    const avgScore = scores.length > 0 ? Math.round(scores.reduce((a, b) => a + b, 0) / scores.length) : 5;

    return {
      summary: summaries.join('\n\n'),
      overallAssessment: this.determineOverallAssessment(avgScore, allComments),
      score: avgScore,
      comments: allComments,
    };
  }

  private determineOverallAssessment(
    score: number,
    comments: ReviewResult['comments']
  ): ReviewResult['overallAssessment'] {
    const hasCritical = comments.some((c) => c.severity === 'critical');
    if (hasCritical || score < 5) return 'request_changes';
    if (score >= 8) return 'approve';
    return 'comment';
  }

  private truncateDiff(diff: string): string {
    if (diff.length <= config.review.maxDiffLength) return diff;
    return diff.slice(0, config.review.maxDiffLength) + '\n\n[... diff truncated for review ...]';
  }
}

export const reviewService = new ReviewService();
