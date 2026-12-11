import path from 'path';
import {
  getAgentStore,
  getAgentMemory,
  recordMemoryDecision,
  readJson,
  CONTENT_DIR,
  appendLog,
  updateAgentState,
  recordTask,
} from '../lib/storage.mjs';
import { generateWithLLM, hasLlmCredentials } from '../lib/llm.mjs';
import { ACADEMIC_VERIFICATION_NOTICE_HTML } from '../lib/safety.mjs';

function slugify(text) {
  return (text || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 75);
}

function buildFallbackAcademicArticle({ topic, category, contentType, examYear, keywords, sources, existingPosts }) {
  const kwPrimary = keywords?.[0] || topic.toLowerCase();
  const internalLinks = (existingPosts || [])
    .slice(0, 2)
    .map((p) => `<li><a href="/blog">${p.title}</a></li>`)
    .join('\n');

  const externalRefs = (sources || [])
    .slice(0, 5)
    .map(
      (s) =>
        `<li><a href="${s.url}" target="_blank" rel="noopener noreferrer"><strong>${s.source}:</strong> ${s.headline}</a> (Notification Date: ${s.notificationDate || 'Official Portal'} · Verified: ${(s.lastVerifiedAt || '').slice(0, 10)})</li>`
    )
    .join('\n');

  const content = `
<p>Preparing effectively for <strong>${topic}</strong> (${examYear}) requires clear conceptual understanding, alignment with the official syllabus, and consistent practice. This guide provides students and parents with a structured academic roadmap based on verified official portals.</p>

<h2>Overview &amp; Academic Scope (${examYear})</h2>
<p>Under <strong>${category}</strong> (${contentType}), students should always start by downloading the latest official syllabus and information bulletin from the conducting authority. Focusing on <strong>${kwPrimary}</strong> early in the academic year helps build strong fundamentals and reduces last-minute exam stress.</p>

<h3>Key Preparation Pillars for Students</h3>
<ul>
  <li><strong>Syllabus &amp; NCERT/Textbook Mastery:</strong> Complete foundational chapters thoroughly before moving to advanced reference problems.</li>
  <li><strong>Previous Year Question Papers (PYQs):</strong> Solving past 5–10 years of board or entrance papers reveals recurring question patterns and chapter weightage.</li>
  <li><strong>Timed Mock Tests &amp; Error Log:</strong> Practice under real exam time limits and maintain a dedicated notebook for formulas, diagrams, and mistakes.</li>
</ul>

<h2>Important Guidelines on Dates, Cutoffs &amp; Official Circulars</h2>
<p>Note that tentative timelines may be revised by examination boards or admission committees. Students must never rely on unverified claims or social media forwards—always confirm registration windows, admit card releases, answer keys, and counselling rounds directly on the official websites listed below.</p>

<h3>Common Mistakes Students Should Avoid</h3>
<ol>
  <li>Skipping foundational NCERT/GSEB textbook concepts in favour of unverified shortcuts.</li>
  <li>Ignoring practical exams, internal assessments, or document verification checklists during ACPC/ACPDC/NTA counselling.</li>
  <li>Waiting until the final week to practice full-length mock tests.</li>
</ol>

<h2>Frequently Asked Questions (FAQs)</h2>
<h3>Where should students check official notifications for ${category}?</h3>
<p>Always check the official portal links listed in the Verified Official References section below before submitting forms or planning exam schedules.</p>

<h3>How can I get personal guidance for ${category} in Vadodara?</h3>
<p>Students can book a free academic counseling session at Noble Education (Waghodia Road, Vadodara) for structured coaching, mock tests, and admission guidance.</p>

${internalLinks ? `<h2>Related Academic Articles</h2><ul>${internalLinks}</ul>` : ''}

<h2>Verified Official &amp; Education References</h2>
<ul>
${externalRefs}
</ul>

<h2>Conclusion</h2>
<p>Consistent daily study, regular revision, and reliance on official notifications are the keys to success in <strong>${category}</strong>. Stay focused and verify all updates from official portals.</p>

${ACADEMIC_VERIFICATION_NOTICE_HTML}
`.trim();

  return {
    title: topic,
    slug: `${slugify(topic)}-${Date.now().toString().slice(-4)}`,
    category: category || 'School Education (Std 8-12)',
    contentType: contentType || 'Exam Preparation Guides',
    examYear: examYear || '2026-27',
    excerpt: `Complete ${examYear} academic guide on ${topic} covering syllabus strategy, preparation tips, FAQs, and official portal references.`,
    content,
    readTimeMinutes: 6,
    tags: [...(keywords || ['Education', 'Exam Guide']), category, examYear].filter(Boolean),
    seo: {
      metaTitle: `${topic} (${examYear}) | Noble Education`,
      metaDescription: `Verified ${examYear} academic guide for ${topic} — syllabus strategy, study tips, FAQs, and official source links.`,
      primaryKeyword: kwPrimary,
      searchIntent: 'Informational / Student Academic Guidance',
    },
  };
}

