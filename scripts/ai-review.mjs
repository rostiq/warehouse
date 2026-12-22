// AI code review for pull requests.
// Reads the PR diff from the GitHub API and posts a review comment
// via an OpenAI-compatible chat completions API.
// Uses only Node.js built-ins (Node 22+).

import { readFile } from 'node:fs/promises';

const MARKER = '<!-- ai-review -->';
const MAX_DIFF_CHARS = 30_000;
const MAX_RULES_CHARS = 8_000;

const repo = process.env.GITHUB_REPOSITORY;
const prNumber = process.env.PR_NUMBER;
const githubToken = process.env.GITHUB_TOKEN;
const apiKey = process.env.AI_API_KEY;
const baseUrl = (process.env.AI_BASE_URL || 'https://api.openai.com/v1').replace(/\/+$/, '');
const model = process.env.AI_MODEL || 'gpt-4o-mini';

if (!repo || !prNumber || !githubToken) {
  console.error('Missing GITHUB_REPOSITORY, PR_NUMBER or GITHUB_TOKEN.');
  process.exit(1);
}

if (!apiKey) {
  console.log('AI_API_KEY secret is not set. Skipping AI review.');
  process.exit(0);
}

async function github(path, options = {}) {
  const response = await fetch(`https://api.github.com${path}`, {
    ...options,
    headers: {
      Accept: 'application/vnd.github+json',
      Authorization: `Bearer ${githubToken}`,
      'X-GitHub-Api-Version': '2022-11-28',
      ...(options.headers || {}),
    },
  });
  if (!response.ok) {
    throw new Error(`GitHub API ${path} failed: ${response.status} ${await response.text()}`);
  }
  return response;
}

async function getDiff() {
  const response = await github(`/repos/${repo}/pulls/${prNumber}`, {
    headers: { Accept: 'application/vnd.github.v3.diff' },
  });
  return response.text();
}

async function getRules() {
  try {
    const text = await readFile('AGENTS.md', 'utf8');
    return text.slice(0, MAX_RULES_CHARS);
  } catch {
    return '';
  }
}

async function getPrInfo() {
  const response = await github(`/repos/${repo}/pulls/${prNumber}`);
  const pr = await response.json();
  return { title: pr.title, body: pr.body ?? '' };
}

async function askModel({ title, body, diff, rules }) {
  const response = await fetch(`${baseUrl}/chat/completions`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model,
      temperature: 0.2,
      messages: [
        {
          role: 'system',
          content: [
            'You are a strict but practical senior code reviewer for a TypeScript monorepo.',
            'Project rules:',
            rules,
            'Write the review in Ukrainian (simple, short sentences).',
            'Group findings as: "Критично", "Попередження", "Дрібниці".',
            'For each finding name the file and line or function. If there are no issues, say so.',
            'Do not invent problems. Do not restate the diff. Keep the review under 400 words.',
          ].join('\n\n'),
        },
        {
          role: 'user',
          content: [
            `PR title: ${title}`,
            `PR description: ${body}`,
            'Diff:',
            diff,
          ].join('\n\n'),
        },
      ],
    }),
  });
  if (!response.ok) {
    throw new Error(`AI API failed: ${response.status} ${await response.text()}`);
  }
  const data = await response.json();
  const content = data?.choices?.[0]?.message?.content;
  if (typeof content !== 'string' || content.trim() === '') {
    throw new Error('AI API returned an empty response.');
  }
  return content.trim();
}

async function upsertComment(body) {
  const listResponse = await github(`/repos/${repo}/issues/${prNumber}/comments?per_page=100`);
  const comments = await listResponse.json();
  const existing = comments.find((c) => typeof c.body === 'string' && c.body.startsWith(MARKER));

  if (existing) {
    await github(`/repos/${repo}/issues/comments/${existing.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ body }),
    });
    return 'updated';
  }

  await github(`/repos/${repo}/issues/${prNumber}/comments`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ body }),
  });
  return 'created';
}

async function main() {
  const [diff, rules, pr] = await Promise.all([getDiff(), getRules(), getPrInfo()]);
  if (diff.trim() === '') {
    console.log('PR diff is empty. Skipping AI review.');
    return;
  }

  const truncated = diff.length > MAX_DIFF_CHARS
    ? `${diff.slice(0, MAX_DIFF_CHARS)}\n\n... [diff truncated, ${diff.length - MAX_DIFF_CHARS} chars omitted]`
    : diff;

  const review = await askModel({
    title: pr.title,
    body: pr.body.slice(0, 1_000),
    diff: truncated,
    rules,
  });

  const comment = `${MARKER}\n## AI Review\n\n${review}\n\n_Модель: \`${model}\`. Автоматичний огляд, не замінює людську перевірку._\n`;
  const action = await upsertComment(comment);
  console.log(`AI review comment ${action}.`);
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
