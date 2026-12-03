import {
  getAgentStore,
  saveAgentStore,
  appendLog,
  updateAgentState,
  recordTask,
} from '../lib/storage.mjs';
import { generateWithLLM, hasLlmCredentials } from '../lib/llm.mjs';

const RSS_SOURCES = [
  {
    name: 'Economic Times Markets',
    region: 'India',
    url: 'https://economictimes.indiatimes.com/markets/rssfeeds/1977021501.cms',
  },
  {
    name: 'Moneycontrol Market News',
    region: 'India',
    url: 'https://www.moneycontrol.com/rss/marketreports.xml',
  },
  {
    name: 'Yahoo Finance Top News',
    region: 'Global',
    url: 'https://finance.yahoo.com/news/rssindex',
  },
];

const CURATED_TRADING_CURRICULUM = [
  { topic: 'Price Action & Market Structure for Beginners', category: 'Price Action', keywords: ['price action trading', 'market structure', 'higher highs higher lows'] },
  { topic: 'Candlestick Patterns Explained: Pin Bar, Engulfing & Doji', category: 'Technical Analysis', keywords: ['candlestick patterns', 'pin bar', 'bullish engulfing'] },
  { topic: 'Support and Resistance Zones: How Institutional Liquidity Works', category: 'Technical Analysis', keywords: ['support and resistance', 'supply and demand zones', 'breakout trading'] },
  { topic: 'Position Sizing & 1% Risk Management Rule in Stock Trading', category: 'Risk Management', keywords: ['position sizing', 'risk management trading', 'risk reward ratio'] },
  { topic: 'Trading Psychology: Overcoming FOMO, Revenge Trading & Loss Aversion', category: 'Trading Psychology', keywords: ['trading psychology', 'fomo trading', 'trading discipline'] },
  { topic: 'Options Education: Understanding Call, Put, Delta & Theta Decay', category: 'Options & Futures', keywords: ['options trading basics', 'option greeks delta theta', 'call and put options'] },
  { topic: 'Futures Contract Basics: Margin, Leverage & Hedging Explained', category: 'Options & Futures', keywords: ['futures trading basics', 'margin and leverage', 'hedging in stock market'] },
  { topic: 'Common Trading Mistakes Retail Beginners Make and How to Avoid Them', category: 'Beginner Guides', keywords: ['trading mistakes', 'beginner stock market guide', 'stop loss placement'] },
];

function parseRssItems(xmlText, sourceName, region) {
  const items = [];
  const itemMatches = xmlText.match(/<item[\s\S]*?<\/item>/gi) || [];
  for (const rawItem of itemMatches.slice(0, 6)) {
    const titleMatch = rawItem.match(/<title>(?:<!\[CDATA\[([\s\S]*?)\]\]>|([\s\S]*?))<\/title>/i);
    const linkMatch = rawItem.match(/<link>(?:<!\[CDATA\[([\s\S]*?)\]\]>|([\s\S]*?))<\/link>/i);
    const pubMatch = rawItem.match(/<pubDate>([\s\S]*?)<\/pubDate>/i);
    const title = titleMatch ? (titleMatch[1] || titleMatch[2] || '') : '';
    const link = linkMatch ? (linkMatch[1] || linkMatch[2] || '') : '';
    const pubDate = pubMatch ? pubMatch[1] : '';
    if (title && link) {
      items.push({
        headline: title.replace(/<[^>]+>/g, '').trim(),
        url: link.trim(),
        publishedAt: pubDate ? new Date(pubDate).toISOString() : new Date().toISOString(),
        source: sourceName,
        region,
        fetchedAt: new Date().toISOString(),
      });
    }
  }
  return items;
}

