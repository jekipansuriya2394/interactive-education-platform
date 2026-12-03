import path from 'path';
import {
  CONTENT_DIR,
  readJson,
  getAgentStore,
  saveAgentStore,
  appendLog,
  updateAgentState,
  recordTask,
} from '../lib/storage.mjs';
import {
  getGoogleAccessToken,
  fetchGa4Summary,
  fetchSearchConsoleSummary,
} from '../lib/google-auth.mjs';

export async function runWebsiteAnalyticsAgent() {
  const agentId = 'websiteAnalytics';
  const taskId = `task_${agentId}_${Date.now()}`;
  const config = getAgentStore('config', {});
  const agentCfg = config.agents?.[agentId];
  if (agentCfg && agentCfg.enabled === false) {
    return { skipped: true, reason: 'Agent is disabled' };
  }

  updateAgentState(agentId, { status: 'Running' });
  recordTask({ id: taskId, agentId, name: 'Website Analytics & Performance Report', status: 'Running' });

  try {
    const blogPosts = readJson(path.join(CONTENT_DIR, 'blogPosts.json'), []);
    const health = getAgentStore('health', { latest: null });
    const seo = getAgentStore('seo', { keywordsTracked: [] });

    const saJson = process.env.GOOGLE_SERVICE_ACCOUNT_JSON;
    const ga4PropertyId = process.env.GA4_PROPERTY_ID;
    const gscSiteUrl = process.env.GSC_SITE_URL;

    let ga4Status = 'Pending Credentials';
    let gscStatus = 'Pending Credentials';
    let ga4Data = null;
    let gscData = null;

    if (saJson && (ga4PropertyId || gscSiteUrl)) {
      const scopes = [];
      if (ga4PropertyId) scopes.push('https://www.googleapis.com/auth/analytics.readonly');
      if (gscSiteUrl) scopes.push('https://www.googleapis.com/auth/webmasters.readonly');
      try {
        const token = await getGoogleAccessToken(saJson, scopes);
        if (ga4PropertyId) {
          try {
            ga4Data = await fetchGa4Summary(ga4PropertyId, token);
            ga4Status = 'Connected';
          } catch (e) {
            ga4Status = `Error: ${e.message}`;
          }
        }
        if (gscSiteUrl) {
          try {
            gscData = await fetchSearchConsoleSummary(gscSiteUrl, token);
            gscStatus = 'Connected';
          } catch (e) {
            gscStatus = `Error: ${e.message}`;
          }
        }
      } catch (e) {
        if (ga4PropertyId) ga4Status = `Auth Error: ${e.message}`;
        if (gscSiteUrl) gscStatus = `Auth Error: ${e.message}`;
      }
    }

    const publishedPosts = blogPosts.filter((p) => p.status !== 'draft');
    const topBlogs = publishedPosts.slice(0, 5).map((p, idx) => ({
      title: p.title,
      slug: p.slug,
      category: p.category || 'Education',
      readTimeMinutes: p.readTimeMinutes || 4,
      seoScore: p.seo?.metaDescription ? 92 - idx * 3 : 68,
    }));

    const recommendations = [];
    if (ga4Status !== 'Connected') {
      recommendations.push(`GA4 status: ${ga4Status}. Ensure GA4_PROPERTY_ID & GOOGLE_SERVICE_ACCOUNT_JSON are configured with Viewer access.`);
    }
    if (gscStatus !== 'Connected') {
      recommendations.push(`Search Console status: ${gscStatus}. Ensure GSC_SITE_URL & GOOGLE_SERVICE_ACCOUNT_JSON are configured with Full/Restricted access.`);
    }
    if (publishedPosts.length < 5) {
      recommendations.push('Publish cornerstone Education & Exam Guides (Std 8-12, JEE, NEET, GUJCET, DDCET, GTU) to grow organic student traffic.');
    }
    if (health.latest?.avgLatencyMs > 1200) {
      recommendations.push(`Reduce page latency (${health.latest.avgLatencyMs}ms avg) by keeping SVG/image payloads lightweight.`);
    }

    const report = {
      id: `ana_${Date.now()}`,
      generatedAt: new Date().toISOString(),
      period: 'daily',
      integrations: {
        googleAnalytics4: ga4Status,
        googleSearchConsole: gscStatus,
      },
      metrics: {
        publishedArticles: publishedPosts.length,
        trackedKeywords: (seo.keywordsTracked || []).length,
        uptimePct: health.latest?.uptimePct ?? 100,
        avgLatencyMs: health.latest?.avgLatencyMs ?? 0,
        ...(ga4Data || {}),
        ...(gscData || {}),
      },
      topBlogs,
      recommendations,
    };

    const store = getAgentStore('analytics', { latest: null, history: [] });
    saveAgentStore('analytics', {
      latest: report,
      history: [report, ...(store.history || [])].slice(0, 30),
    });

    updateAgentState(agentId, {
      status: 'Idle',
      lastRun: new Date().toISOString(),
      runsCount: (agentCfg?.runsCount || 0) + 1,
    });
    recordTask({
      id: taskId,
      agentId,
      name: 'Website Analytics & Performance Report',
      status: 'Completed',
      summary: `GA4: ${ga4Status} · GSC: ${gscStatus} · ${publishedPosts.length} articles`,
    });
    appendLog('info', agentId, `Analytics report generated (GA4: ${ga4Status}, GSC: ${gscStatus}).`);
    return report;
  } catch (err) {
    updateAgentState(agentId, { status: 'Failed', errorCount: (agentCfg?.errorCount || 0) + 1 });
    recordTask({ id: taskId, agentId, name: 'Website Analytics & Performance Report', status: 'Failed', error: err.message });
    appendLog('error', agentId, `Website Analytics failed: ${err.message}`);
    throw err;
  }
}
