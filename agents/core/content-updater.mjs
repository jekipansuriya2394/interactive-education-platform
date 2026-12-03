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
import { EDUCATIONAL_DISCLAIMER_HTML } from '../lib/safety.mjs';

export async function runContentUpdateAgent() {
  const agentId = 'contentUpdater';
  const taskId = `task_${agentId}_${Date.now()}`;
  const config = getAgentStore('config', {});
  const agentCfg = config.agents?.[agentId];
  if (agentCfg && agentCfg.enabled === false) {
    return { skipped: true, reason: 'Agent is disabled' };
  }

  updateAgentState(agentId, { status: 'Running' });
  recordTask({ id: taskId, agentId, name: 'Outdated Content Review & Refresh', status: 'Running' });

  try {
    const blogFile = path.join(CONTENT_DIR, 'blogPosts.json');
    const posts = readJson(blogFile, []);
    const revisions = [];
    const nowIso = new Date().toISOString();

    const updatedPosts = posts.map((post) => {
      let modified = false;
      const changes = [];
      const next = { ...post };

      if (!next.seo?.metaDescription && next.excerpt) {
        next.seo = { ...(next.seo || {}), metaDescription: next.excerpt.slice(0, 155), metaTitle: next.seo?.metaTitle || next.title };
        modified = true;
        changes.push('Added missing SEO metaDescription');
      }

      if (
        next.category &&
        /price|stock|trading|options|futures|risk|technical/i.test(`${next.title} ${next.category}`) &&
        !(next.content || '').includes('Educational Disclaimer')
      ) {
        next.content = `${next.content}\n\n${EDUCATIONAL_DISCLAIMER_HTML}`;
        modified = true;
        changes.push('Appended educational risk disclaimer');
      }

      if (modified) {
        next.updatedAt = nowIso;
        revisions.push({ slug: next.slug, title: next.title, updatedAt: nowIso, changes });
      }
      return next;
    });

    if (revisions.length > 0) {
      writeJson(blogFile, updatedPosts);
      const syncData = readJson(SYNC_DATA_PATH, {});
      syncData.blogPosts = updatedPosts;
      writeJson(SYNC_DATA_PATH, syncData);

      const history = getAgentStore('revisions', []);
      saveAgentStore('revisions', [...revisions, ...history].slice(0, 100));
    }

    updateAgentState(agentId, {
      status: 'Idle',
      lastRun: nowIso,
      runsCount: (agentCfg?.runsCount || 0) + 1,
    });
    recordTask({
      id: taskId,
      agentId,
      name: 'Outdated Content Review & Refresh',
      status: 'Completed',
      summary: `Reviewed ${posts.length} articles, updated ${revisions.length}`,
    });
    appendLog('info', agentId, `Content Update Agent reviewed ${posts.length} articles (${revisions.length} updated).`);
    return { reviewed: posts.length, updated: revisions.length, revisions };
  } catch (err) {
    updateAgentState(agentId, { status: 'Failed', errorCount: (agentCfg?.errorCount || 0) + 1 });
    recordTask({ id: taskId, agentId, name: 'Outdated Content Review & Refresh', status: 'Failed', error: err.message });
    appendLog('error', agentId, `Content Update failed: ${err.message}`);
    throw err;
  }
}
