import {
  getAgentStore,
  saveAgentStore,
  appendLog,
  updateAgentState,
  recordTask,
} from '../lib/storage.mjs';
import { generateWithLLM, hasLlmCredentials } from '../lib/llm.mjs';

const EDUCATION_RSS_SOURCES = [
  {
    name: 'Times of India Education',
    region: 'India',
    url: 'https://timesofindia.indiatimes.com/rssfeeds/913168846.cms',
  },
  {
    name: 'Indian Express Education',
    region: 'India',
    url: 'https://indianexpress.com/section/education/feed/',
  },
  {
    name: 'NDTV Education',
    region: 'India',
    url: 'https://feeds.feedburner.com/ndtvnews-education',
  },
];

const OFFICIAL_PORTALS = {
  'School Education (Std 8-12)': [
    { source: 'NCERT Official Portal', headline: 'NCERT Textbooks, Syllabus & Curriculum Updates', url: 'https://ncert.nic.in/' },
    { source: 'CBSE Official Portal', headline: 'CBSE Academic Circulars & Board Exam Updates', url: 'https://www.cbse.gov.in/' },
    { source: 'GSEB Official Portal', headline: 'Gujarat Secondary & Higher Secondary Education Board', url: 'https://www.gseb.org/' },
  ],
  'JEE Main & Advanced': [
    { source: 'NTA JEE Main Portal', headline: 'JEE Main Official Information Bulletins & Notices', url: 'https://jeemain.nta.nic.in/' },
    { source: 'JEE Advanced Portal', headline: 'JEE Advanced Official Eligibility & Exam Portal', url: 'https://jeeadv.ac.in/' },
    { source: 'NTA Official', headline: 'National Testing Agency Public Notices', url: 'https://www.nta.ac.in/' },
  ],
  'NEET UG': [
    { source: 'NTA NEET UG Portal', headline: 'NEET UG Official Notifications & Syllabus', url: 'https://neet.nta.nic.in/' },
    { source: 'NTA Official', headline: 'National Testing Agency Medical Entrance Notices', url: 'https://www.nta.ac.in/' },
  ],
  'GUJCET': [
    { source: 'GUJCET GSEB Portal', headline: 'GUJCET Official Registration & Exam Updates', url: 'https://gujcet.gseb.org/' },
    { source: 'ACPC Gujarat', headline: 'ACPC Degree Engineering & Pharmacy Admissions', url: 'https://acpc.gujarat.gov.in/' },
  ],
  'Diploma & DDCET': [
    { source: 'ACPDC Gujarat', headline: 'ACPDC Gujarat Diploma Admission Notifications', url: 'https://acpdc.gujarat.gov.in/' },
    { source: 'ACPC DDCET Portal', headline: 'DDCET Diploma-to-Degree Entrance & Counselling', url: 'https://acpc.gujarat.gov.in/' },
    { source: 'GTU Official', headline: 'Gujarat Technological University Diploma Circulars', url: 'https://www.gtu.ac.in/' },
  ],
  'Degree Engineering': [
    { source: 'GTU Official Portal', headline: 'GTU Academic Calendar, Syllabus & Exam Circulars', url: 'https://www.gtu.ac.in/' },
    { source: 'ACPC Gujarat', headline: 'Gujarat Degree Engineering Admission & Merit Process', url: 'https://acpc.gujarat.gov.in/' },
  ],
  'Competitive Exams': [
    { source: 'NTA CUET Portal', headline: 'CUET UG & PG Official Entrance Updates', url: 'https://www.nta.ac.in/' },
    { source: 'Ministry of Education', headline: 'Ministry of Education National Exam & Scholarship Notices', url: 'https://www.education.gov.in/' },
  ],
};

