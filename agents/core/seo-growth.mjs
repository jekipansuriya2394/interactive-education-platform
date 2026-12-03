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

export async function runSeoGrowthAgent(researchOrArticle = null) {
  const agentId = 'seoGrowth';
  const taskId = `task_${agentId}_${Date.now()}`;
  const config = getAgentStore('config', {});
  const agentCfg = config.agents?.[agentId];
  if (agentCfg && agentCfg.enabled === false) {
    return { skipped: true, reason: 'Agent is disabled' };
  }

  updateAgentState(agentId, { status: 'Running' });
  recordTask({ id: taskId, agentId, name: 'SEO & Growth Optimization Audit', status: 'Running' });

  try {
    const existingPosts = readJson(path.join(CONTENT_DIR, 'blogPosts.json'), []);
    const keywordMap = {};
    const cannibalizationWarnings = [];
    const missingMeta = [];

    for (const post of existingPosts) {
      const kw = (post.seo?.primaryKeyword || post.category || 'general').toLowerCase();
      if (!keywordMap[kw]) keywordMap[kw] = [];
      keywordMap[kw].push(post.slug);

      if (!post.seo?.metaTitle || !post.seo?.metaDescription) {
        missingMeta.push(post.slug);
      }
    }

    for (const [kw, slugs] of Object.entries(keywordMap)) {
      if (slugs.length > 1) {
        cannibalizationWarnings.push({ keyword: kw, conflictingSlugs: slugs });
      }
    }

    let optimizedPayload = null;
    if (researchOrArticle) {
      const title = researchOrArticle.title || researchOrArticle.recommendedTopic || 'Academic & Exam Guide';
      const primaryKeyword = researchOrArticle.keywords?.[0] || researchOrArticle.seo?.primaryKeyword || title.toLowerCase();
      const schemaMarkup = {
        '@context': 'https://schema.org',
        '@type': 'Article',
        headline: title,
        description: researchOrArticle.seo?.metaDescription || researchOrArticle.excerpt || `Academic guide on ${title}`,
        author: { '@type': 'Organization', name: 'Noble Education' },
        datePublished: new Date().toISOString(),
      };
      optimizedPayload = {
        optimizedTitle: title,
        keywords: researchOrArticle.keywords || [primaryKeyword, 'exam preparation', 'syllabus update'],
        schemaMarkup,
        seoScore: cannibalizationWarnings.some((w) => w.keyword === primaryKeyword) ? 82 : 94,
      };
    }

    const seoStore = getAgentStore('seo', { audits: [], keywordsTracked: [] });
    const auditEntry = {
      id: `seo_${Date.now()}`,
      auditedAt: new Date().toISOString(),
      totalPostsAudited: existingPosts.length,
      cannibalizationWarnings,
      missingMetaSlugs: missingMeta,
      recommendations: [
        ...(missingMeta.length > 0 ? [`Add SEO meta descriptions to ${missingMeta.length} post(s).`] : []),
        ...(cannibalizationWarnings.length > 0 ? [`Review ${cannibalizationWarnings.length} overlapping keyword group(s) to consolidate authority.`] : []),
        'Continue building topic clusters around GSEB/CBSE Std 8-12, JEE Main, NEET UG, GUJCET, DDCET, and GTU Engineering.',
      ],
      latestOptimization: optimizedPayload,
    };

    saveAgentStore('seo', {
      audits: [auditEntry, ...(seoStore.audits || [])].slice(0, 30),
      keywordsTracked: Object.keys(keywordMap),
    });

    updateAgentState(agentId, {
      status: 'Idle',
      lastRun: new Date().toISOString(),
      runsCount: (agentCfg?.runsCount || 0) + 1,
    });
    recordTask({
      id: taskId,
      agentId,
      name: 'SEO & Growth Optimization Audit',
      status: 'Completed',
      summary: `Audited ${existingPosts.length} posts (${cannibalizationWarnings.length} cannibalization alerts)`,
    });
    appendLog('info', agentId, `SEO audit completed across ${existingPosts.length} articles.`);
    return optimizedPayload || auditEntry;
  } catch (err) {
    updateAgentState(agentId, { status: 'Failed', errorCount: (agentCfg?.errorCount || 0) + 1 });
    recordTask({ id: taskId, agentId, name: 'SEO & Growth Optimization Audit', status: 'Failed', error: err.message });
    appendLog('error', agentId, `SEO & Growth failed: ${err.message}`);
    throw err;
  }
}
