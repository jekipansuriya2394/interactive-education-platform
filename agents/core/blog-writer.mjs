import {
  getAgentStore,
  readJson,
  CONTENT_DIR,
  appendLog,
  updateAgentState,
  recordTask,
} from '../lib/storage.mjs';
import { generateWithLLM, hasLlmCredentials } from '../lib/llm.mjs';
import { EDUCATIONAL_DISCLAIMER_HTML } from '../lib/safety.mjs';
import path from 'path';

function slugify(text) {
  return (text || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 75);
}

function buildFallbackEducationalArticle({ topic, category, keywords, sources, existingPosts }) {
  const kwPrimary = keywords?.[0] || topic.toLowerCase();
  const internalLinks = (existingPosts || [])
    .slice(0, 2)
    .map((p) => `<li><a href="/blog">${p.title}</a></li>`)
    .join('\n');

  const externalRefs = (sources || [])
    .slice(0, 4)
    .map((s) => `<li><a href="${s.url}" target="_blank" rel="noopener noreferrer">${s.source}: ${s.headline}</a></li>`)
    .join('\n');

  const content = `
<p>Understanding <strong>${topic}</strong> is an essential milestone for anyone learning how Indian and global financial markets operate. Rather than chasing short-term tips, disciplined market participants study structure, probability, and risk control first.</p>

<h2>What Is ${topic}?</h2>
<p>In financial market education, <strong>${kwPrimary}</strong> refers to the systematic study of how buyers and sellers interact through price, volume, and time. By observing repeatable market behaviour, learners can build objective frameworks instead of emotional reactions.</p>

<h3>Core Principles Every Trader Should Study</h3>
<ul>
  <li><strong>Context Before Execution:</strong> Always identify whether the broader market environment is trending, ranging, or transitioning before analysing individual setups.</li>
  <li><strong>Defined Invalidation:</strong> Every educational chart study starts by defining where the hypothesis is proven wrong—this forms the basis of a stop-loss level.</li>
  <li><strong>Consistent Position Sizing:</strong> Risking a small, fixed percentage of capital per trade protects longevity during inevitable losing streaks.</li>
</ul>

<h2>Illustrative Educational Example</h2>
<p>Suppose a learner is studying a hypothetical NIFTY or equity chart in a classroom simulation. Instead of guessing direction, they mark a clear historical support zone, wait for price reaction confirmation, and calculate a minimum 1:2 risk-to-reward ratio before evaluating the setup. Notice that this is purely an educational framework—never a guaranteed outcome.</p>

<h3>Common Mistakes to Avoid</h3>
<ol>
  <li>Over-leveraging positions without calculating maximum acceptable drawdown.</li>
  <li>Moving stop-losses further away out of hope when a market moves against a thesis.</li>
  <li>Confusing recent market news headlines with a complete trading plan.</li>
</ol>

<h2>Frequently Asked Questions (FAQs)</h2>
<h3>Is ${topic} suitable for beginners?</h3>
<p>Yes. Beginners benefit most from practicing these concepts on historical charts and paper-trading journals before committing real capital.</p>

<h3>Does mastering ${kwPrimary} guarantee profits?</h3>
<p>No. Financial markets carry inherent uncertainty and risk. Education improves decision-making discipline and risk management, never certainty of returns.</p>

${internalLinks ? `<h2>Related Articles on Our Platform</h2><ul>${internalLinks}</ul>` : ''}

<h2>Verified Research &amp; Educational References</h2>
<ul>
${externalRefs}
</ul>

<h2>Conclusion</h2>
<p>Long-term growth in trading education comes from patience, journaling, and strict risk management. Keep refining your process and reviewing verified market literature.</p>

${EDUCATIONAL_DISCLAIMER_HTML}
`.trim();

  return {
    title: topic,
    slug: `${slugify(topic)}-${Date.now().toString().slice(-4)}`,
    category: category || 'Education Tips',
    excerpt: `A complete educational guide to ${topic} covering core principles, practical examples, common mistakes, FAQs, and risk management.`,
    content,
    readTimeMinutes: 6,
    tags: keywords || ['Trading Education', 'Risk Management'],
    seo: {
      metaTitle: `${topic} | Trading Education Guide`,
      metaDescription: `Learn ${topic} with clear examples, FAQs, and risk management principles for Indian and global stock markets.`,
      primaryKeyword: kwPrimary,
      searchIntent: 'Informational / Educational',
    },
  };
}