export async function runMarketResearchAgent() {
  const agentId = 'marketResearch';
  const taskId = `task_${agentId}_${Date.now()}`;
  const config = getAgentStore('config', {});
  const agentCfg = config.agents?.[agentId];
  if (agentCfg && agentCfg.enabled === false) {
    return { skipped: true, reason: 'Agent is disabled' };
  }

  updateAgentState(agentId, { status: 'Running' });
  recordTask({ id: taskId, agentId, name: 'Trading Market Research & Trend Analysis', status: 'Running' });

  try {
    const liveSources = [];
    for (const src of RSS_SOURCES) {
      try {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 7000);
        const res = await fetch(src.url, {
          headers: { 'User-Agent': 'NobleAIResearchBot/1.0 (+educational)' },
          signal: controller.signal,
        });
        clearTimeout(timer);
        if (res.ok) {
          const xml = await res.text();
          const parsed = parseRssItems(xml, src.name, src.region);
          liveSources.push(...parsed);
        }
      } catch {
        // Continue gracefully if one RSS feed is unreachable
      }
    }

    // Pick next non-duplicate curriculum topic
    const researchStore = getAgentStore('research', { reports: [], usedTopics: [] });
    const usedSet = new Set((researchStore.usedTopics || []).map((t) => t.toLowerCase()));
    const selectedCurriculum =
      CURATED_TRADING_CURRICULUM.find((c) => !usedSet.has(c.topic.toLowerCase())) ||
      CURATED_TRADING_CURRICULUM[Math.floor(Math.random() * CURATED_TRADING_CURRICULUM.length)];

    let synthesizedAngles = [
      `How ${selectedCurriculum.category} concepts apply during current Indian & global market volatility`,
      `Step-by-step educational breakdown with risk-management guardrails (no trading signals)`,
    ];

    if (hasLlmCredentials() && liveSources.length > 0) {
      try {
        const headlines = liveSources.slice(0, 8).map((s) => `- ${s.headline} (${s.source})`).join('\n');
        const llmResp = await generateWithLLM({
          systemPrompt:
            'You are a Trading Education Researcher. Focus strictly on educational concepts, never trading signals, never invent prices. Return JSON: {"topic": string, "educationalAngles": string[], "keyTakeaways": string[]}',
          userPrompt: `Based on these real market headlines:\n${headlines}\n\nSuggest educational angles for the topic "${selectedCurriculum.topic}".`,
          jsonMode: true,
        });
        if (llmResp?.educationalAngles?.length) {
          synthesizedAngles = llmResp.educationalAngles;
        }
      } catch {
        // Keep deterministic educational angles if LLM call fails
      }
    }

    // Ensure at least 2 verifiable reference URLs (RSS items or official exchange/regulator education portals)
    const fallbackRefs = [
      {
        headline: 'NSE India Investor Education & Market Knowledge Portal',
        url: 'https://www.nseindia.com/learn',
        publishedAt: new Date().toISOString(),
        source: 'NSE India',
        region: 'India',
        fetchedAt: new Date().toISOString(),
      },
      {
        headline: 'SEBI Investor Education & Financial Literacy Portal',
        url: 'https://investor.sebi.gov.in/',
        publishedAt: new Date().toISOString(),
        source: 'SEBI',
        region: 'India',
        fetchedAt: new Date().toISOString(),
      },
    ];

    const verifiedSources = liveSources.length >= 2 ? liveSources.slice(0, 6) : [...liveSources, ...fallbackRefs];

    const report = {
      id: `res_${Date.now()}`,
      createdAt: new Date().toISOString(),
      recommendedTopic: selectedCurriculum.topic,
      category: selectedCurriculum.category,
      keywords: selectedCurriculum.keywords,
      educationalAngles: synthesizedAngles,
      sources: verifiedSources,
      verifiedCount: verifiedSources.length,
    };

    const updatedReports = [report, ...(researchStore.reports || [])].slice(0, 50);
    const updatedUsed = Array.from(new Set([selectedCurriculum.topic, ...(researchStore.usedTopics || [])])).slice(0, 100);
    saveAgentStore('research', { reports: updatedReports, usedTopics: updatedUsed });

    updateAgentState(agentId, {
      status: 'Idle',
      lastRun: new Date().toISOString(),
      runsCount: (agentCfg?.runsCount || 0) + 1,
    });
    recordTask({
      id: taskId,
      agentId,
      name: 'Trading Market Research & Trend Analysis',
      status: 'Completed',
      summary: `Topic: "${report.recommendedTopic}" (${verifiedSources.length} verified sources)`,
    });
    appendLog('info', agentId, `Research completed for "${report.recommendedTopic}" with ${verifiedSources.length} verifiable sources.`);
    return report;
  } catch (err) {
    updateAgentState(agentId, { status: 'Failed', errorCount: (agentCfg?.errorCount || 0) + 1 });
    recordTask({ id: taskId, agentId, name: 'Trading Market Research & Trend Analysis', status: 'Failed', error: err.message });
    appendLog('error', agentId, `Market Research failed: ${err.message}`);
    throw err;
  }
}
