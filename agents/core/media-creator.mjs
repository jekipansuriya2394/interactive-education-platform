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

function buildEducationalFeaturedSvg(title, category) {
  const safeTitle = escapeXml((title || 'Trading Education').slice(0, 64));
  const safeCat = escapeXml((category || 'Market Education').toUpperCase());
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#0A1E3D"/>
      <stop offset="55%" stop-color="#1C2E60"/>
      <stop offset="100%" stop-color="#0F172A"/>
    </linearGradient>
  </defs>
  <rect width="1200" height="630" fill="url(#bg)"/>
  <g stroke="#3B82F6" stroke-opacity="0.12" stroke-width="1">
    <line x1="0" y1="150" x2="1200" y2="150"/>
    <line x1="0" y1="300" x2="1200" y2="300"/>
    <line x1="0" y1="450" x2="1200" y2="450"/>
    <line x1="300" y1="0" x2="300" y2="630"/>
    <line x1="600" y1="0" x2="600" y2="630"/>
    <line x1="900" y1="0" x2="900" y2="630"/>
  </g>
  <!-- Educational Candlestick Illustration (Conceptual, Not Live Market Data) -->
  <g transform="translate(770,130)">
    <line x1="40" y1="40" x2="40" y2="250" stroke="#10B981" stroke-width="4"/>
    <rect x="24" y="90" width="32" height="110" rx="6" fill="#10B981"/>
    <line x1="110" y1="90" x2="110" y2="290" stroke="#EF4444" stroke-width="4"/>
    <rect x="94" y="130" width="32" height="90" rx="6" fill="#EF4444"/>
    <line x1="180" y1="20" x2="180" y2="210" stroke="#10B981" stroke-width="4"/>
    <rect x="164" y="55" width="32" height="105" rx="6" fill="#10B981"/>
    <line x1="250" y1="0" x2="250" y2="180" stroke="#3B82F6" stroke-width="4"/>
    <rect x="234" y="30" width="32" height="95" rx="6" fill="#3B82F6"/>
    <line x1="0" y1="230" x2="310" y2="230" stroke="#F59E0B" stroke-width="2" stroke-dasharray="8 6"/>
    <text x="0" y="255" fill="#FCD34D" font-family="Arial, sans-serif" font-size="14" font-weight="bold">ILLUSTRATIVE SUPPORT ZONE</text>
  </g>
  <rect x="80" y="120" width="230" height="36" rx="18" fill="#DC2626"/>
  <text x="195" y="143" text-anchor="middle" fill="#FFFFFF" font-family="Arial, sans-serif" font-size="14" font-weight="bold">${safeCat}</text>
  <text x="80" y="235" fill="#FFFFFF" font-family="Arial, sans-serif" font-size="42" font-weight="bold">${safeTitle.slice(0, 34)}</text>
  <text x="80" y="290" fill="#93C5FD" font-family="Arial, sans-serif" font-size="36" font-weight="bold">${safeTitle.slice(34, 64)}</text>
  <text x="80" y="470" fill="#CBD5E1" font-family="Arial, sans-serif" font-size="20">Educational Concept Diagram • Risk Management &amp; Price Action</text>
  <text x="80" y="520" fill="#64748B" font-family="Arial, sans-serif" font-size="15">For educational purposes only — illustrative diagram, not financial advice.</text>
</svg>`;
}

function buildRiskDiagramSvg(topic) {
  const safeTopic = escapeXml((topic || 'Risk-Reward Framework').slice(0, 48));
  return `<svg xmlns="http://www.w3.org/2000/svg" width="960" height="480" viewBox="0 0 960 480">
  <rect width="960" height="480" rx="20" fill="#0F172A"/>
  <text x="48" y="58" fill="#F8FAFC" font-family="Arial, sans-serif" font-size="24" font-weight="bold">Educational Diagram: ${safeTopic}</text>
  <rect x="48" y="96" width="270" height="320" rx="16" fill="#1E293B" stroke="#334155"/>
  <text x="72" y="138" fill="#60A5FA" font-family="Arial, sans-serif" font-size="16" font-weight="bold">1. MARKET CONTEXT</text>
  <text x="72" y="175" fill="#CBD5E1" font-family="Arial, sans-serif" font-size="14">• Identify Trend / Range</text>
  <text x="72" y="205" fill="#CBD5E1" font-family="Arial, sans-serif" font-size="14">• Mark Key S/R Levels</text>
  <text x="72" y="235" fill="#CBD5E1" font-family="Arial, sans-serif" font-size="14">• Avoid Emotional Entries</text>
  <rect x="345" y="96" width="270" height="320" rx="16" fill="#1E293B" stroke="#334155"/>
  <text x="369" y="138" fill="#34D399" font-family="Arial, sans-serif" font-size="16" font-weight="bold">2. RISK CONTROL</text>
  <text x="369" y="175" fill="#CBD5E1" font-family="Arial, sans-serif" font-size="14">• Max 1% Capital Risk</text>
  <text x="369" y="205" fill="#CBD5E1" font-family="Arial, sans-serif" font-size="14">• Pre-defined Stop Loss</text>
  <text x="369" y="235" fill="#CBD5E1" font-family="Arial, sans-serif" font-size="14">• Min 1:2 Risk-Reward</text>
  <rect x="642" y="96" width="270" height="320" rx="16" fill="#1E293B" stroke="#334155"/>
  <text x="666" y="138" fill="#FBBF24" font-family="Arial, sans-serif" font-size="16" font-weight="bold">3. REVIEW &amp; JOURNAL</text>
  <text x="666" y="175" fill="#CBD5E1" font-family="Arial, sans-serif" font-size="14">• Log Entry Rationale</text>
  <text x="666" y="205" fill="#CBD5E1" font-family="Arial, sans-serif" font-size="14">• Track Discipline Score</text>
  <text x="666" y="235" fill="#CBD5E1" font-family="Arial, sans-serif" font-size="14">• Refine Process Weekly</text>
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
  recordTask({ id: taskId, agentId, name: 'AI Educational Media & Diagram Generation', status: 'Running' });

  try {
    if (!fs.existsSync(PUBLIC_MEDIA_DIR)) {
      fs.mkdirSync(PUBLIC_MEDIA_DIR, { recursive: true });
    }

    const slugBase = (articleInput?.slug || `trading-edu-${Date.now()}`).replace(/[^a-z0-9-]/gi, '').slice(0, 50);
    const featuredFilename = `${slugBase}-featured.svg`;
    const diagramFilename = `${slugBase}-diagram.svg`;

    fs.writeFileSync(
      path.join(PUBLIC_MEDIA_DIR, featuredFilename),
      buildEducationalFeaturedSvg(articleInput?.title, articleInput?.category),
      'utf-8'
    );
    fs.writeFileSync(
      path.join(PUBLIC_MEDIA_DIR, diagramFilename),
      buildRiskDiagramSvg(articleInput?.title),
      'utf-8'
    );

    const mediaAssets = {
      featuredImage: `/images/ai-blog/${featuredFilename}`,
      featuredAlt: `Educational illustration for ${articleInput?.title || 'Trading Education'}`,
      supportingImage: `/images/ai-blog/${diagramFilename}`,
      supportingAlt: `Step-by-step risk management and concept diagram for ${articleInput?.title || 'Trading Education'}`,
      generatedAt: new Date().toISOString(),
    };

    const mediaIndex = getAgentStore('media', []);
    saveAgentStore('media', [
      { ...mediaAssets, slug: slugBase, title: articleInput?.title || 'Standalone Diagram' },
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
      name: 'AI Educational Media & Diagram Generation',
      status: 'Completed',
      summary: `Generated 2 optimized educational SVGs (${featuredFilename}, ${diagramFilename})`,
    });
    appendLog('info', agentId, `Generated educational featured image and diagram for "${slugBase}".`);
    return mediaAssets;
  } catch (err) {
    updateAgentState(agentId, { status: 'Failed', errorCount: (agentCfg?.errorCount || 0) + 1 });
    recordTask({ id: taskId, agentId, name: 'AI Educational Media & Diagram Generation', status: 'Failed', error: err.message });
    appendLog('error', agentId, `Media Creation failed: ${err.message}`);
    throw err;
  }
}