export async function runBlogWriterAgent(researchInput = null, seoInput = null) {
  const agentId = 'blogWriter';
  const taskId = `task_${agentId}_${Date.now()}`;
  const config = getAgentStore('config', {});
  const agentCfg = config.agents?.[agentId];
  if (agentCfg && agentCfg.enabled === false) {
    return { skipped: true, reason: 'Agent is disabled' };
  }

  updateAgentState(agentId, { status: 'Running' });
  recordTask({ id: taskId, agentId, name: 'AI Blog Article Generation', status: 'Running' });

  try {
    const researchStore = getAgentStore('research', { reports: [] });
    const latestResearch = researchInput || researchStore.reports?.[0];
    if (!latestResearch) {
      throw new Error('No research report available. Run Trading Market Research Agent first.');
    }

    const existingPosts = readJson(path.join(CONTENT_DIR, 'blogPosts.json'), []);
    const topic = seoInput?.optimizedTitle || latestResearch.recommendedTopic;
    const keywords = seoInput?.keywords || latestResearch.keywords || ['trading education'];
    const sources = latestResearch.sources || [];

    let draft = null;
    if (hasLlmCredentials()) {
      try {
        const refList = sources.map((s) => `- ${s.source}: ${s.headline} (${s.url})`).join('\n');
        const internalList = existingPosts.slice(0, 3).map((p) => `- ${p.title} (/blog)`).join('\n');
        const llmDraft = await generateWithLLM({
          systemPrompt:
            'You are an expert Financial & Trading Education Blog Writer. Write original, human-readable, SEO-structured HTML articles (using <h2>, <h3>, <p>, <ul>, <ol>) strictly for education—never give trading signals, stock tips, or guaranteed returns. Return JSON with keys: title, slug, excerpt, category, content, readTimeMinutes, tags, seo: {metaTitle, metaDescription, primaryKeyword, searchIntent}.',
          userPrompt: `Write a comprehensive educational article on "${topic}".\nTarget keywords: ${keywords.join(', ')}.\nVerified references to cite:\n${refList}\nInternal articles to link:\n${internalList}`,
          jsonMode: true,
          temperature: 0.5,
        });
        if (llmDraft?.title && llmDraft?.content) {
          draft = {
            ...llmDraft,
            content: `${llmDraft.content}\n\n${EDUCATIONAL_DISCLAIMER_HTML}`,
          };
        }
      } catch {
        // Fallback to deterministic structured educational writer
      }
    }

    if (!draft) {
      draft = buildFallbackEducationalArticle({
        topic,
        category: latestResearch.category,
        keywords,
        sources,
        existingPosts,
      });
    }

    const article = {
      ...draft,
      author: 'Noble AI Editorial Team',
      authorAvatar: '',
      sources,
      status: 'draft',
      generatedBy: 'AI Blog Writer Agent',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      publishedAt: new Date().toISOString(),
    };

    updateAgentState(agentId, {
      status: 'Idle',
      lastRun: new Date().toISOString(),
      runsCount: (agentCfg?.runsCount || 0) + 1,
    });
    recordTask({
      id: taskId,
      agentId,
      name: 'AI Blog Article Generation',
      status: 'Completed',
      summary: `Drafted "${article.title}" (${article.readTimeMinutes} min read)`,
    });
    appendLog('info', agentId, `Generated educational article draft: "${article.title}".`);
    return article;
  } catch (err) {
    updateAgentState(agentId, { status: 'Failed', errorCount: (agentCfg?.errorCount || 0) + 1 });
    recordTask({ id: taskId, agentId, name: 'AI Blog Article Generation', status: 'Failed', error: err.message });
    appendLog('error', agentId, `Blog Writer failed: ${err.message}`);
    throw err;
  }
}
