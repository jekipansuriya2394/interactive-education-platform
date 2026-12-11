import { getAgentStore, saveAgentStore, appendLog } from './lib/storage.mjs';
import { runWebsiteManagerAgent } from './core/website-manager.mjs';
import { runMarketResearchAgent } from './core/market-research.mjs';
import { runBlogWriterAgent } from './core/blog-writer.mjs';
import { runMediaCreatorAgent } from './core/media-creator.mjs';
import { runSeoGrowthAgent } from './core/seo-growth.mjs';
import { runContentPublisherAgent, publishArticleToCms } from './core/content-publisher.mjs';
import { runWebsiteAnalyticsAgent } from './core/website-analytics.mjs';
import { runContentUpdateAgent } from './core/content-updater.mjs';
import { runSupervisorPipeline } from './core/supervisor.mjs';

export async function executeAgentById(agentId) {
  switch (agentId) {
    case 'websiteManager':
      return runWebsiteManagerAgent();
    case 'marketResearch':
      return runMarketResearchAgent();
    case 'blogWriter':
      return runBlogWriterAgent();
    case 'mediaCreator':
      return runMediaCreatorAgent();
    case 'seoGrowth':
      return runSeoGrowthAgent();
    case 'contentPublisher':
      return runContentPublisherAgent();
    case 'websiteAnalytics':
      return runWebsiteAnalyticsAgent();
    case 'contentUpdater':
      return runContentUpdateAgent();
    case 'supervisor':
      return runSupervisorPipeline('content_production');
    default:
      throw new Error(`Unknown agentId: ${agentId}`);
  }
}

export async function handleApprovalAction(approvalId, action) {
  const approvals = getAgentStore('approvals', []);
  const target = approvals.find((a) => a.id === approvalId);
  if (!target) throw new Error(`Approval item ${approvalId} not found`);

  if (action === 'approve') {
    const published = publishArticleToCms(target.article);
    const updated = approvals.map((a) =>
      a.id === approvalId ? { ...a, approvalStatus: 'published', publishedAt: published.publishedAt } : a
    );
    saveAgentStore('approvals', updated);
    appendLog('info', 'contentPublisher', `Admin approved & published "${published.title}".`);
    return { success: true, published };
  }

  if (action === 'reject') {
    const updated = approvals.map((a) =>
      a.id === approvalId ? { ...a, approvalStatus: 'rejected', rejectedAt: new Date().toISOString() } : a
    );
    saveAgentStore('approvals', updated);
    appendLog('info', 'supervisor', `Admin rejected draft "${target.article?.title}".`);
    return { success: true, rejected: true };
  }

  throw new Error(`Unsupported approval action: ${action}`);
}

// CLI execution
if (process.argv[1] && process.argv[1].endsWith('runner.mjs')) {
  const args = process.argv.slice(2);
  const getArg = (flag) => {
    const idx = args.indexOf(flag);
    return idx >= 0 && args[idx + 1] ? args[idx + 1] : null;
  };

  const agent = getArg('--agent');
  const mode = getArg('--mode');
  const topic = getArg('--topic');
  const prompt = getArg('--prompt');
  const forcePublish = args.includes('--force-publish');
  const approveId = getArg('--approve');
  const rejectId = getArg('--reject');

  (async () => {
    try {
      let out;
      if (approveId) {
        out = await handleApprovalAction(approveId, 'approve');
      } else if (rejectId) {
        out = await handleApprovalAction(rejectId, 'reject');
      } else if (agent) {
        out = await executeAgentById(agent);
      } else {
        out = await runSupervisorPipeline(mode || 'content_production', {
          customTopic: topic,
          customPrompt: prompt,
          forcePublish,
        });
      }
      console.log(JSON.stringify({ ok: true, out }, null, 2));
      process.exit(0);
    } catch (err) {
      console.error(JSON.stringify({ ok: false, error: err.message }, null, 2));
      process.exit(1);
    }
  })();
}
