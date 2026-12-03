import fs from 'fs';
import path from 'path';
import {
  PUBLIC_MEDIA_DIR,
  getAgentStore,
  saveAgentStore,
  appendLog,
  updateAgentState,
  recordTask,
} from '../lib/storage.mjs';

function escapeXml(str) {
  return (str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function buildAcademicFeaturedSvg(title, category, examYear = '2026-27') {
  const safeTitle = escapeXml((title || 'Academic & Exam Guide').slice(0, 68));
  const safeCat = escapeXml((category || 'EDUCATION').toUpperCase());
  const safeYear = escapeXml(examYear);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#0A1E3D"/>
      <stop offset="55%" stop-color="#1C2E60"/>
      <stop offset="100%" stop-color="#0F172A"/>
    </linearGradient>
  </defs>
  <rect width="1200" height="630" fill="url(#bg)"/>
  <g stroke="#60A5FA" stroke-opacity="0.1" stroke-width="1">
    <line x1="0" y1="150" x2="1200" y2="150"/>
    <line x1="0" y1="315" x2="1200" y2="315"/>
    <line x1="0" y1="480" x2="1200" y2="480"/>
    <line x1="300" y1="0" x2="300" y2="630"/>
    <line x1="600" y1="0" x2="600" y2="630"/>
    <line x1="900" y1="0" x2="900" y2="630"/>
  </g>
  <!-- Educational Concept Illustration (Book, Blueprint & Academic Nodes) -->
  <g transform="translate(810,130)">
    <rect x="0" y="0" width="300" height="340" rx="22" fill="#1E293B" fill-opacity="0.7" stroke="#3B82F6" stroke-opacity="0.4"/>
    <circle cx="150" cy="105" r="52" fill="#2563EB" fill-opacity="0.25" stroke="#60A5FA" stroke-width="3"/>
    <path d="M110 95 L150 75 L190 95 L150 115 Z" fill="#93C5FD"/>
    <rect x="130" y="112" width="40" height="16" rx="4" fill="#60A5FA"/>
    <rect x="36" y="185" width="228" height="16" rx="8" fill="#334155"/>
    <rect x="36" y="185" width="175" height="16" rx="8" fill="#10B981"/>
    <rect x="36" y="220" width="228" height="16" rx="8" fill="#334155"/>
    <rect x="36" y="220" width="145" height="16" rx="8" fill="#3B82F6"/>
    <rect x="36" y="255" width="228" height="16" rx="8" fill="#334155"/>
    <rect x="36" y="255" width="205" height="16" rx="8" fill="#F59E0B"/>
    <text x="150" y="310" text-anchor="middle" fill="#CBD5E1" font-family="Arial, sans-serif" font-size="13" font-weight="bold">ACADEMIC YEAR ${safeYear}</text>
  </g>
  <rect x="80" y="110" width="320" height="36" rx="18" fill="#DC2626"/>
  <text x="240" y="133" text-anchor="middle" fill="#FFFFFF" font-family="Arial, sans-serif" font-size="13" font-weight="bold">${safeCat}</text>
  <text x="80" y="225" fill="#FFFFFF" font-family="Arial, sans-serif" font-size="38" font-weight="bold">${safeTitle.slice(0, 34)}</text>
  <text x="80" y="280" fill="#93C5FD" font-family="Arial, sans-serif" font-size="34" font-weight="bold">${safeTitle.slice(34, 68)}</text>
  <text x="80" y="455" fill="#CBD5E1" font-family="Arial, sans-serif" font-size="20">Syllabus • Preparation Strategy • Official References</text>
  <text x="80" y="510" fill="#94A3B8" font-family="Arial, sans-serif" font-size="15">Noble Education Academic Portal • Illustrative Educational Visual</text>
</svg>`;
}

function buildStudyRoadmapSvg(topic) {
  const safeTopic = escapeXml((topic || 'Academic Study Roadmap').slice(0, 52));
  return `<svg xmlns="http://www.w3.org/2000/svg" width="960" height="480" viewBox="0 0 960 480">
  <rect width="960" height="480" rx="20" fill="#0F172A"/>
  <text x="48" y="58" fill="#F8FAFC" font-family="Arial, sans-serif" font-size="22" font-weight="bold">Study Roadmap: ${safeTopic}</text>
  <rect x="48" y="96" width="270" height="320" rx="16" fill="#1E293B" stroke="#334155"/>
  <text x="72" y="138" fill="#60A5FA" font-family="Arial, sans-serif" font-size="16" font-weight="bold">1. OFFICIAL SYLLABUS</text>
  <text x="72" y="178" fill="#CBD5E1" font-family="Arial, sans-serif" font-size="14">• Check Official Circulars</text>
  <text x="72" y="210" fill="#CBD5E1" font-family="Arial, sans-serif" font-size="14">• NCERT / GSEB Textbooks</text>
  <text x="72" y="242" fill="#CBD5E1" font-family="Arial, sans-serif" font-size="14">• Chapter-Wise Weightage</text>
  <rect x="345" y="96" width="270" height="320" rx="16" fill="#1E293B" stroke="#334155"/>
  <text x="369" y="138" fill="#34D399" font-family="Arial, sans-serif" font-size="16" font-weight="bold">2. CONCEPT &amp; PYQs</text>
  <text x="369" y="178" fill="#CBD5E1" font-family="Arial, sans-serif" font-size="14">• Daily Practice Problems</text>
  <text x="369" y="210" fill="#CBD5E1" font-family="Arial, sans-serif" font-size="14">• Past 10 Years Papers</text>
  <text x="369" y="242" fill="#CBD5E1" font-family="Arial, sans-serif" font-size="14">• Doubt Resolution Desk</text>
  <rect x="642" y="96" width="270" height="320" rx="16" fill="#1E293B" stroke="#334155"/>
  <text x="666" y="138" fill="#FBBF24" font-family="Arial, sans-serif" font-size="16" font-weight="bold">3. MOCKS &amp; COUNSELLING</text>
  <text x="666" y="178" fill="#CBD5E1" font-family="Arial, sans-serif" font-size="14">• Timed Mock Exams</text>
  <text x="666" y="210" fill="#CBD5E1" font-family="Arial, sans-serif" font-size="14">• Revision Formula Sheets</text>
  <text x="666" y="242" fill="#CBD5E1" font-family="Arial, sans-serif" font-size="14">• Official Admission Portal</text>
</svg>`;
}

export async function runMediaCreatorAgent(articleInput = null) {
  const agentId = 'mediaCreator';
  const taskId = `task_${agentId}_${Date.now()}`;
  const config = getAgentStore('config', {});
  const agentCfg = config.agents?.[agentId];
  if (agentCfg && agentCfg.enabled === false) {
    return { skipped: true, reason: 'Agent is disabled' };
  }

  updateAgentState(agentId, { status: 'Running' });
  recordTask({ id: taskId, agentId, name: 'AI Educational Media & Infographic Generation', status: 'Running' });

  try {
    if (!fs.existsSync(PUBLIC_MEDIA_DIR)) {
      fs.mkdirSync(PUBLIC_MEDIA_DIR, { recursive: true });
    }

    const slugBase = (articleInput?.slug || `academic-guide-${Date.now()}`).replace(/[^a-z0-9-]/gi, '').slice(0, 50);
    const featuredFilename = `${slugBase}-featured.svg`;
    const diagramFilename = `${slugBase}-roadmap.svg`;

    fs.writeFileSync(
      path.join(PUBLIC_MEDIA_DIR, featuredFilename),
      buildAcademicFeaturedSvg(articleInput?.title, articleInput?.category, articleInput?.examYear),
      'utf-8'
    );
    fs.writeFileSync(
      path.join(PUBLIC_MEDIA_DIR, diagramFilename),
      buildStudyRoadmapSvg(articleInput?.title),
      'utf-8'
    );

    const mediaAssets = {
      featuredImage: `/images/ai-blog/${featuredFilename}`,
      featuredAlt: `Educational banner for ${articleInput?.title || 'Academic Update'}`,
      supportingImage: `/images/ai-blog/${diagramFilename}`,
      supportingAlt: `Study roadmap infographic for ${articleInput?.title || 'Academic Preparation'}`,
      generatedAt: new Date().toISOString(),
    };

    const mediaIndex = getAgentStore('media', []);
    saveAgentStore('media', [
      { ...mediaAssets, slug: slugBase, title: articleInput?.title || 'Academic Study Infographic' },
      ...mediaIndex,
    ].slice(0, 100));

    updateAgentState(agentId, {
      status: 'Idle',
      lastRun: new Date().toISOString(),
      runsCount: (agentCfg?.runsCount || 0) + 1,
    });
    recordTask({
      id: taskId,
      agentId,
      name: 'AI Educational Media & Infographic Generation',
      status: 'Completed',
      summary: `Generated 2 educational SVGs (${featuredFilename}, ${diagramFilename})`,
    });
    appendLog('info', agentId, `Generated educational featured image and study roadmap for "${slugBase}".`);
    return mediaAssets;
  } catch (err) {
    updateAgentState(agentId, { status: 'Failed', errorCount: (agentCfg?.errorCount || 0) + 1 });
    recordTask({ id: taskId, agentId, name: 'AI Educational Media & Infographic Generation', status: 'Failed', error: err.message });
    appendLog('error', agentId, `Educational Media failed: ${err.message}`);
    throw err;
  }
}
