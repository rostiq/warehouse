const { setTimeout: sleep } = require('node:timers/promises');
const { performance } = require('node:perf_hooks');

const origin = 'https://reservoir.pp.ua';
const marker = '<!-- warehouse-health-monitor -->';

function monitorUrls(readinessEnabled) {
  return [origin + '/api/health', ...(readinessEnabled ? [origin + '/api/ready'] : [])];
}

async function probeHealth(url, {
  fetchImpl = fetch,
  attempts = 3,
  timeoutMs = 5_000,
  delayMs = 3_000,
  sleepImpl = sleep,
} = {}) {
  let result;
  for (let attempt = 1; attempt <= attempts; attempt += 1) {
    const started = performance.now();
    try {
      const response = await fetchImpl(url, {
        headers: { Accept: 'application/json' },
        redirect: 'error',
        signal: AbortSignal.timeout(timeoutMs),
      });
      if (response.status !== 200) {
        result = { ok: false, reason: 'unexpected_status', status: response.status };
      } else {
        const payload = await response.json();
        result = payload?.ok === true
          ? { ok: true, status: response.status }
          : { ok: false, reason: 'invalid_health_payload', status: response.status };
      }
    } catch {
      result = { ok: false, reason: 'request_or_json_error' };
    }
    result = { ...result, attempts: attempt, durationMs: Math.round(performance.now() - started) };
    if (result.ok) return result;
    if (attempt < attempts) await sleepImpl(delayMs);
  }
  return result;
}

async function notifyIncident({ github, context, results }) {
  const repo = context.repo;
  const failed = results.filter(({ result }) => !result.ok);
  const issues = await github.paginate(github.rest.issues.listForRepo, {
    ...repo, state: 'open', per_page: 100,
  });
  const incident = issues.find((issue) =>
    !issue.pull_request && issue.user?.login === 'github-actions[bot]' &&
    issue.body?.includes(marker),
  );
  const runUrl = `https://github.com/${repo.owner}/${repo.repo}/actions/runs/${context.runId}`;

  if (failed.length > 0) {
    if (!incident) {
      const details = failed.map(({ url, result }) =>
        `- ${url}: ${result.reason} (HTTP ${result.status ?? 'unavailable'}, ${result.attempts} attempts)`,
      ).join('\n');
      await github.rest.issues.create({
        ...repo,
        title: 'Warehouse availability incident',
        body: `${marker}\nHealth check failed after retries.\n\n${details}\n\n[Workflow run](${runUrl})`,
        assignees: [repo.owner],
      });
    }
    return false;
  }

  if (incident) {
    await github.rest.issues.createComment({
      ...repo, issue_number: incident.number, body: `Health checks recovered. [Workflow run](${runUrl})`,
    });
    await github.rest.issues.update({ ...repo, issue_number: incident.number, state: 'closed', state_reason: 'completed' });
  }
  return true;
}

module.exports = { monitorUrls, probeHealth, notifyIncident };
