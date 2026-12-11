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
  {
    topic: 'CBSE & GSEB Class 12 Physics High-Weightage Chapters, Derivations & Numericals Strategy',
    category: 'School Education (Std 8-12)',
    contentType: 'Study Materials',
    examYear: '2026-27',
    keywords: ['class 12 physics derivations', 'gseb physics blueprint', 'cbse class 12 physics'],
  },
  {
    topic: 'Class 11 & 12 Chemistry: Organic Mechanisms, Named Reactions & Inorganic Revision Plan',
    category: 'School Education (Std 8-12)',
    contentType: 'Study Materials',
    examYear: '2026-27',
    keywords: ['class 12 organic chemistry', 'named reactions chemistry', 'ncert chemistry revision'],
  },
  {
    topic: 'GSEB SSC Class 10 Science & Maths Model Paper Practice and Time Management Tips',
    category: 'School Education (Std 8-12)',
    contentType: 'Exam Preparation Guides',
    examYear: '2026-27',
    keywords: ['gseb ssc class 10 maths', 'class 10 science model paper', 'board time management'],
  },
  {
    topic: 'JEE Main Mathematics: Calculus, Coordinate Geometry & Algebra Scoring Strategy',
    category: 'JEE Main & Advanced',
    contentType: 'Study Materials',
    examYear: '2026-27',
    keywords: ['jee main maths calculus', 'coordinate geometry jee', 'jee scoring chapters'],
  },
  {
    topic: 'JEE Main Physics & Chemistry: How to Avoid Negative Marking and Boost Accuracy',
    category: 'JEE Main & Advanced',
    contentType: 'Exam Preparation Guides',
    examYear: '2026-27',
    keywords: ['jee negative marking strategy', 'jee mock test analysis', 'jee accuracy tips'],
  },
  {
    topic: 'NEET UG Biology Line-by-Line NCERT Mastery: Botany & Zoology High-Yield Topics',
    category: 'NEET UG',
    contentType: 'Study Materials',
    examYear: '2026-27',
    keywords: ['neet biology ncert line by line', 'neet botany zoology weightage', 'neet 340+ biology'],
  },
  {
    topic: 'MBBS & BDS Admission Counselling Guide: All India Quota vs Gujarat State Quota Process',
    category: 'NEET UG',
    contentType: 'Admission Updates',
    examYear: '2026-27',
    keywords: ['mbbs counselling gujarat', 'mcc neet counselling', 'medical admission documents'],
  },
  {
    topic: 'GUJCET Physics, Chemistry & Maths/Biology MCQ Speed and Accuracy Blueprint',
    category: 'GUJCET',
    contentType: 'Exam Preparation Guides',
    examYear: '2026-27',
    keywords: ['gujcet mcq practice', 'gujcet board percentage weightage', 'gujcet score booster'],
  },
  {
    topic: 'ACPDC Gujarat Diploma Engineering Admission: Merit List, Choice Filling & College Selection',
    category: 'Diploma & DDCET',
    contentType: 'Admission Updates',
    examYear: '2026-27',
    keywords: ['acpdc diploma admission', 'gujarat polytechnic choice filling', 'diploma merit list'],
  },
  {
    topic: 'GTU Diploma Engineering Semester Exams: Backlogs Prevention, Practicals & Study Notes',
    category: 'Diploma & DDCET',
    contentType: 'Study Materials',
    examYear: '2026-27',
    keywords: ['gtu diploma semester exam', 'gtu practical viva tips', 'diploma engineering study'],
  },
  {
    topic: 'Computer & IT Engineering Career Roadmap: DSA, Web Development, AI/ML & Campus Placements',
    category: 'Degree Engineering',
    contentType: 'Engineering Academic Updates',
    examYear: '2026-27',
    keywords: ['computer engineering roadmap', 'dsa placement preparation', 'gtu computer engineering'],
  },
  {
    topic: 'Mechanical, Civil & Electrical Engineering: Core Subjects, GATE Foundation & PSU Scope',
    category: 'Degree Engineering',
    contentType: 'Engineering Academic Updates',
    examYear: '2026-27',
    keywords: ['mechanical civil electrical scope', 'gate foundation engineering', 'core engineering careers'],
  },
  {
    topic: 'NDA, NTSE & Science Olympiads: Early Competitive Exam Foundation for School Students',
    category: 'Competitive Exams',
    contentType: 'Educational Explainers',
    examYear: '2026-27',
    keywords: ['nda exam preparation after 12th', 'science olympiad foundation', 'competitive exams school'],
  },
];

function tokenizeTopic(str) {
  return new Set(
    (str || '')
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g, ' ')
      .split(/\s+/)
      .filter((w) => w.length > 2 && !['and', 'the', 'for', 'with', 'guide', 'complete', 'preparation', 'exam', 'study', '2026', '2027'].includes(w))
  );
}

