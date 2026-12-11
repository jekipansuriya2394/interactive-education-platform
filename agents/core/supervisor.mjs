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
import { validateQualityControl } from '../lib/safety.mjs';
import { runWebsiteManagerAgent } from './website-manager.mjs';
import { runMarketResearchAgent } from './market-research.mjs';
import { runSeoGrowthAgent } from './seo-growth.mjs';
import { runBlogWriterAgent } from './blog-writer.mjs';
import { runMediaCreatorAgent } from './media-creator.mjs';
import { runContentPublisherAgent } from './content-publisher.mjs';
import { runWebsiteAnalyticsAgent } from './website-analytics.mjs';
import { runContentUpdateAgent } from './content-updater.mjs';

async function withRetry(fn, maxRetries = 2, label = 'task') {
  let lastErr;
  for (let attempt = 1; attempt <= maxRetries; attempt++) {
    try {
      return await fn();
    } catch (err) {
      lastErr = err;
      appendLog('error', 'supervisor', `${label} attempt ${attempt} failed: ${err.message}`);
    }
  }
  throw lastErr;
}

export async function runSupervisorPipeline(mode = 'content_production', options = {}) {
  const agentId = 'supervisor';
  const taskId = `task_${agentId}_${Date.now()}`;
  const config = getAgentStore('config', {});
  const maxRetries = config.approvalRules?.maxRetries || 2;

  updateAgentState(agentId, { status: 'Running' });
  recordTask({ id: taskId, agentId, name: `Supervisor Pipeline (${mode})`, status: 'Running' });

  try {
    let result = {};

    if (mode === 'monitoring_24x7') {
      result.health = await withRetry(() => runWebsiteManagerAgent(), maxRetries, 'Website Manager');
    } else if (mode === 'morning_research') {
      result.research = await withRetry(() => runMarketResearchAgent(), maxRetries, 'Market Research');
      result.seo = await withRetry(() => runSeoGrowthAgent(result.research), maxRetries, 'SEO Validation');
    } else if (mode === 'content_production') {
      // Full 8-step autonomous content production pipeline
      const research = await withRetry(
        () => runMarketResearchAgent(options.customTopic || null),
        maxRetries,
        'Step 1: Market Research'
      );
      const seo = await withRetry(() => runSeoGrowthAgent(research), maxRetries, 'Step 2: SEO Validation');
      const draft = await withRetry(
        () => runBlogWriterAgent(research, seo, options.customPrompt || null),
        maxRetries,
        'Step 3: Blog Writer'
      );
      const media = await withRetry(() => runMediaCreatorAgent(draft), maxRetries, 'Step 4: Media Creator');

      const enrichedArticle = {
        ...draft,
        featuredImage: media.featuredImage,
        featuredAlt: media.featuredAlt,
        content: `${draft.content}\n<figure class="blog-figure"><img src="${media.supportingImage}" alt="${media.supportingAlt}" /><figcaption>${media.supportingAlt}</figcaption></figure>`,
      };

      // Step 5: Supervisor Quality Control Gate (check both published posts and pending/approved queue)
      const existingPosts = readJson(path.join(CONTENT_DIR, 'blogPosts.json'), []);
      const existingApprovals = getAgentStore('approvals', [])
        .filter((a) => a.approvalStatus !== 'rejected' && a.article)
        .map((a) => a.article);
      const qc = validateQualityControl(enrichedArticle, [...existingPosts, ...existingApprovals]);
      if (!qc.passed) {
        throw new Error(`Supervisor QC failed: ${qc.failures.join('; ')}`);
      }

      // Step 6: Content Publisher (auto-publish or queue for approval)
      const publishRes = await runContentPublisherAgent(enrichedArticle, {
        forcePublish: Boolean(options.forcePublish),
      });

      // Update content calendar
      const calendar = getAgentStore('calendar', []);
      saveAgentStore('calendar', [
        {
          id: `cal_${Date.now()}`,
          date: new Date().toISOString().slice(0, 10),
          title: enrichedArticle.title,
          category: enrichedArticle.category,
          contentType: enrichedArticle.contentType,
          examYear: enrichedArticle.examYear,
          status: publishRes.mode === 'published' ? 'Published' : 'Pending Approval',
        },
        ...calendar,
      ].slice(0, 60));

      result = { research, seo, media, publishRes, qc };
    } else if (mode === 'evening_analytics') {
      result.analytics = await withRetry(() => runWebsiteAnalyticsAgent(), maxRetries, 'Website Analytics');
      result.health = await withRetry(() => runWebsiteManagerAgent(), maxRetries, 'Evening Health Check');
    } else if (mode === 'weekly_update') {
      result.seo = await withRetry(() => runSeoGrowthAgent(), maxRetries, 'Weekly SEO Audit');
      result.updates = await withRetry(() => runContentUpdateAgent(), maxRetries, 'Weekly Content Refresh');
    } else if (mode === 'monthly_growth') {
      result.analytics = await withRetry(() => runWebsiteAnalyticsAgent(), maxRetries, 'Monthly Analytics');
      result.seo = await withRetry(() => runSeoGrowthAgent(), maxRetries, 'Monthly SEO');
      result.updates = await withRetry(() => runContentUpdateAgent(), maxRetries, 'Monthly Content Audit');
    }

    updateAgentState(agentId, {
      status: 'Idle',
      lastRun: new Date().toISOString(),
      runsCount: (config.agents?.[agentId]?.runsCount || 0) + 1,
    });
    recordTask({
      id: taskId,
      agentId,
      name: `Supervisor Pipeline (${mode})`,
      status: 'Completed',
      summary: `Completed ${mode} pipeline successfully`,
    });
    appendLog('info', agentId, `Supervisor completed "${mode}" workflow.`);
    return { success: true, mode, result };
  } catch (err) {
    updateAgentState(agentId, {
      status: 'Failed',
      errorCount: (config.agents?.[agentId]?.errorCount || 0) + 1,
    });
    recordTask({ id: taskId, agentId, name: `Supervisor Pipeline (${mode})`, status: 'Failed', error: err.message });
    appendLog('error', agentId, `Supervisor "${mode}" failed: ${err.message}`);
    throw err;
  }
}
