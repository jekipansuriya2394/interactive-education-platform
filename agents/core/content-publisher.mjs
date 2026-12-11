import path from 'path';
import {
  CONTENT_DIR,
  SYNC_DATA_PATH,
  readJson,
  writeJson,
  getAgentStore,
  saveAgentStore,
  appendLog,
  updateAgentState,
  recordTask,
} from '../lib/storage.mjs';
import { validateQualityControl } from '../lib/safety.mjs';

export function publishArticleToCms(article) {
  const blogFile = path.join(CONTENT_DIR, 'blogPosts.json');
  const existingPosts = readJson(blogFile, []);
  const existing = existingPosts.find((p) => p.slug === article.slug);
  const isPlaceholder = existing && ((existing.content || '').includes('Start writing your educational guide here') || (existing.content || '').replace(/<[^>]+>/g, '').trim().length < 250);
  if (existing && !isPlaceholder) {
    throw new Error(`Duplicate publish prevented for slug "${article.slug}"`);
  }

  const publishedPost = {
    ...article,
    status: 'published',
    publishedAt: article.publishedAt || new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };

  const updatedPosts = [publishedPost, ...existingPosts.filter((p) => p.slug !== article.slug)];
  writeJson(blogFile, updatedPosts);

  // Also sync into src/data/sync_data.json for local dev server consistency
  const syncData = readJson(SYNC_DATA_PATH, {});
  syncData.blogPosts = updatedPosts;
  writeJson(SYNC_DATA_PATH, syncData);

  return publishedPost;
}

export async function runContentPublisherAgent(articleInput = null, options = {}) {
  const agentId = 'contentPublisher';
  const taskId = `task_${agentId}_${Date.now()}`;
  const config = getAgentStore('config', {});
  const agentCfg = config.agents?.[agentId];
  if (agentCfg && agentCfg.enabled === false) {
    return { skipped: true, reason: 'Agent is disabled' };
  }

  updateAgentState(agentId, { status: 'Running' });
  recordTask({ id: taskId, agentId, name: 'CMS Content Publishing', status: 'Running' });

  try {
    const existingPosts = readJson(path.join(CONTENT_DIR, 'blogPosts.json'), []);
    const approvals = getAgentStore('approvals', []);

    if (!articleInput) {
      // If called standalone, process any approved items in Approval Centre
      const readyItems = approvals.filter((a) => a.approvalStatus === 'approved');
      if (readyItems.length === 0) {
        updateAgentState(agentId, { status: 'Idle', lastRun: new Date().toISOString(), runsCount: (agentCfg?.runsCount || 0) + 1 });
        recordTask({ id: taskId, agentId, name: 'CMS Content Publishing', status: 'Completed', summary: 'No approved articles waiting in queue' });
        return { publishedCount: 0, queuedCount: approvals.filter((a) => a.approvalStatus === 'pending').length };
      }

      const published = [];
      const updatedApprovals = approvals.map((item) => {
        if (item.approvalStatus === 'approved') {
          const pub = publishArticleToCms(item.article);
          published.push(pub);
          return { ...item, approvalStatus: 'published', publishedAt: pub.publishedAt };
        }
        return item;
      });
      saveAgentStore('approvals', updatedApprovals);
      updateAgentState(agentId, { status: 'Idle', lastRun: new Date().toISOString(), runsCount: (agentCfg?.runsCount || 0) + 1 });
      recordTask({ id: taskId, agentId, name: 'CMS Content Publishing', status: 'Completed', summary: `Published ${published.length} approved article(s)` });
      appendLog('info', agentId, `Published ${published.length} approved article(s) to CMS.`);
      return { published };
    }

    // Quality control gate before publishing or queueing
    const qc = validateQualityControl(articleInput, existingPosts);
    if (!qc.passed) {
      throw new Error(`Quality control rejected article: ${qc.failures.join('; ')}`);
    }

    const autoPublish = options.forcePublish || config.approvalRules?.autoPublish === true;
    if (autoPublish) {
      const pub = publishArticleToCms(articleInput);
      updateAgentState(agentId, { status: 'Idle', lastRun: new Date().toISOString(), runsCount: (agentCfg?.runsCount || 0) + 1 });
      recordTask({ id: taskId, agentId, name: 'CMS Content Publishing', status: 'Completed', summary: `Auto-published "${pub.title}"` });
      appendLog('info', agentId, `Auto-published "${pub.title}" (/blog).`);
      return { mode: 'published', article: pub };
    } else {
      const approvalEntry = {
        id: `apr_${Date.now()}`,
        approvalStatus: 'pending',
        createdAt: new Date().toISOString(),
        article: articleInput,
        qcPassed: true,
      };
      saveAgentStore('approvals', [approvalEntry, ...approvals].slice(0, 100));
      updateAgentState(agentId, { status: 'Idle', lastRun: new Date().toISOString(), runsCount: (agentCfg?.runsCount || 0) + 1 });
      recordTask({ id: taskId, agentId, name: 'CMS Content Publishing', status: 'Completed', summary: `Queued "${articleInput.title}" in Approval Centre` });
      appendLog('info', agentId, `Queued "${articleInput.title}" in Approval Centre for admin review.`);
      return { mode: 'pending_approval', approval: approvalEntry };
    }
  } catch (err) {
    updateAgentState(agentId, { status: 'Failed', errorCount: (agentCfg?.errorCount || 0) + 1 });
    recordTask({ id: taskId, agentId, name: 'CMS Content Publishing', status: 'Failed', error: err.message });
    appendLog('error', agentId, `Content Publisher failed: ${err.message}`);
    throw err;
  }
}