function isTopicAlreadyCovered(candidate, existingTitles) {
  const normCandidate = (candidate || '').trim().toLowerCase();
  const candTokens = tokenizeTopic(candidate);
  for (const existing of existingTitles) {
    const normExisting = (existing || '').trim().toLowerCase();
    if (!normExisting) continue;
    if (normExisting === normCandidate) return true;
    const existTokens = tokenizeTopic(existing);
    if (candTokens.size >= 3 && existTokens.size >= 3) {
      let overlap = 0;
      for (const t of candTokens) {
        if (existTokens.has(t)) overlap++;
      }
      const jaccard = overlap / (candTokens.size + existTokens.size - overlap);
      if (jaccard >= 0.55) return true;
    }
  }
  return false;
}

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

function inferAcademicCategory(topic = '') {
  const t = topic.toLowerCase();
  if (/\b(jee|iit|nit)\b/.test(t)) return 'JEE Main & Advanced';
  if (/\b(neet|mbbs|bds|medical)\b/.test(t)) return 'NEET UG';
  if (/\b(gujcet|acpc)\b/.test(t)) return 'GUJCET';
  if (/\b(ddcet|diploma|acpdc|polytechnic)\b/.test(t)) return 'Diploma & DDCET';
  if (/\b(gtu|degree\s+engineering|b\.?e\.?|b\.?tech|computer\s+engineering|mechanical|civil|electrical)\b/.test(t)) return 'Degree Engineering';
  if (/\b(cuet|bitsat|viteee|iiser|nda|olympiad|ntse|competitive)\b/.test(t)) return 'Competitive Exams';
  return 'School Education (Std 8-12)';
}

export async function runMarketResearchAgent(customTopic = null) {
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
    const existingBlogPosts = readJson(path.join(CONTENT_DIR, 'blogPosts.json'), []);
    const existingApprovals = getAgentStore('approvals', []).filter((a) => a.approvalStatus !== 'rejected');
    const existingTitles = Array.from(
      new Set([
        ...(researchStore.usedTopics || []),
        ...(researchStore.reports || []).map((r) => r.recommendedTopic),
        ...existingBlogPosts.map((p) => p.title),
        ...existingApprovals.map((a) => a.article?.title),
      ].filter(Boolean))
    );

    let selectedCurriculum = null;
    if (customTopic && typeof customTopic === 'string' && customTopic.trim()) {
      const cleanTopic = customTopic.trim();
      selectedCurriculum = {
        topic: cleanTopic,
        category: inferAcademicCategory(cleanTopic),
        contentType: 'Exam Preparation Guides',
        examYear: '2026-27',
        keywords: cleanTopic
          .toLowerCase()
          .replace(/[^a-z0-9\s]/g, ' ')
          .split(/\s+/)
          .filter((w) => w.length > 2)
          .slice(0, 5),
      };
    } else {
      selectedCurriculum = CURATED_ACADEMIC_CURRICULUM.find(
        (c) => !isTopicAlreadyCovered(c.topic, existingTitles)
      );
    }

    if (!selectedCurriculum && hasLlmCredentials()) {
      try {
        const recentHeadlines = liveNews.slice(0, 5).map((n) => `- ${n.headline}`).join('\n');
        const llmTopic = await generateWithLLM({
          systemPrompt:
            'You are an Indian Academic Content Strategist. Suggest ONE completely new, unique educational blog topic (Std 8-12, JEE, NEET, GUJCET, Diploma/DDCET, Degree Engineering, or CUET) that does NOT overlap with any existing topics. Return JSON: {"topic": string, "category": "School Education (Std 8-12)"|"JEE Main & Advanced"|"NEET UG"|"GUJCET"|"Diploma & DDCET"|"Degree Engineering"|"Competitive Exams", "contentType": string, "keywords": string[]}',
          userPrompt: `Avoid all of these already covered topics:\n${existingTitles.slice(0, 25).map((t) => `- ${t}`).join('\n')}\nRecent education headlines:\n${recentHeadlines || 'None'}`,
          jsonMode: true,
          temperature: 0.7,
        });
        if (llmTopic?.topic && !isTopicAlreadyCovered(llmTopic.topic, existingTitles)) {
          selectedCurriculum = {
            topic: llmTopic.topic,
            category: llmTopic.category || 'School Education (Std 8-12)',
            contentType: llmTopic.contentType || 'Exam Preparation Guides',
            examYear: '2026-27',
            keywords: Array.isArray(llmTopic.keywords) ? llmTopic.keywords : ['education guide'],
          };
        }
      } catch { /* fallback below */ }
    }

    if (!selectedCurriculum) {
      selectedCurriculum = CURATED_ACADEMIC_CURRICULUM[Math.floor(Math.random() * CURATED_ACADEMIC_CURRICULUM.length)];
    }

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