const CURATED_ACADEMIC_CURRICULUM = [
  {
    topic: 'GSEB & CBSE Class 10 and 12 Board Exam Preparation Strategy & Subject-Wise Study Plan',
    category: 'School Education (Std 8-12)',
    contentType: 'Exam Preparation Guides',
    examYear: '2026-27',
    keywords: ['gseb board exam preparation', 'cbse class 10 12 study plan', 'ncert study material'],
  },
  {
    topic: 'JEE Main & Advanced Chapter-Wise Weightage, Exam Pattern & Preparation Roadmap',
    category: 'JEE Main & Advanced',
    contentType: 'Exam Preparation Guides',
    examYear: '2026-27',
    keywords: ['jee main chapter weightage', 'jee advanced exam pattern', 'nta jee preparation'],
  },
  {
    topic: 'NEET UG Biology, Physics & Chemistry NCERT-Focused Preparation Guide',
    category: 'NEET UG',
    contentType: 'Study Materials',
    examYear: '2026-27',
    keywords: ['neet ug ncert biology', 'neet physics chemistry strategy', 'nta neet ug guide'],
  },
  {
    topic: 'GUJCET & ACPC Engineering Admission Process: Syllabus, Pattern & Counselling Guide',
    category: 'GUJCET',
    contentType: 'Admission Updates',
    examYear: '2026-27',
    keywords: ['gujcet exam pattern syllabus', 'acpc gujarat counselling', 'gujarat engineering admission'],
  },
  {
    topic: 'DDCET & Gujarat Diploma-to-Degree Engineering Lateral Entry: Syllabus & Preparation Guide',
    category: 'Diploma & DDCET',
    contentType: 'Exam Preparation Guides',
    examYear: '2026-27',
    keywords: ['ddcet syllabus pattern', 'diploma to degree admission gujarat', 'acpdc ddcet guide'],
  },
  {
    topic: 'GTU Degree Engineering Semester Study Guide: Computer, IT, Mechanical & Civil Core Tips',
    category: 'Degree Engineering',
    contentType: 'Engineering Academic Updates',
    examYear: '2026-27',
    keywords: ['gtu degree engineering study guide', 'gtu computer it mechanical civil', 'gtu exam tips'],
  },
  {
    topic: 'CUET UG, BITSAT, VITEEE & IISER Aptitude Test: Complete Guide to Major Indian Entrance Exams',
    category: 'Competitive Exams',
    contentType: 'Educational Explainers',
    examYear: '2026-27',
    keywords: ['cuet ug bitsat viteee guide', 'indian competitive exams after 12th', 'iiser nda entrance'],
  },
  {
    topic: 'NCERT Class 8, 9 & 10 Science and Mathematics Foundation Guide for Board & Olympiad Success',
    category: 'School Education (Std 8-12)',
    contentType: 'Study Materials',
    examYear: '2026-27',
    keywords: ['ncert class 8 9 10 foundation', 'science maths important questions', 'olympiad preparation'],
  },
];

