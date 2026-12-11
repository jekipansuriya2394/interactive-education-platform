import React, { useState, useRef, useEffect } from 'react';
import {
  FiCpu, FiSend, FiX, FiCheck, FiPlay, FiRefreshCw,
  FiMessageSquare, FiZap, FiArrowRight
} from 'react-icons/fi';
import { apiPost, getAuthToken, isTokenExpired } from '../services/apiClient';
import { adminData } from '../utils/adminData';

const GH_AGENTS_RAW = 'https://raw.githubusercontent.com/jekipansuriya2394/interactive-education-platform/main/content/agents';
const GH_BLOGS_RAW = 'https://raw.githubusercontent.com/jekipansuriya2394/interactive-education-platform/main/content/blogPosts.json';

const QUICK_PROMPTS = [
  { label: '📊 Site Status', text: 'Show live site & agents status' },
  { label: '🚀 Write New Blog', text: 'Write and publish a new educational blog' },
  { label: '✅ Pending Approvals', text: 'Show pending blog approvals' },
  { label: '🩺 Health Check', text: 'Run website health check' },
  { label: '⚡ Auto-Publish Status', text: 'Check auto-publish setting' },
];

const HISTORY_KEY = 'noble_copilot_history_v1';
const WELCOME_MSG = {
  id: 'welcome',
  role: 'assistant',
  text: 'Hi! I am your **Noble AI Operations Manager**. I remember your preferences across sessions and can execute tasks directly:\n• **"Publish this GUJCET 2026 preparation guide"** — I research, write, verify & publish it\n• **"Remember: always include Gujarat board weightage in Std 10-12 blogs"**\n• **"Show site status"**, **"Show pending approvals"**, **"Run health check"**\n\nWhat would you like me to handle?',
  actions: [],
};