export async function runBlogWriterAgent(researchInput = null, seoInput = null, customPrompt = null) {
  const agentId = 'blogWriter';
  const taskId = `task_${agentId}_${Date.now()}`;
  const config = getAgentStore('config', {});
  const agentCfg = config.agents?.[agentId];
  if (agentCfg && agentCfg.enabled === false) {
    return { skipped: true, reason: 'Agent is disabled' };
  }

  updateAgentState(agentId, { status: 'Running' });
  recordTask({ id: taskId, agentId, name: 'AI Academic Blog Article Generation', status: 'Running' });

  try {
    const researchStore = getAgentStore('research', { reports: [] });
    const latestResearch = researchInput || researchStore.reports?.[0];
    if (!latestResearch) {
      throw new Error('No education research report available. Run Education & Exam Research Agent first.');
    }

    const existingPosts = readJson(path.join(CONTENT_DIR, 'blogPosts.json'), []);
    const topic = seoInput?.optimizedTitle || latestResearch.recommendedTopic;
    const category = latestResearch.category || 'School Education (Std 8-12)';
    const contentType = latestResearch.contentType || 'Exam Preparation Guides';
    const examYear = latestResearch.examYear || '2026-27';
    const keywords = seoInput?.keywords || latestResearch.keywords || ['education updates'];
    const sources = latestResearch.sources || [];

    let draft = null;
    const memory = getAgentMemory();
    const learnedRulesText = (memory.learnedRules || []).map((r) => `- ${r}`).join('\n');
    if (hasLlmCredentials()) {
      try {
        const refList = sources.map((s) => `- ${s.source}: ${s.headline} (${s.url})`).join('\n');
        const internalList = existingPosts.slice(0, 6).map((p) => `- ${p.title} (/blog)`).join('\n');
        const llmDraft = await generateWithLLM({
          systemPrompt:
            `You are a senior Indian Academic Mentor & Education Writer at Noble Education (Vadodara, Gujarat). Brand voice: ${memory.brandVoice}\nWrite genuinely human, deeply helpful, practical HTML articles (<h2>, <h3>, <p>, <ul>, <ol>, <div class="blog-callout blog-callout-tip">) with real study strategies, chapter tips, and FAQs. STRICT RULES: Never invent exam dates, cutoffs, or results; never include trading, stock market, or finance topics; clearly distinguish tentative vs official info.\nPERSISTENT EDITORIAL RULES TO NEVER FORGET:\n${learnedRulesText || '- Write deeply and practically for Indian students.'}\nReturn JSON with keys: title, slug, excerpt, category, contentType, examYear, content, readTimeMinutes, tags, seo: {metaTitle, metaDescription, primaryKeyword, searchIntent}.`,
          userPrompt: `Write a comprehensive, human-sounding educational article on "${topic}".\nCategory: ${category}\nContent Type: ${contentType}\nAcademic Year: ${examYear}\nTarget keywords: ${keywords.join(', ')}.\nVerified official & news references:\n${refList}\nAlready published articles (link naturally if relevant, never repeat them):\n${internalList}${customPrompt ? `\n\nFOLLOW ALL STRUCTURE, TABLE, SEO, ACCURACY, AND FAQ INSTRUCTIONS IN THIS USER BRIEF:\n${customPrompt.slice(0, 6000)}` : ''}`,
          jsonMode: true,
          temperature: 0.55,
        });
        if (llmDraft?.title && llmDraft?.content) {
          draft = {
            ...llmDraft,
            category: llmDraft.category || category,
            contentType: llmDraft.contentType || contentType,
            examYear: llmDraft.examYear || examYear,
            content: `${llmDraft.content}\n\n${ACADEMIC_VERIFICATION_NOTICE_HTML}`,
          };
        }
      } catch {
        // Fallback to deterministic structured academic writer
      }
    }
    recordMemoryDecision({ agent: 'blogWriter', action: 'drafted', title: draft?.title || topic, category });

    if (!draft) {
      draft = buildFallbackAcademicArticle({
        topic,
        category,
        contentType,
        examYear,
        keywords,
        sources,
        existingPosts,
      });
    }

    const article = {
      ...draft,
      author: 'Noble Academic Editorial Team',
      authorAvatar: '',
      sources,
      status: 'draft',
      generatedBy: 'AI Academic Blog Writer Agent',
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
      name: 'AI Academic Blog Article Generation',
      status: 'Completed',
      summary: `Drafted "${article.title}" (${article.category} · ${article.examYear})`,
    });
    appendLog('info', agentId, `Generated academic article draft: "${article.title}" (${article.category}).`);
    return article;
  } catch (err) {
    updateAgentState(agentId, { status: 'Failed', errorCount: (agentCfg?.errorCount || 0) + 1 });
    recordTask({ id: taskId, agentId, name: 'AI Academic Blog Article Generation', status: 'Failed', error: err.message });
    appendLog('error', agentId, `Academic Blog Writer failed: ${err.message}`);
    throw err;
  }
}