function parseRssItems(xmlText, sourceName, region) {
  const items = [];
  const itemMatches = xmlText.match(/<item[\s\S]*?<\/item>/gi) || [];
  for (const rawItem of itemMatches.slice(0, 6)) {
    const titleMatch = rawItem.match(/<title>(?:<!\[CDATA\[([\s\S]*?)\]\]>|([\s\S]*?))<\/title>/i);
    const linkMatch = rawItem.match(/<link>(?:<!\[CDATA\[([\s\S]*?)\]\]>|([\s\S]*?))<\/link>/i);
    const pubMatch = rawItem.match(/<pubDate>([\s\S]*?)<\/pubDate>/i);
    const title = (titleMatch ? (titleMatch[1] || titleMatch[2] || '') : '').replace(/<[^>]+>/g, '').trim();
    const link = (linkMatch ? (linkMatch[1] || linkMatch[2] || '') : '').trim();
    const pubDate = pubMatch ? pubMatch[1] : '';
    if (title && link) {
      items.push({
        headline: title,
        url: link,
        notificationDate: pubDate ? new Date(pubDate).toISOString().slice(0, 10) : new Date().toISOString().slice(0, 10),
        lastVerifiedAt: new Date().toISOString(),
        source: sourceName,
        region,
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
  recordTask({ id: taskId, agentId, name: 'Education & Exam Notification Research', status: 'Running' });

  try {
    const liveNews = [];
    for (const src of EDUCATION_RSS_SOURCES) {
      try {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 7000);
        const res = await fetch(src.url, {
          headers: { 'User-Agent': 'NobleEducationResearchBot/1.0 (+academic)' },
          signal: controller.signal,
        });
        clearTimeout(timer);
        if (res.ok) {
          const xml = await res.text();
          liveNews.push(...parseRssItems(xml, src.name, src.region));
        }
      } catch {
        // Continue gracefully if one RSS feed is unreachable
      }
    }

    const researchStore = getAgentStore('research', { reports: [], usedTopics: [] });
    const usedSet = new Set((researchStore.usedTopics || []).map((t) => t.toLowerCase()));
    const selectedCurriculum =
      CURATED_ACADEMIC_CURRICULUM.find((c) => !usedSet.has(c.topic.toLowerCase())) ||
      CURATED_ACADEMIC_CURRICULUM[Math.floor(Math.random() * CURATED_ACADEMIC_CURRICULUM.length)];

    const officialSources = (OFFICIAL_PORTALS[selectedCurriculum.category] || OFFICIAL_PORTALS['School Education (Std 8-12)']).map((s) => ({
      ...s,
      notificationDate: new Date().toISOString().slice(0, 10),
      lastVerifiedAt: new Date().toISOString(),
      isOfficial: true,
    }));

    const relevantNews = liveNews
      .filter((n) => !/stock|crypto|forex|share\s+price|nifty|sensex/i.test(n.headline))
      .slice(0, 4);

    let educationalAngles = [
      `Structured syllabus & concept breakdown for ${selectedCurriculum.category} (${selectedCurriculum.examYear})`,
      'Official verification steps, important question areas, and common student mistakes to avoid',
    ];

    if (hasLlmCredentials()) {
      try {
        const headlines = relevantNews.map((s) => `- ${s.headline} (${s.source})`).join('\n');
        const llmResp = await generateWithLLM({
          systemPrompt:
            'You are an Indian Academic & Entrance Exam Education Researcher (Std 8-12, JEE, NEET, GUJCET, Diploma/DDCET, GTU Degree Engineering, CUET). Never invent exam dates, cutoffs, or results. Never mention trading or finance. Return JSON: {"educationalAngles": string[], "focusAreas": string[]}',
          userPrompt: `Topic: "${selectedCurriculum.topic}" (${selectedCurriculum.category}, ${selectedCurriculum.examYear}).\nRecent verified education headlines:\n${headlines || 'None'}\nSuggest 3 practical educational angles for students.`,
          jsonMode: true,
        });
        if (llmResp?.educationalAngles?.length) {
          educationalAngles = llmResp.educationalAngles;
        }
      } catch {
        // Keep deterministic educational angles if LLM call fails
      }
    }

    const verifiedSources = [...officialSources, ...relevantNews];

    const report = {
      id: `res_${Date.now()}`,
      createdAt: new Date().toISOString(),
      lastVerifiedAt: new Date().toISOString(),
      recommendedTopic: selectedCurriculum.topic,
      category: selectedCurriculum.category,
      contentType: selectedCurriculum.contentType,
      examYear: selectedCurriculum.examYear,
      keywords: selectedCurriculum.keywords,
      educationalAngles,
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
      name: 'Education & Exam Notification Research',
      status: 'Completed',
      summary: `Topic: "${report.recommendedTopic}" (${verifiedSources.length} official & news sources)`,
    });
    appendLog('info', agentId, `Education research completed for "${report.recommendedTopic}" (${report.category}).`);
    return report;
  } catch (err) {
    updateAgentState(agentId, { status: 'Failed', errorCount: (agentCfg?.errorCount || 0) + 1 });
    recordTask({ id: taskId, agentId, name: 'Education & Exam Notification Research', status: 'Failed', error: err.message });
    appendLog('error', agentId, `Education Research failed: ${err.message}`);
    throw err;
  }
}