export default function AdminCopilot({ onNavigate, onCreateBlogDraft, showToast, onRequireReauth }) {
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [memoryCount, setMemoryCount] = useState(0);
  const [messages, setMessages] = useState(() => {
    try {
      const saved = localStorage.getItem(HISTORY_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch { /* ignore */ }
    return [WELCOME_MSG];
  });

  const scrollRef = useRef(null);
  const pollTimerRef = useRef(null);
  const isLocal = typeof window !== 'undefined' && (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1');

  useEffect(() => {
    try {
      localStorage.setItem(HISTORY_KEY, JSON.stringify(messages.slice(-30)));
    } catch { /* ignore */ }
  }, [messages]);

  useEffect(() => {
    return () => {
      if (pollTimerRef.current) clearInterval(pollTimerRef.current);
    };
  }, []);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, open]);

  const addMessage = (role, text, extra = {}) => {
    setMessages((prev) => [
      ...prev,
      { id: `${Date.now()}_${Math.random().toString(36).slice(2, 6)}`, role, text, ...extra },
    ]);
  };

  const fetchLiveState = async () => {
    if (isLocal) {
      const res = await fetch('/api/agents/state', { cache: 'no-store' });
      if (res.ok) {
        const d = await res.json();
        if (d?.memory?.learnedRules) setMemoryCount(d.memory.learnedRules.length);
        return d;
      }
    }
    const [config, approvals, health, analytics, errorLogs, blogPosts, memory] = await Promise.all([
      fetch(`${GH_AGENTS_RAW}/config.json?t=${Date.now()}`, { cache: 'no-store' }).then((r) => (r.ok ? r.json() : null)).catch(() => null),
      fetch(`${GH_AGENTS_RAW}/approvals.json?t=${Date.now()}`, { cache: 'no-store' }).then((r) => (r.ok ? r.json() : [])).catch(() => []),
      fetch(`${GH_AGENTS_RAW}/health.json?t=${Date.now()}`, { cache: 'no-store' }).then((r) => (r.ok ? r.json() : null)).catch(() => null),
      fetch(`${GH_AGENTS_RAW}/analytics.json?t=${Date.now()}`, { cache: 'no-store' }).then((r) => (r.ok ? r.json() : null)).catch(() => null),
      fetch(`${GH_AGENTS_RAW}/errorLogs.json?t=${Date.now()}`, { cache: 'no-store' }).then((r) => (r.ok ? r.json() : [])).catch(() => []),
      fetch(`${GH_BLOGS_RAW}?t=${Date.now()}`, { cache: 'no-store' }).then((r) => (r.ok ? r.json() : [])).catch(() => []),
      fetch(`${GH_AGENTS_RAW}/memory.json?t=${Date.now()}`, { cache: 'no-store' }).then((r) => (r.ok ? r.json() : null)).catch(() => null),
    ]);
    if (memory?.learnedRules) setMemoryCount(memory.learnedRules.length);
    return { config, approvals, health, analytics, errorLogs, blogPosts, memory };
  };

  const saveMemoryRule = async (rule) => {
    const clean = (rule || '').trim();
    if (!clean) return;
    if (!ensureOnlineAuth()) return;
    if (isLocal) {
      const res = await fetch('/api/agents/memory', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ rule: clean }),
      });
      const d = await res.json();
      if (d?.memory?.learnedRules) setMemoryCount(d.memory.learnedRules.length);
    } else {
      const mem = await fetch(`${GH_AGENTS_RAW}/memory.json?t=${Date.now()}`, { cache: 'no-store' })
        .then((r) => (r.ok ? r.json() : { brandVoice: '', learnedRules: [], rejectedPatterns: [], recentDecisions: [] }))
        .catch(() => ({ brandVoice: '', learnedRules: [], rejectedPatterns: [], recentDecisions: [] }));
      const existing = Array.isArray(mem.learnedRules) ? mem.learnedRules : [];
      if (!existing.some((r) => r.toLowerCase() === clean.toLowerCase())) {
        mem.learnedRules = [clean, ...existing].slice(0, 40);
      }
      mem.updatedAt = new Date().toISOString();
      await apiPost('/api/git/batch-commit', {
        files: [{ path: 'content/agents/memory.json', content: JSON.stringify(mem, null, 2) }],
        commitMessage: `chore(ai-agents): remember rule via AI Copilot`,
      });
      setMemoryCount(mem.learnedRules.length);
    }
    addMessage('assistant', `🧠 Saved to permanent Agent Memory: **"${clean}"**\nAll 9 agents will follow this rule from now on.`);
    if (showToast) showToast('Saved rule to permanent Agent Memory');
  };

  const ensureOnlineAuth = () => {
    if (!isLocal && (!getAuthToken() || isTokenExpired())) {
      addMessage(
        'assistant',
        '⚠️ Your **Cloud Session Token** is missing or expired. Click **Activate Cloud Session** below to log in once, then I can execute online tasks for you.',
        { requireAuth: true }
      );
      return false;
    }
    return true;
  };

  const extractPublishTopic = (text) => {
    const cleaned = text.trim();
    const patterns = [
      /^(?:write\s+and\s+publish|research\s+and\s+publish|generate\s+and\s+publish)\s+(?:a\s+)?(?:new\s+)?(?:blog|article|post)?\s*(?:about|on|for|topic)?\s*[:\-]?\s*(.+)$/i,
      /^publish\s+(?:this\s+)?(?:topic|blog|article|post)?\s*(?:about|on|for)?\s*[:\-]?\s*(.+)$/i,
    ];
    for (const re of patterns) {
      const m = cleaned.match(re);
      if (m && m[1]) {
        const candidate = m[1].replace(/\b(topic|blog|article|post)\b$/i, '').trim();
        if (candidate && !/^(pending|all|a\s+new\s+educational|new\s+educational)$/i.test(candidate)) {
          return candidate;
        }
      }
    }
    return null;
  };

  const executePublishTopic = async (topic, customPrompt = null) => {
    if (!ensureOnlineAuth()) return;
    if (isLocal) {
      addMessage('assistant', `🤖 Running 8-step AI pipeline (Research → SEO → Writer → Media → Supervisor QC → Publish) for **"${topic}"**...`);
      const res = await fetch('/api/agents/run', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mode: 'content_production', topic, customPrompt, forcePublish: true }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) throw new Error(data.error || 'Topic pipeline failed');
      const stateRes = await fetch('/api/agents/state', { cache: 'no-store' });
      if (stateRes.ok) {
        const fresh = await stateRes.json();
        if (Array.isArray(fresh?.blogPosts)) adminData.setData('blogPosts', fresh.blogPosts);
      }
      const pubTitle = data?.out?.result?.publishRes?.article?.title || topic;
      addMessage('assistant', `✅ Verified (Supervisor QC) & Published **"${pubTitle}"** to **/blog** and **Blog Posts**!`);
      if (showToast) showToast(`Published "${pubTitle}" to /blog!`);
      return;
    }

    const startedAtMs = Date.now();
    await apiPost('/api/git/batch-commit', {
      files: [
        {
          path: 'content/agents/trigger.json',
          content: JSON.stringify(
            {
              mode: 'content_production',
              topic,
              ...(customPrompt ? { customPrompt: customPrompt.slice(0, 6000) } : {}),
              forcePublish: true,
              requestedAt: new Date(startedAtMs).toISOString(),
            },
            null,
            2
          ),
        },
      ],
      commitMessage: `chore(ai-agents): copilot publish topic "${topic}"`,
    });

    addMessage(
      'assistant',
      `🚀 Agents started researching, writing, verifying (Supervisor QC), and publishing **"${topic}"**!\nI am monitoring progress automatically and will notify you right here once it is live on **/blog** (usually 1–3 minutes).`
    );
    if (showToast) showToast(`Agents started publishing "${topic}"`);

    if (pollTimerRef.current) clearInterval(pollTimerRef.current);
    let attempts = 0;
    pollTimerRef.current = setInterval(async () => {
      attempts++;
      if (attempts > 45) {
        clearInterval(pollTimerRef.current);
        pollTimerRef.current = null;
        addMessage('assistant', `⏱️ Still processing **"${topic}"** in GitHub Actions — check **AI Agents → Activity & Errors** or **Blog Posts** shortly.`);
        return;
      }
      try {
        const posts = await fetch(`${GH_BLOGS_RAW}?t=${Date.now()}`, { cache: 'no-store' }).then((r) => (r.ok ? r.json() : []));
        if (Array.isArray(posts)) {
          const match = posts.find((p) => {
            const pubTime = new Date(p.publishedAt || p.updatedAt || 0).getTime();
            return pubTime >= startedAtMs - 10000;
          });
          if (match) {
            clearInterval(pollTimerRef.current);
            pollTimerRef.current = null;
            adminData.setData('blogPosts', posts);
            addMessage('assistant', `✅ Verified (Supervisor QC) & Published **"${match.title}"**! Now live on **/blog** and in **Admin → Blog Posts**.`);
            if (showToast) showToast(`Live on /blog: ${match.title}`);
          }
        }
      } catch { /* retry next tick */ }
    }, 20000);
  };

  const executeWorkflowOrAgent = async ({ mode = null, agentId = null, label }) => {
    if (!ensureOnlineAuth()) return;
    if (isLocal) {
      const res = await fetch('/api/agents/run', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(agentId ? { agentId } : { mode }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) throw new Error(data.error || 'Execution failed');
      addMessage('assistant', `✅ Completed **${label}** locally!`);
      if (showToast) showToast(`Copilot completed: ${label}`);
    } else {
      await apiPost('/api/git/batch-commit', {
        files: [
          {
            path: 'content/agents/trigger.json',
            content: JSON.stringify(
              { mode: mode || 'content_production', agentId: agentId || null, requestedAt: new Date().toISOString() },
              null,
              2
            ),
          },
        ],
        commitMessage: `chore(ai-agents): copilot triggered ${agentId || mode || 'content_production'}`,
      });
      addMessage('assistant', `🚀 Triggered **${label}** in 24/7 Cloud (GitHub Actions)! Results will appear in ~30–60 seconds.`);
      if (showToast) showToast(`Copilot triggered ${label} online`);
    }
  };

  const executeApproval = async (approvalId, action) => {
    if (!ensureOnlineAuth()) return;
    setBusy(true);
    try {
      if (isLocal) {
        const res = await fetch('/api/agents/approval', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ approvalId, action }),
        });
        const data = await res.json();
        if (!res.ok || !data.success) throw new Error(data.error || 'Action failed');
        const stateRes = await fetch('/api/agents/state', { cache: 'no-store' });
        if (stateRes.ok) {
          const fresh = await stateRes.json();
          if (Array.isArray(fresh?.blogPosts)) adminData.setData('blogPosts', fresh.blogPosts);
        }
      } else {
        const [freshApprovals, freshPosts] = await Promise.all([
          fetch(`${GH_AGENTS_RAW}/approvals.json?t=${Date.now()}`, { cache: 'no-store' }).then((r) => (r.ok ? r.json() : [])).catch(() => []),
          fetch(`${GH_BLOGS_RAW}?t=${Date.now()}`, { cache: 'no-store' }).then((r) => (r.ok ? r.json() : [])).catch(() => []),
        ]);
        const target = (Array.isArray(freshApprovals) ? freshApprovals : []).find((a) => a.id === approvalId);
        if (!target) throw new Error('Approval item not found (already reviewed).');
        const nowIso = new Date().toISOString();
        const updatedApprovals = freshApprovals.map((a) =>
          a.id === approvalId ? { ...a, approvalStatus: action === 'approve' ? 'published' : 'rejected', reviewedAt: nowIso } : a
        );
        const filesToCommit = [{ path: 'content/agents/approvals.json', content: JSON.stringify(updatedApprovals, null, 2) }];
        if (action === 'approve' && target.article) {
          const published = { ...target.article, status: 'published', publishedAt: target.article.publishedAt || nowIso, updatedAt: nowIso };
          const nextPosts = [published, ...(Array.isArray(freshPosts) ? freshPosts : []).filter((p) => p.slug !== published.slug)];
          filesToCommit.push({ path: 'content/blogPosts.json', content: JSON.stringify(nextPosts, null, 2) });
          adminData.setData('blogPosts', nextPosts);
        }
        await apiPost('/api/git/batch-commit', {
          files: filesToCommit,
          commitMessage: action === 'approve' ? `chore(ai-agents): copilot approved "${target.article?.title || approvalId}"` : `chore(ai-agents): copilot rejected "${target.article?.title || approvalId}"`,
        });
      }
      addMessage('assistant', action === 'approve' ? '✅ Article approved, moved to **Blog Posts**, and published to `/blog`!' : '🗑️ Draft rejected.');
      if (showToast) showToast(action === 'approve' ? 'Published via AI Copilot!' : 'Draft rejected.');
    } catch (err) {
      addMessage('assistant', `❌ Error: ${err.message}`);
    } finally {
      setBusy(false);
    }
  };

  const executeAutoPublishToggle = async (nextVal) => {
    if (!ensureOnlineAuth()) return;
    if (isLocal) {
      const res = await fetch('/api/agents/config', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ approvalRules: { autoPublish: nextVal } }),
      });
      const data = await res.json();
      if (!data?.ok) throw new Error('Failed updating config');
    } else {
      const cfg = await fetch(`${GH_AGENTS_RAW}/config.json?t=${Date.now()}`, { cache: 'no-store' }).then((r) => (r.ok ? r.json() : null)).catch(() => null);
      if (!cfg) throw new Error('Could not load config.json');
      const nextCfg = { ...cfg, approvalRules: { ...(cfg.approvalRules || {}), autoPublish: nextVal } };
      await apiPost('/api/git/batch-commit', {
        files: [{ path: 'content/agents/config.json', content: JSON.stringify(nextCfg, null, 2) }],
        commitMessage: `chore(ai-agents): copilot set autoPublish=${nextVal}`,
      });
    }
    addMessage('assistant', `✅ **Auto-Publish** is now **${nextVal ? 'ON (Automatic)' : 'OFF (Manual Approval Required)'}**.`);
    if (showToast) showToast(`Auto-Publish ${nextVal ? 'ON' : 'OFF'}`);
  };

  const handleCommand = async (rawText) => {
    const text = (rawText || input).trim();
    if (!text || busy) return;
    setInput('');
    addMessage('user', text);
    setBusy(true);

    const q = text.toLowerCase();
    try {
      // 0. Explicit "remember ..." rule
      const rememberMatch = text.match(/^remember(?:\s+that|\s*:)?\s+(.+)/i);
      if (rememberMatch && rememberMatch[1]) {
        await saveMemoryRule(rememberMatch[1]);
        return;
      }

      // 0b. Try Gemini LLM-powered Copilot reasoning first (local or Worker)
      try {
        const live = await fetchLiveState();
        const contextPayload = {
          publishedBlogsCount: Array.isArray(live?.blogPosts) ? live.blogPosts.length : 0,
          recentBlogs: (live?.blogPosts || []).slice(0, 5).map((p) => p.title),
          pendingApprovals: (live?.approvals || []).filter((a) => a.approvalStatus === 'pending').map((a) => ({ id: a.id, title: a.article?.title })),
          autoPublish: Boolean(live?.config?.approvalRules?.autoPublish),
          uptimePct: live?.health?.latest?.uptimePct ?? null,
          avgLatencyMs: live?.health?.latest?.avgLatencyMs ?? null,
          errorLogsCount: Array.isArray(live?.errorLogs) ? live.errorLogs.length : 0,
          learnedRules: live?.memory?.learnedRules || [],
        };
        const llmRes = isLocal
          ? await fetch('/api/copilot/chat', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ message: text, history: messages.slice(-8), context: contextPayload }),
            }).then((r) => r.json())
          : getAuthToken() && !isTokenExpired()
            ? await apiPost('/api/copilot/chat', { message: text, history: messages.slice(-8), context: contextPayload })
            : { fallback: true };

        if (llmRes?.ok && (llmRes.reply || (llmRes.actions && llmRes.actions.length > 0))) {
          if (llmRes.reply) addMessage('assistant', llmRes.reply);
          for (const act of llmRes.actions || []) {
            if (act.type === 'publish_topic' && act.topic) await executePublishTopic(act.topic, act.customPrompt || (text.length > 180 ? text : null));
            else if (act.type === 'run_agent') await executeWorkflowOrAgent({ agentId: act.agentId || null, mode: act.mode || 'content_production', label: act.label || act.agentId || act.mode });
            else if (act.type === 'show_pending') {
              const pend = (live?.approvals || []).filter((a) => a.approvalStatus === 'pending');
              addMessage('assistant', pend.length ? `📋 Found **${pend.length}** pending draft(s):` : '✅ **0** pending drafts.', pend.length ? { pendingItems: pend } : {});
            } else if (act.type === 'approve_latest') {
              const pend = (live?.approvals || []).filter((a) => a.approvalStatus === 'pending');
              if (pend.length) await executeApproval(pend[0].id, 'approve');
            } else if (act.type === 'toggle_auto_publish') await executeAutoPublishToggle(Boolean(act.enabled));
            else if (act.type === 'navigate' && onNavigate && act.section) onNavigate(act.section);
            else if (act.type === 'create_draft' && onCreateBlogDraft && act.topic) onCreateBlogDraft(act.topic);
            else if (act.type === 'remember_rule' && act.rule) await saveMemoryRule(act.rule);
            else if (act.type === 'site_status') {
              addMessage('assistant', `📊 **Live Summary:** ${contextPayload.publishedBlogsCount} published blogs · ${contextPayload.pendingApprovals.length} pending · Auto-Publish: ${contextPayload.autoPublish ? 'ON' : 'OFF'} · Uptime: ${contextPayload.uptimePct ?? '—'}% · Errors: ${contextPayload.errorLogsCount}`);
            }
          }
          return;
        }
      } catch { /* fall through to deterministic engine */ }

      // 1. Navigation commands
      const navMap = [
        { keys: ['open blog', 'go to blog', 'blog posts', 'manage blog'], section: 'blog', label: 'Blog Posts' },
        { keys: ['open agent', 'go to agent', 'ai agents'], section: 'aiAgents', label: 'AI Agents (24/7)' },
        { keys: ['open course', 'courses'], section: 'courses', label: 'Courses' },
        { keys: ['open result', 'results'], section: 'results', label: 'Student Results' },
        { keys: ['open inquir', 'leads'], section: 'inquiries', label: 'Inquiries' },
        { keys: ['open seo'], section: 'seo', label: 'SEO Config' },
        { keys: ['open setting'], section: 'settings', label: 'Settings' },
        { keys: ['open dashboard', 'go home'], section: 'dashboard', label: 'Dashboard' },
      ];
      for (const nav of navMap) {
        if (nav.keys.some((k) => q.includes(k)) && !q.includes('write') && !q.includes('create')) {
          if (onNavigate) onNavigate(nav.section);
          addMessage('assistant', `📂 Switched to **${nav.label}**.`);
          return;
        }
      }

      // 2. Create custom blog draft in editor
      const createMatch = text.match(/(?:create|make|start)\s+(?:a\s+)?(?:new\s+)?(?:blog|article|post)\s+(?:about|on)\s+(.+)/i);
      if (createMatch && createMatch[1] && onCreateBlogDraft) {
        const topic = createMatch[1].trim();
        onCreateBlogDraft(topic);
        addMessage('assistant', `✍️ Created a new blog draft titled **"${topic}"** and opened the Next-Gen Visual Editor for you!`);
        return;
      }

      // 3. Auto-publish toggles & status
      if (q.includes('auto-publish') || q.includes('auto publish') || q.includes('autopublish')) {
        if (q.includes('on') || q.includes('enable') || q.includes('turn on')) {
          await executeAutoPublishToggle(true);
          return;
        }
        if (q.includes('off') || q.includes('disable') || q.includes('turn off')) {
          await executeAutoPublishToggle(false);
          return;
        }
        const live = await fetchLiveState();
        const isAuto = Boolean(live?.config?.approvalRules?.autoPublish);
        addMessage(
          'assistant',
          `⚙️ **Auto-Publish** is currently **${isAuto ? 'ON' : 'OFF (Approval Required)'}**.`,
          { toggleAutoPublish: !isAuto }
        );
        return;
      }

      // 4. Approve latest pending draft
      if (q.includes('approve latest') || q.includes('approve all') || q.includes('publish pending')) {
        const live = await fetchLiveState();
        const pending = (live?.approvals || []).filter((a) => a.approvalStatus === 'pending');
        if (pending.length === 0) {
          addMessage('assistant', '✅ There are no pending drafts waiting for approval right now.');
        } else {
          await executeApproval(pending[0].id, 'approve');
        }
        return;
      }

      // 4b. Publish a specific custom topic autonomously (Research -> Write -> Media -> QC -> Publish)
      const customTopic = extractPublishTopic(text);
      if (customTopic) {
        await executePublishTopic(customTopic);
        return;
      }

      // 5. Show pending approvals
      if (q.includes('pending') || q.includes('approval')) {
        const live = await fetchLiveState();
        const pending = (live?.approvals || []).filter((a) => a.approvalStatus === 'pending');
        if (pending.length === 0) {
          addMessage('assistant', '✅ All caught up! **0** pending drafts waiting for approval.');
        } else {
          addMessage(
            'assistant',
            `📋 Found **${pending.length}** pending draft(s) waiting for your approval:`,
            { pendingItems: pending }
          );
        }
        return;
      }

      // 6. Run AI Agents / Workflows
      if (q.includes('health') || q.includes('uptime') || q.includes('speed')) {
        await executeWorkflowOrAgent({ agentId: 'websiteManager', mode: 'monitoring_24x7', label: 'Website Health Check' });
        return;
      }
      if (q.includes('research') || q.includes('topic')) {
        await executeWorkflowOrAgent({ agentId: 'marketResearch', mode: 'morning_research', label: 'Education Research Agent' });
        return;
      }
      if (q.includes('seo')) {
        await executeWorkflowOrAgent({ agentId: 'seoGrowth', mode: 'weekly_update', label: 'SEO & Growth Agent' });
        return;
      }
      if (q.includes('analytic') || q.includes('traffic')) {
        await executeWorkflowOrAgent({ agentId: 'websiteAnalytics', mode: 'evening_analytics', label: 'Website Analytics Agent' });
        return;
      }
      if (q.includes('write') || q.includes('pipeline') || q.includes('generate blog') || q.includes('new blog')) {
        await executeWorkflowOrAgent({ mode: 'content_production', label: 'Full Content Pipeline' });
        return;
      }

      // 7. Live Site & Agents Status
      if (q.includes('status') || q.includes('summary') || q.includes('report') || q.includes('how many')) {
        const live = await fetchLiveState();
        const postsCount = Array.isArray(live?.blogPosts) ? live.blogPosts.length : 0;
        const pendingCount = (live?.approvals || []).filter((a) => a.approvalStatus === 'pending').length;
        const uptime = live?.health?.latest?.uptimePct ?? '—';
        const latency = live?.health?.latest?.avgLatencyMs ?? '—';
        const errorsCount = Array.isArray(live?.errorLogs) ? live.errorLogs.length : 0;
        const autoPub = live?.config?.approvalRules?.autoPublish ? 'ON' : 'OFF';
        addMessage(
          'assistant',
          `📊 **Live Website & AI Agents Summary**\n• **Published Blogs:** ${postsCount}\n• **Pending Approvals:** ${pendingCount}\n• **Auto-Publish:** ${autoPub}\n• **Site Uptime:** ${uptime}% (${latency}ms avg)\n• **Error Logs:** ${errorsCount}`
        );
        return;
      }

      // Fallback help
      addMessage(
        'assistant',
        'I can run tasks for you! Try saying:\n• `"Publish this GUJCET 2026 preparation guide"`\n• `"Show site status"`\n• `"Write a new blog"`\n• `"Show pending approvals"`\n• `"Approve latest draft"`\n• `"Turn auto-publish on"` / `"off"`\n• `"Run health check"`\n• `"Open blog posts"`'
      );
    } catch (err) {
      addMessage('assistant', `❌ Failed: ${err.message}`);
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      {/* Floating Copilot Toggle Button */}
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        title="Open AI Admin Assistant"
        style={{
          position: 'fixed',
          bottom: 24,
          right: 24,
          zIndex: 9990,
          display: 'flex',
          alignItems: 'center',
          gap: 8,
          padding: '12px 18px',
          borderRadius: 999,
          border: '1px solid rgba(59,130,246,0.45)',
          background: 'linear-gradient(135deg, #2563EB, #1D4ED8)',
          color: '#FFFFFF',
          fontWeight: 700,
          fontSize: 13.5,
          boxShadow: '0 10px 30px rgba(37, 99, 235, 0.45)',
          cursor: 'pointer',
        }}
      >
        {open ? <FiX size={17} /> : <FiCpu size={17} />}
        <span>{open ? 'Close AI' : 'AI Assistant'}</span>
      </button>

      {/* Slide-Over Chat Drawer */}
      {open && (
        <div
          style={{
            position: 'fixed',
            bottom: 80,
            right: 24,
            width: 'min(410px, calc(100vw - 32px))',
            height: 'min(580px, calc(100vh - 110px))',
            zIndex: 9990,
            display: 'flex',
            flexDirection: 'column',
            borderRadius: 18,
            background: '#0D1117',
            border: '1px solid #30363D',
            boxShadow: '0 24px 64px rgba(0, 0, 0, 0.72)',
            overflow: 'hidden',
          }}
        >
          {/* Header */}
          <div style={{ padding: '14px 16px', background: '#161B22', borderBottom: '1px solid #30363D', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <div style={{ width: 32, height: 32, borderRadius: 10, background: 'rgba(37,99,235,0.2)', border: '1px solid rgba(59,130,246,0.4)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#60A5FA' }}>
                <FiZap size={16} />
              </div>
              <div>
                <div style={{ fontWeight: 700, fontSize: 14, color: '#F0F6FC' }}>Noble AI Operations Manager</div>
                <div style={{ fontSize: 11, color: '#4ADE80' }}>
                  ● Gemini Agentic Copilot {memoryCount > 0 ? `· 🧠 ${memoryCount} Rules` : ''}
                </div>
              </div>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <button
                type="button"
                title="Reset chat history"
                onClick={() => {
                  setMessages([WELCOME_MSG]);
                  try { localStorage.removeItem(HISTORY_KEY); } catch {}
                }}
                style={{ background: 'none', border: '1px solid #30363D', borderRadius: 6, padding: '3px 7px', fontSize: 11, color: '#8B949E', cursor: 'pointer' }}
              >
                Clear
              </button>
              <button type="button" onClick={() => setOpen(false)} style={{ background: 'none', border: 'none', color: '#8B949E', cursor: 'pointer' }}>
                <FiX size={18} />
              </button>
            </div>
          </div>

          {/* Quick Chips */}
          <div style={{ display: 'flex', gap: 6, padding: '8px 12px', overflowX: 'auto', borderBottom: '1px solid #21262D', background: '#11161F', flexShrink: 0 }}>
            {QUICK_PROMPTS.map((qp) => (
              <button
                key={qp.label}
                type="button"
                disabled={busy}
                onClick={() => handleCommand(qp.text)}
                style={{
                  whiteSpace: 'nowrap',
                  fontSize: 11.5,
                  fontWeight: 600,
                  padding: '5px 10px',
                  borderRadius: 99,
                  background: '#161B22',
                  color: '#C9D1D9',
                  border: '1px solid #30363D',
                  cursor: 'pointer',
                }}
              >
                {qp.label}
              </button>
            ))}
          </div>

          {/* Messages */}
          <div ref={scrollRef} style={{ flex: 1, overflowY: 'auto', padding: 14, display: 'flex', flexDirection: 'column', gap: 10 }}>
            {messages.map((m) => (
              <div
                key={m.id}
                style={{
                  alignSelf: m.role === 'user' ? 'flex-end' : 'flex-start',
                  maxWidth: '88%',
                  padding: '10px 13px',
                  borderRadius: 12,
                  fontSize: 13,
                  lineHeight: 1.5,
                  whiteSpace: 'pre-wrap',
                  background: m.role === 'user' ? '#2563EB' : '#161B22',
                  color: m.role === 'user' ? '#FFFFFF' : '#E6EDF3',
                  border: m.role === 'user' ? 'none' : '1px solid #30363D',
                }}
              >
                {m.text.split(/(\*\*[^*]+\*\*)/g).map((part, idx) =>
                  part.startsWith('**') && part.endsWith('**') ? (
                    <strong key={idx}>{part.slice(2, -2)}</strong>
                  ) : (
                    <span key={idx}>{part}</span>
                  )
                )}

                {m.requireAuth && onRequireReauth && (
                  <div style={{ marginTop: 8 }}>
                    <button type="button" className="ap-btn ap-btn-primary ap-btn-sm" onClick={onRequireReauth}>
                      Activate Cloud Session
                    </button>
                  </div>
                )}

                {typeof m.toggleAutoPublish === 'boolean' && (
                  <div style={{ marginTop: 8 }}>
                    <button
                      type="button"
                      className="ap-btn ap-btn-primary ap-btn-sm"
                      disabled={busy}
                      onClick={() => executeAutoPublishToggle(m.toggleAutoPublish)}
                    >
                      Switch Auto-Publish {m.toggleAutoPublish ? 'ON' : 'OFF'}
                    </button>
                  </div>
                )}

                {Array.isArray(m.pendingItems) && m.pendingItems.length > 0 && (
                  <div style={{ marginTop: 8, display: 'flex', flexDirection: 'column', gap: 8 }}>
                    {m.pendingItems.map((item) => (
                      <div key={item.id} style={{ padding: 10, borderRadius: 8, background: '#0D1117', border: '1px solid #30363D' }}>
                        <div style={{ fontWeight: 600, fontSize: 12.5, marginBottom: 6 }}>{item.article?.title}</div>
                        <div style={{ display: 'flex', gap: 6 }}>
                          <button type="button" className="ap-btn ap-btn-primary ap-btn-sm" disabled={busy} onClick={() => executeApproval(item.id, 'approve')}>
                            <FiCheck size={12} /> Approve
                          </button>
                          <button type="button" className="ap-btn ap-btn-danger ap-btn-sm" disabled={busy} onClick={() => executeApproval(item.id, 'reject')}>
                            <FiX size={12} /> Reject
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ))}
            {busy && (
              <div style={{ alignSelf: 'flex-start', padding: '8px 12px', borderRadius: 10, background: '#161B22', border: '1px solid #30363D', fontSize: 12, color: '#8B949E', display: 'flex', alignItems: 'center', gap: 6 }}>
                <FiRefreshCw className="animate-spin" size={12} /> Executing task...
              </div>
            )}
          </div>

          {/* Input */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleCommand();
            }}
            style={{ padding: 10, background: '#161B22', borderTop: '1px solid #30363D', display: 'flex', gap: 8 }}
          >
            <input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask AI to run agents, approve blogs, check status..."
              style={{
                flex: 1,
                background: '#0D1117',
                border: '1px solid #30363D',
                borderRadius: 10,
                padding: '9px 12px',
                color: '#F0F6FC',
                fontSize: 13,
                outline: 'none',
              }}
            />
            <button
              type="submit"
              disabled={busy || !input.trim()}
              style={{
                background: '#2563EB',
                color: '#fff',
                border: 'none',
                borderRadius: 10,
                padding: '0 14px',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <FiSend size={15} />
            </button>
          </form>
        </div>
      )}
    </>
  );
}
