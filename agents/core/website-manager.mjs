import fs from 'fs';
import path from 'path';
import {
  ROOT_DIR,
  getAgentStore,
  saveAgentStore,
  appendLog,
  updateAgentState,
  recordTask,
} from '../lib/storage.mjs';

const TARGET_ROUTES = ['/', '/about', '/courses', '/gallery', '/blog', '/results', '/contact'];

async function checkUrl(url) {
  const start = Date.now();
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 8000);
    const res = await fetch(url, { method: 'GET', signal: controller.signal });
    clearTimeout(timer);
    const latencyMs = Date.now() - start;
    const html = await res.text();
    const hasViewport = /name=["']viewport["']/i.test(html);
    const hasTitle = /<title>[^<]+<\/title>/i.test(html);
    return {
      url,
      status: res.status,
      ok: res.ok,
      latencyMs,
      hasViewport,
      hasTitle,
      headers: {
        xFrameOptions: res.headers.get('x-frame-options'),
        contentType: res.headers.get('content-type'),
        cacheControl: res.headers.get('cache-control'),
      },
    };
  } catch (err) {
    return {
      url,
      status: 0,
      ok: false,
      latencyMs: Date.now() - start,
      error: err.message,
    };
  }
}

function scanLocalContentHealth() {
  const recommendations = [];
  const brokenLocalMedia = [];
  const blogPosts = fs.existsSync(path.join(ROOT_DIR, 'content', 'blogPosts.json'))
    ? JSON.parse(fs.readFileSync(path.join(ROOT_DIR, 'content', 'blogPosts.json'), 'utf-8'))
    : [];

  const now = Date.now();
  const ninetyDaysMs = 90 * 24 * 60 * 60 * 1000;
  let outdatedCount = 0;

  for (const post of blogPosts) {
    const updated = new Date(post.updatedAt || post.publishedAt || 0).getTime();
    if (updated && now - updated > ninetyDaysMs) {
      outdatedCount++;
    }
    if (post.featuredImage && post.featuredImage.startsWith('/images/')) {
      const localPath = path.join(ROOT_DIR, 'public', post.featuredImage.replace(/^\//, ''));
      if (!fs.existsSync(localPath)) {
        brokenLocalMedia.push({ slug: post.slug, image: post.featuredImage });
      }
    }
    if (!post.seo?.metaDescription) {
      recommendations.push(`Add meta description to blog post "${post.title}"`);
    }
  }

  if (outdatedCount > 0) {
    recommendations.push(`${outdatedCount} blog post(s) have not been reviewed in 90+ days; schedule Content Update Agent.`);
  }
  if (brokenLocalMedia.length > 0) {
    recommendations.push(`Detected ${brokenLocalMedia.length} missing local blog image(s); trigger Media Creation Agent.`);
  }

  // Check index.html viewport & SEO basics
  const indexHtmlPath = path.join(ROOT_DIR, 'index.html');
  const indexHtml = fs.existsSync(indexHtmlPath) ? fs.readFileSync(indexHtmlPath, 'utf-8') : '';
  const mobileReady = /name=["']viewport["']/i.test(indexHtml);
  if (!mobileReady) recommendations.push('Add responsive viewport meta tag in index.html');

  return {
    totalBlogPosts: blogPosts.length,
    outdatedCount,
    brokenLocalMedia,
    mobileReady,
    recommendations,
  };
}

export async function runWebsiteManagerAgent() {
  const agentId = 'websiteManager';
  const taskId = `task_${agentId}_${Date.now()}`;
  const config = getAgentStore('config', {});
  const agentCfg = config.agents?.[agentId];
  if (agentCfg && agentCfg.enabled === false) {
    return { skipped: true, reason: 'Agent is disabled' };
  }

  updateAgentState(agentId, { status: 'Running' });
  recordTask({ id: taskId, agentId, name: '24/7 Website Health & Technical Audit', status: 'Running' });

  try {
    const baseUrl = (
      process.env.SITE_URL ||
      'https://jekipansuriya2394.github.io/interactive-education-platform'
    ).replace(/\/$/, '');

    const checks = [];
    for (const route of TARGET_ROUTES) {
      checks.push(await checkUrl(`${baseUrl}${route}`));
    }

    const passedChecks = checks.filter((c) => c.ok).length;
    const avgLatencyMs = checks.length
      ? Math.round(checks.reduce((acc, c) => acc + (c.latencyMs || 0), 0) / checks.length)
      : 0;
    const contentHealth = scanLocalContentHealth();

    const uptimePct = Math.round((passedChecks / checks.length) * 100);
    const report = {
      id: `health_${Date.now()}`,
      checkedAt: new Date().toISOString(),
      baseUrl,
      uptimePct,
      avgLatencyMs,
      routesChecked: checks.length,
      routesHealthy: passedChecks,
      checks,
      contentHealth,
      recommendations: [
        ...contentHealth.recommendations,
        ...(avgLatencyMs > 2000 ? ['Average response latency > 2000ms; review asset bundle size.'] : []),
        ...(uptimePct < 100 ? ['One or more routes returned non-200 status; inspect deployment.'] : []),
      ],
    };

    const history = getAgentStore('health', { latest: null, history: [] });
    const updatedHistory = [report, ...(history.history || [])].slice(0, 30);
    saveAgentStore('health', { latest: report, history: updatedHistory });

    updateAgentState(agentId, {
      status: 'Idle',
      lastRun: new Date().toISOString(),
      runsCount: (agentCfg?.runsCount || 0) + 1,
    });
    recordTask({
      id: taskId,
      agentId,
      name: '24/7 Website Health & Technical Audit',
      status: 'Completed',
      summary: `${uptimePct}% uptime across ${checks.length} routes (${avgLatencyMs}ms avg)`,
    });
    appendLog('info', agentId, `Health check completed: ${uptimePct}% uptime, ${avgLatencyMs}ms avg latency.`);
    return report;
  } catch (err) {
    updateAgentState(agentId, {
      status: 'Failed',
      errorCount: (agentCfg?.errorCount || 0) + 1,
    });
    recordTask({ id: taskId, agentId, name: '24/7 Website Health & Technical Audit', status: 'Failed', error: err.message });
    appendLog('error', agentId, `Website Manager failed: ${err.message}`);
    throw err;
  }
}
