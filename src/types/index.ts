// GitHub Webhook Types
export interface GitHubPullRequestEvent {
  action: 'opened' | 'synchronize' | 'reopened' | 'closed';
  number: number;
  pull_request: PullRequest;
  repository: Repository;
  installation?: { id: number };
}

export interface PullRequest {
  number: number;
  title: string;
  body: string | null;
  head: { sha: string; ref: string };
  base: { sha: string; ref: string };
  user: { login: string };
  html_url: string;
  diff_url: string;
}

export interface Repository {
  full_name: string;
  name: string;
  owner: { login: string };
}

export interface PullRequestFile {
  filename: string;
  status: 'added' | 'modified' | 'removed' | 'renamed';
  additions: number;
  deletions: number;
  patch?: string;
  contents_url: string;
}

// Review Types
export interface ReviewComment {
  path: string;
  line?: number;
  body: string;
  severity: 'critical' | 'warning' | 'suggestion' | 'praise';
}

export interface ReviewResult {
  summary: string;
  overallAssessment: 'approve' | 'request_changes' | 'comment';
  comments: ReviewComment[];
  score: number; // 1-10
}

// OpenRouter Types
export interface OpenRouterMessage {
  role: 'user' | 'assistant' | 'system';
  content: string;
}

export interface OpenRouterResponse {
  id: string;
  choices: Array<{
    message: {
      role: string;
      content: string;
    };
    finish_reason: string;
  }>;
  usage: {
    prompt_tokens: number;
    completion_tokens: number;
    total_tokens: number;
  };
}
