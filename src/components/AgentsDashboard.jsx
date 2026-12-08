import React, { useState, useEffect, useCallback } from 'react';
import {
  FiCpu, FiActivity, FiBookOpen, FiImage, FiSearch, FiSend,
  FiBarChart2, FiRefreshCw, FiShield, FiCalendar, FiCheckCircle,
  FiAlertTriangle, FiSettings, FiPlay, FiPower, FiClock,
  FiExternalLink, FiCheck, FiX, FiLayers, FiTerminal
} from 'react-icons/fi';
import { apiPost, getAuthToken, isTokenExpired } from '../services/apiClient';
import { adminData } from '../utils/adminData';

const AGENT_META = [
  { id: 'websiteManager', num: 1, role: '24/7 Uptime, Speed & Technical Health', icon: FiActivity },
  { id: 'marketResearch', num: 2, role: 'Official Exam, Board & University Research', icon: FiSearch },
  { id: 'blogWriter', num: 3, role: 'SEO-Structured Academic & Exam Writer', icon: FiBookOpen },
  { id: 'mediaCreator', num: 4, role: 'Educational Banners & Study Roadmaps', icon: FiImage },
  { id: 'seoGrowth', num: 5, role: 'Exam Keywords, Schema & Cannibalization', icon: FiBarChart2 },
  { id: 'contentPublisher', num: 6, role: 'CMS Publishing & Approval Queue', icon: FiSend },
  { id: 'websiteAnalytics', num: 7, role: 'Traffic, Search Queries & Engagement', icon: FiLayers },
  { id: 'contentUpdater', num: 8, role: 'Syllabus, Exam & Admission Refresh', icon: FiRefreshCw },
  { id: 'supervisor', num: 9, role: 'Chief Operating Coordinator & QC Gate', icon: FiShield },
];

const SUB_VIEWS = [
  { key: 'overview', label: 'Overview' },
  { key: 'agents', label: 'Agents (9)' },
  { key: 'approvals', label: 'Approval Centre' },
  { key: 'research', label: 'Research' },
  { key: 'blogs', label: 'Blog & Calendar' },
  { key: 'media', label: 'Media Library' },
  { key: 'seo', label: 'SEO & Analytics' },
  { key: 'health', label: 'Technical Health' },
  { key: 'scheduler', label: 'Scheduler' },
  { key: 'logs', label: 'Activity & Errors' },
  { key: 'settings', label: 'APIs & Settings' },
];

const GH_RAW_BASE = 'https://raw.githubusercontent.com/jekipansuriya2394/interactive-education-platform/main/content/agents';

export default function AgentsDashboard({ showToast, onRequireReauth }) {
  const [subView, setSubView] = useState('overview');
  const [state, setState] = useState(null);
  const [loading, setLoading] = useState(true);
  const [runningKey, setRunningKey] = useState(null);
  const [previewArticle, setPreviewArticle] = useState(null);

  const isLocal = typeof window !== 'undefined' && (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1');

  const fetchState = useCallback(async () => {
    setLoading(true);
    try {
      if (isLocal) {
        const res = await fetch('/api/agents/state');
        if (res.ok) {
          const data = await res.json();
          setState(data);
          setLoading(false);
          return;
        }
      }
      // Production fallback: read live committed agent JSONs and blogPosts from GitHub main
      const keys = ['config', 'tasks', 'research', 'approvals', 'seo', 'analytics', 'health', 'calendar', 'media', 'activityLogs', 'errorLogs'];
      const results = await Promise.all([
        ...keys.map((k) =>
          fetch(`${GH_RAW_BASE}/${k}.json?t=${Date.now()}`, { cache: 'no-store' })
            .then((r) => (r.ok ? r.json() : null))
            .catch(() => null)
        ),
        fetch(`https://raw.githubusercontent.com/jekipansuriya2394/interactive-education-platform/main/content/blogPosts.json?t=${Date.now()}`, { cache: 'no-store' })
          .then((r) => (r.ok ? r.json() : null))
          .catch(() => null),
      ]);
      const [config, tasks, research, approvals, seo, analytics, health, calendar, media, activityLogs, errorLogs, blogPosts] = results;
      setState({
        config: config || { agents: {}, approvalRules: {}, schedules: {}, niche: {} },
        tasks: tasks || [],
        research: research || { reports: [], usedTopics: [] },
        approvals: approvals || [],
        seo: seo || { audits: [], keywordsTracked: [] },
        analytics: analytics || { latest: null, history: [] },
        health: health || { latest: null, history: [] },
        calendar: calendar || [],
        media: media || [],
        activityLogs: activityLogs || [],
        errorLogs: errorLogs || [],
        blogPosts: Array.isArray(blogPosts) ? blogPosts : [],
        integrations: {
          githubActions24x7: true,
          geminiConfigured: true,
          ga4Configured: (analytics?.latest?.integrations?.googleAnalytics4 || '').toLowerCase().includes('connected'),
          gscConfigured: (analytics?.latest?.integrations?.googleSearchConsole || '').toLowerCase().includes('connected'),
        },
      });
    } catch (err) {
      if (showToast) showToast(`Failed loading agent state: ${err.message}`, 'error');
    } finally {
      setLoading(false);
    }
  }, [isLocal, showToast]);

  useEffect(() => {
    fetchState();
  }, [fetchState]);

  const runAgentOrPipeline = async ({ agentId = null, mode = null, label = '' }) => {
    if (!isLocal && (!getAuthToken() || isTokenExpired())) {
      if (showToast) showToast('Cloud session expired — click "Activate Cloud Session" at the top to log in once.', 'error');
      return;
    }
    const key = agentId || mode;
    setRunningKey(key);
    try {
      if (isLocal) {
        const res = await fetch('/api/agents/run', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(agentId ? { agentId } : { mode }),
        });
        const data = await res.json();
        if (!res.ok || !data.ok) throw new Error(data.error || 'Execution failed');
        if (showToast) showToast(`Completed: ${label || key}`);
        await fetchState();
      } else {
        await apiPost('/api/git/batch-commit', {
          files: [
            {
              path: 'content/agents/trigger.json',
              content: JSON.stringify(
                {
                  mode: mode || 'content_production',
                  agentId: agentId || null,
                  requestedAt: new Date().toISOString(),
                },
                null,
                2
              ),
            },
          ],
          commitMessage: `chore(ai-agents): trigger ${agentId || mode || 'content_production'} online`,
        });
        if (showToast) showToast(`Triggered ${label || agentId || mode || 'content_production'} in 24/7 Cloud! Refresh in ~30-60s for results.`);
      }
    } catch (err) {
      if (showToast) showToast(`Error: ${err.message}`, 'error');
    } finally {
      setRunningKey(null);
    }
  };

  const toggleAgent = async (agentId, nextEnabled) => {
    if (!isLocal && (!getAuthToken() || isTokenExpired())) {
      if (showToast) showToast('Cloud session expired — click "Activate Cloud Session" at the top to log in once.', 'error');
      return;
    }
    try {
      if (isLocal) {
        const res = await fetch('/api/agents/config', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ agentToggle: { agentId, enabled: nextEnabled } }),
        });
        const data = await res.json();
        if (data?.ok) {
          setState((prev) => ({ ...prev, config: data.config }));
          if (showToast) showToast(`${agentId} ${nextEnabled ? 'enabled' : 'disabled'}`);
        }
      } else {
        const freshCfg = await fetch(`${GH_RAW_BASE}/config.json?t=${Date.now()}`, { cache: 'no-store' })
          .then((r) => (r.ok ? r.json() : state?.config))
          .catch(() => state?.config);
        const baseCfg = freshCfg || state?.config || { agents: {}, approvalRules: {} };
        const nextCfg = {
          ...baseCfg,
          agents: {
            ...(baseCfg.agents || {}),
            [agentId]: {
              ...(baseCfg.agents?.[agentId] || {}),
              enabled: Boolean(nextEnabled),
            },
          },
        };
        await apiPost('/api/git/batch-commit', {
          files: [{ path: 'content/agents/config.json', content: JSON.stringify(nextCfg, null, 2) }],
          commitMessage: `chore(ai-agents): ${nextEnabled ? 'enable' : 'disable'} ${agentId} via Admin Panel`,
        });
        setState((prev) => ({ ...prev, config: nextCfg }));
        if (showToast) showToast(`${agentId} ${nextEnabled ? 'enabled' : 'disabled'} online`);
      }
    } catch (err) {
      if (showToast) showToast(err.message, 'error');
    }
  };

  const updateApprovalRule = async (patch) => {
    if (!isLocal && (!getAuthToken() || isTokenExpired())) {
      if (showToast) showToast('Cloud session expired — click "Activate Cloud Session" at the top to log in once.', 'error');
      return;
    }
    try {
      if (isLocal) {
        const res = await fetch('/api/agents/config', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ approvalRules: patch }),
        });
        const data = await res.json();
        if (data?.ok) {
          setState((prev) => ({ ...prev, config: data.config }));
          if (showToast) showToast('Updated automation settings');
        }
      } else {
        const freshCfg = await fetch(`${GH_RAW_BASE}/config.json?t=${Date.now()}`, { cache: 'no-store' })
          .then((r) => (r.ok ? r.json() : state?.config))
          .catch(() => state?.config);
        const baseCfg = freshCfg || state?.config || { agents: {}, approvalRules: {} };
        const nextCfg = {
          ...baseCfg,
          approvalRules: { ...(baseCfg.approvalRules || {}), ...patch },
        };
        await apiPost('/api/git/batch-commit', {
          files: [{ path: 'content/agents/config.json', content: JSON.stringify(nextCfg, null, 2) }],
          commitMessage: 'chore(ai-agents): update automation rules via Admin Panel',
        });
        setState((prev) => ({ ...prev, config: nextCfg }));
        if (showToast) showToast('Updated automation settings online');
      }
    } catch (err) {
      if (showToast) showToast(err.message, 'error');
    }
  };

  const handleApproval = async (approvalId, action) => {
    if (!isLocal && (!getAuthToken() || isTokenExpired())) {
      if (showToast) showToast('Cloud session expired — click "Activate Cloud Session" at the top to log in once.', 'error');
      return;
    }
    try {
      if (isLocal) {
        const res = await fetch('/api/agents/approval', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ approvalId, action }),
        });
        const data = await res.json();
        if (!res.ok || !data.success) throw new Error(data.error || 'Action failed');
        if (action === 'approve') {
          try {
            const stateRes = await fetch('/api/agents/state', { cache: 'no-store' });
            const freshState = stateRes.ok ? await stateRes.json() : null;
            const diskPosts = Array.isArray(freshState?.blogPosts) ? freshState.blogPosts : [];
            const existingAdminPosts = adminData.getData('blogPosts') || [];
            const seen = new Set();
            const syncedPosts = [];
            for (const p of [...diskPosts, ...existingAdminPosts]) {
              const key = p?.slug || p?.id || p?.title;
              if (!key || seen.has(key)) continue;
              seen.add(key);
              syncedPosts.push(p);
            }
            adminData.setData('blogPosts', syncedPosts);
            adminData.syncToServer().catch(() => {});
          } catch { /* ignore */ }
        }
        if (showToast) showToast(action === 'approve' ? 'Article approved & published to /blog!' : 'Draft rejected.');
        await fetchState();
      } else {
        const [freshApprovals, freshPosts] = await Promise.all([
          fetch(`${GH_RAW_BASE}/approvals.json?t=${Date.now()}`, { cache: 'no-store' })
            .then((r) => (r.ok ? r.json() : state?.approvals || []))
            .catch(() => state?.approvals || []),
          fetch(`https://raw.githubusercontent.com/jekipansuriya2394/interactive-education-platform/main/content/blogPosts.json?t=${Date.now()}`, { cache: 'no-store' })
            .then((r) => (r.ok ? r.json() : state?.blogPosts || []))
            .catch(() => state?.blogPosts || []),
        ]);
        const approvalsList = Array.isArray(freshApprovals) ? freshApprovals : (state?.approvals || []);
        const target = approvalsList.find((a) => a.id === approvalId);
        if (!target) throw new Error('Approval item not found');

        const nowIso = new Date().toISOString();
        const updatedApprovals = approvalsList.map((a) =>
          a.id === approvalId
            ? { ...a, approvalStatus: action === 'approve' ? 'published' : 'rejected', reviewedAt: nowIso }
            : a
        );

        const filesToCommit = [
          { path: 'content/agents/approvals.json', content: JSON.stringify(updatedApprovals, null, 2) },
        ];
        let nextPosts = Array.isArray(freshPosts) ? freshPosts : [];

        if (action === 'approve' && target.article) {
          const published = {
            ...target.article,
            status: 'published',
            publishedAt: target.article.publishedAt || nowIso,
            updatedAt: nowIso,
          };
          nextPosts = [published, ...nextPosts.filter((p) => p.slug !== published.slug)];
          filesToCommit.push({
            path: 'content/blogPosts.json',
            content: JSON.stringify(nextPosts, null, 2),
          });
          try {
            const existingAdminPosts = adminData.getData('blogPosts') || [];
            const syncedPosts = [published, ...existingAdminPosts.filter((p) => p.slug !== published.slug && p.id !== published.id)];
            adminData.setData('blogPosts', syncedPosts);
            adminData.syncToServer().catch(() => {});
          } catch { /* ignore */ }
        }

        await apiPost('/api/git/batch-commit', {
          files: filesToCommit,
          commitMessage: action === 'approve'
            ? `chore(ai-agents): approve & publish "${target.article?.title || approvalId}"`
            : `chore(ai-agents): reject draft "${target.article?.title || approvalId}"`,
        });

        setState((prev) => ({
          ...prev,
          approvals: updatedApprovals,
          blogPosts: nextPosts,
        }));
        if (showToast) showToast(action === 'approve' ? 'Article approved & published to /blog! Site will rebuild in ~1 min.' : 'Draft rejected.');
      }
    } catch (err) {
      if (showToast) showToast(err.message, 'error');
    }
  };

  if (loading && !state) {
    return (
      <div className="ap-card" style={{ textAlign: 'center', padding: 48 }}>
        <FiRefreshCw className="animate-spin" size={24} style={{ margin: '0 auto 12px', color: 'var(--ap-accent)' }} />
        <p style={{ margin: 0, color: 'var(--ap-text-secondary)' }}>Loading 24/7 Autonomous AI Agents System...</p>
      </div>
    );
  }

  const agentsMap = state?.config?.agents || {};
  const pendingApprovals = (state?.approvals || []).filter((a) => a.approvalStatus === 'pending');
  const latestHealth = state?.health?.latest;
  const latestResearch = state?.research?.reports?.[0];
  const latestSeo = state?.seo?.audits?.[0];
  const latestAnalytics = state?.analytics?.latest;

  const needsCloudReauth = !isLocal && (!getAuthToken() || isTokenExpired());

  return (
    <div className="ap-stack-lg">
      {needsCloudReauth && (
        <div style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 12,
          flexWrap: 'wrap',
          padding: '12px 16px',
          borderRadius: 12,
          background: 'rgba(245, 158, 11, 0.12)',
          border: '1px solid rgba(245, 158, 11, 0.4)',
          color: '#FDE68A',
          fontSize: 13,
        }}>
          <span>
            <strong>Cloud Auth Required:</strong> Your online Cloud Token is missing or expired. Re-login once to enable online Approve, Auto-Publish, and Agent triggers.
          </span>
          {onRequireReauth && (
            <button
              type="button"
              className="ap-btn ap-btn-primary ap-btn-sm"
              onClick={onRequireReauth}
            >
              Activate Cloud Session
            </button>
          )}
        </div>
      )}
      {/* Header */}
      <div className="ap-section-head">
        <div>
          <h1 className="ap-section-title">Autonomous AI Website Management (24/7)</h1>
          <p className="ap-section-sub">
            9-Agent Education &amp; Academic Updates Team · Std 8–12, JEE, NEET, GUJCET, Diploma, DDCET &amp; Engineering
          </p>
        </div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <button type="button" className="ap-btn ap-btn-secondary ap-btn-sm" onClick={fetchState}>
            <FiRefreshCw size={13} /> Refresh
          </button>
          <button
            type="button"
            className="ap-btn ap-btn-primary ap-btn-sm"
            disabled={runningKey === 'content_production'}
            onClick={() => runAgentOrPipeline({ mode: 'content_production', label: 'Full Content Pipeline' })}
          >
            <FiPlay size={13} />
            {runningKey === 'content_production' ? 'Running Pipeline...' : 'Run Content Pipeline'}
          </button>
        </div>
      </div>

      {/* Sub-navigation */}
      <div className="ap-subtabs">
        {SUB_VIEWS.map((v) => (
          <button
            key={v.key}
            type="button"
            className={`ap-subtab ${subView === v.key ? 'active' : ''}`}
            onClick={() => setSubView(v.key)}
          >
            <span>{v.label}</span>
            {v.key === 'approvals' && pendingApprovals.length > 0 && (
              <span className="ap-subtab-badge">{pendingApprovals.length}</span>
            )}
          </button>
        ))}
      </div>

      {/* 1. OVERVIEW */}
      {subView === 'overview' && (
        <div className="ap-stack-lg">
          <div className="ap-kpi-grid">
            <button type="button" className="ap-kpi-card" onClick={() => setSubView('agents')}>
              <div className="ap-kpi-top">
                <span className="ap-kpi-label">Active AI Agents</span>
                <span className="ap-kpi-icon"><FiCpu size={16} /></span>
              </div>
              <div className="ap-kpi-val">
                {AGENT_META.filter((m) => agentsMap[m.id]?.enabled !== false).length} / 9
              </div>
              <div className="ap-kpi-hint">24/7 Cloud + Local Orchestration</div>
            </button>

            <button type="button" className="ap-kpi-card" onClick={() => setSubView('approvals')}>
              <div className="ap-kpi-top">
                <span className="ap-kpi-label">Pending Approvals</span>
                <span className="ap-kpi-icon"><FiCheckCircle size={16} /></span>
              </div>
              <div className="ap-kpi-val">{pendingApprovals.length}</div>
              <div className="ap-kpi-hint">{state?.config?.approvalRules?.autoPublish ? 'Auto-Publish ON' : 'Manual Approval ON'}</div>
            </button>

            <button type="button" className="ap-kpi-card" onClick={() => setSubView('health')}>
              <div className="ap-kpi-top">
                <span className="ap-kpi-label">Site Health &amp; Speed</span>
                <span className="ap-kpi-icon"><FiActivity size={16} /></span>
              </div>
              <div className="ap-kpi-val">{latestHealth ? `${latestHealth.uptimePct}%` : '—'}</div>
              <div className="ap-kpi-hint">{latestHealth ? `${latestHealth.avgLatencyMs}ms avg latency` : 'Run Website Manager'}</div>
            </button>

            <button type="button" className="ap-kpi-card" onClick={() => setSubView('research')}>
              <div className="ap-kpi-top">
                <span className="ap-kpi-label">Research Reports</span>
                <span className="ap-kpi-icon"><FiSearch size={16} /></span>
              </div>
              <div className="ap-kpi-val">{state?.research?.reports?.length || 0}</div>
              <div className="ap-kpi-hint">Verifiable RSS &amp; Market Sources</div>
            </button>
          </div>

          {/* Workflow Triggers */}
          <div className="ap-card">
            <h3 className="ap-card-title">Autonomous Workflows (Run Manually or Automated 24/7)</h3>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))', gap: 10 }}>
              {[
                { mode: 'monitoring_24x7', title: '24/7 Health Check', desc: 'Uptime, links, latency & headers' },
                { mode: 'morning_research', title: 'Morning Research', desc: 'Market news + SEO validation' },
                { mode: 'content_production', title: 'Full Content Pipeline', desc: 'Research -> Write -> Media -> QC' },
                { mode: 'evening_analytics', title: 'Evening Analytics', desc: 'Traffic, top blogs & daily health' },
                { mode: 'weekly_update', title: 'Weekly SEO & Refresh', desc: 'Cannibalization & article updates' },
                { mode: 'monthly_growth', title: 'Monthly Growth Report', desc: 'Full SEO & content strategy' },
              ].map((wf) => (
                <button
                  key={wf.mode}
                  type="button"
                  className="ap-quick-btn"
                  style={{ flexDirection: 'column', alignItems: 'flex-start', gap: 4, padding: 14 }}
                  disabled={runningKey === wf.mode}
                  onClick={() => runAgentOrPipeline({ mode: wf.mode, label: wf.title })}
                >
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', width: '100%' }}>
                    <span style={{ fontWeight: 600, color: 'var(--ap-text)' }}>{wf.title}</span>
                    <FiPlay size={13} style={{ color: 'var(--ap-accent)' }} />
                  </div>
                  <span style={{ fontSize: 11.5, color: 'var(--ap-text-muted)' }}>
                    {runningKey === wf.mode ? 'Running...' : wf.desc}
                  </span>
                </button>
              ))}
            </div>
          </div>

          {/* Recent Tasks */}
          <div className="ap-card" style={{ padding: 0, overflow: 'hidden' }}>
            <div style={{ padding: '16px 20px', borderBottom: '1px solid var(--ap-border)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <h3 style={{ margin: 0, fontSize: 15, fontWeight: 600 }}>Recent Agent Tasks</h3>
              <span className="ap-badge">{(state?.tasks || []).length} logged</span>
            </div>
            {(state?.tasks || []).length === 0 ? (
              <div className="ap-empty"><p>No tasks recorded yet. Run any agent or workflow above.</p></div>
            ) : (
              <div className="ap-table-wrap" style={{ border: 'none', borderRadius: 0 }}>
                <table className="ap-table">
                  <thead>
                    <tr><th>Agent</th><th>Task</th><th>Status</th><th>Summary</th><th>Time</th></tr>
                  </thead>
                  <tbody>
                    {(state?.tasks || []).slice(0, 10).map((t) => (
                      <tr key={t.id}>
                        <td style={{ fontWeight: 600, color: 'var(--ap-text)' }}>{t.agentId}</td>
                        <td>{t.name}</td>
                        <td>
                          <span className={`ap-badge ${t.status === 'Completed' ? 'ap-badge-green' : ''}`} style={t.status === 'Failed' ? { background: 'rgba(239,68,68,0.15)', color: '#F87171' } : {}}>
                            {t.status}
                          </span>
                        </td>
                        <td style={{ maxWidth: 320 }}>{t.summary || t.error || '—'}</td>
                        <td style={{ fontSize: 11.5, whiteSpace: 'nowrap' }}>{t.updatedAt ? new Date(t.updatedAt).toLocaleString() : '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* 2. AGENT MANAGEMENT & STATUS */}
      {subView === 'agents' && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))', gap: 16 }}>
          {AGENT_META.map((meta) => {
            const Icon = meta.icon;
            const live = agentsMap[meta.id] || { enabled: true, status: 'Idle', runsCount: 0, errorCount: 0 };
            const isEnabled = live.enabled !== false;
            return (
              <div key={meta.id} className="ap-card" style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: 14 }}>
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                      <span className="ap-kpi-icon"><Icon size={16} /></span>
                      <div>
                        <div style={{ fontSize: 11, color: 'var(--ap-text-muted)', fontWeight: 700 }}>AGENT {meta.num}</div>
                        <div style={{ fontSize: 14.5, fontWeight: 700, color: 'var(--ap-text)' }}>{live.name || meta.id}</div>
                      </div>
                    </div>
                    <span className={`ap-badge ${live.status === 'Failed' ? '' : live.status === 'Running' ? 'ap-badge-purple' : 'ap-badge-green'}`} style={live.status === 'Failed' ? { background: 'rgba(239,68,68,0.15)', color: '#F87171' } : {}}>
                      {live.status || 'Idle'}
                    </span>
                  </div>
                  <p style={{ margin: '0 0 12px', fontSize: 12.5, color: 'var(--ap-text-secondary)' }}>{meta.role}</p>
                  <div style={{ display: 'flex', gap: 16, fontSize: 12, color: 'var(--ap-text-muted)' }}>
                    <span>Runs: <strong style={{ color: 'var(--ap-text)' }}>{live.runsCount || 0}</strong></span>
                    <span>Errors: <strong style={{ color: live.errorCount > 0 ? '#F87171' : 'var(--ap-text)' }}>{live.errorCount || 0}</strong></span>
                  </div>
                  <div style={{ fontSize: 11.5, color: 'var(--ap-text-muted)', marginTop: 6 }}>
                    Last run: {live.lastRun ? new Date(live.lastRun).toLocaleString() : 'Never'}
                  </div>
                </div>
                <div style={{ display: 'flex', gap: 8, paddingTop: 12, borderTop: '1px solid var(--ap-border)' }}>
                  <button
                    type="button"
                    className={`ap-btn ap-btn-sm ${isEnabled ? 'ap-btn-secondary' : 'ap-btn-danger'}`}
                    onClick={() => toggleAgent(meta.id, !isEnabled)}
                    style={{ flex: 1 }}
                  >
                    <FiPower size={13} /> {isEnabled ? 'ON' : 'OFF'}
                  </button>
                  <button
                    type="button"
                    className="ap-btn ap-btn-primary ap-btn-sm"
                    disabled={!isEnabled || runningKey === meta.id}
                    onClick={() => runAgentOrPipeline({ agentId: meta.id, label: live.name || meta.id })}
                    style={{ flex: 1 }}
                  >
                    <FiPlay size={13} /> {runningKey === meta.id ? 'Running...' : 'Run Now'}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* 3. APPROVAL CENTRE */}
      {subView === 'approvals' && (
        <div className="ap-stack-lg">
          <div className="ap-card" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
            <div>
              <h3 style={{ margin: 0, fontSize: 15, fontWeight: 700 }}>Publishing Approval Rules</h3>
              <p style={{ margin: '4px 0 0', fontSize: 12.5, color: 'var(--ap-text-secondary)' }}>
                Require human approval before AI articles go live, or enable Auto-Publish after Supervisor QC passes.
              </p>
            </div>
            <button
              type="button"
              className={`ap-btn ap-btn-sm ${state?.config?.approvalRules?.autoPublish ? 'ap-btn-primary' : 'ap-btn-secondary'}`}
              onClick={() => updateApprovalRule({ autoPublish: !state?.config?.approvalRules?.autoPublish })}
            >
              Auto-Publish: {state?.config?.approvalRules?.autoPublish ? 'ON' : 'OFF (Approval Required)'}
            </button>
          </div>

          {pendingApprovals.length === 0 ? (
            <div className="ap-card ap-empty">
              <p>All caught up! No pending articles waiting for approval. Run "Full Content Pipeline" to generate a new draft.</p>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              {pendingApprovals.map((item) => (
                <div key={item.id} className="ap-card" style={{ display: 'flex', flexDirection: 'column', gap: 12, borderLeft: '3px solid #F59E0B' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12, flexWrap: 'wrap' }}>
                    <div>
                      <div style={{ display: 'flex', gap: 8, alignItems: 'center', marginBottom: 6 }}>
                        <span className="ap-badge ap-badge-purple">PENDING APPROVAL</span>
                        <span className="ap-badge">{item.article?.category}</span>
                        {item.qcPassed && <span className="ap-badge ap-badge-green">QC Passed</span>}
                      </div>
                      <h4 style={{ margin: 0, fontSize: 16, fontWeight: 700, color: 'var(--ap-text)' }}>{item.article?.title}</h4>
                      <p style={{ margin: '6px 0 0', fontSize: 13, color: 'var(--ap-text-secondary)' }}>{item.article?.excerpt}</p>
                    </div>
                    <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                      <button type="button" className="ap-btn ap-btn-secondary ap-btn-sm" onClick={() => setPreviewArticle(previewArticle?.id === item.id ? null : item)}>
                        {previewArticle?.id === item.id ? 'Hide Preview' : 'Preview Article'}
                      </button>
                      <button type="button" className="ap-btn ap-btn-primary ap-btn-sm" onClick={() => handleApproval(item.id, 'approve')}>
                        <FiCheck size={14} /> Approve &amp; Publish
                      </button>
                      <button type="button" className="ap-btn ap-btn-danger ap-btn-sm" onClick={() => handleApproval(item.id, 'reject')}>
                        <FiX size={14} /> Reject
                      </button>
                    </div>
                  </div>
                  {previewArticle?.id === item.id && (
                    <div style={{ padding: 16, borderRadius: 10, background: 'var(--ap-bg)', border: '1px solid var(--ap-border)', maxHeight: 380, overflowY: 'auto' }}>
                      <div style={{ fontSize: 12, color: 'var(--ap-text-muted)', marginBottom: 10 }}>
                        Meta Title: {item.article?.seo?.metaTitle} · Sources: {item.article?.sources?.length || 0}
                      </div>
                      <div style={{ fontSize: 13.5, lineHeight: 1.6, color: 'var(--ap-text-secondary)' }} dangerouslySetInnerHTML={{ __html: item.article?.content || '' }} />
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}

          {(state?.approvals || []).some((a) => a.approvalStatus !== 'pending') && (
            <div className="ap-card" style={{ marginTop: 8 }}>
              <h3 className="ap-card-title" style={{ marginBottom: 12 }}>
                Published &amp; Reviewed History ({(state?.approvals || []).filter((a) => a.approvalStatus !== 'pending').length})
              </h3>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                {(state?.approvals || [])
                  .filter((a) => a.approvalStatus !== 'pending')
                  .map((item) => {
                    const isPub = item.approvalStatus === 'published' || item.approvalStatus === 'approved';
                    return (
                      <div key={item.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, padding: '12px 14px', borderRadius: 10, background: 'var(--ap-bg)', border: '1px solid var(--ap-border)', flexWrap: 'wrap' }}>
                        <div style={{ minWidth: 0, flex: 1 }}>
                          <div style={{ display: 'flex', gap: 8, alignItems: 'center', marginBottom: 4 }}>
                            <span className={`ap-badge ${isPub ? 'ap-badge-green' : ''}`} style={!isPub ? { background: 'rgba(239,68,68,0.15)', color: '#F87171' } : {}}>
                              {isPub ? 'PUBLISHED TO /BLOG & BLOG POSTS' : 'REJECTED'}
                            </span>
                            <span className="ap-badge">{item.article?.category}</span>
                          </div>
                          <div style={{ fontWeight: 600, fontSize: 14, color: 'var(--ap-text)' }}>{item.article?.title}</div>
                        </div>
                        <button type="button" className="ap-btn ap-btn-secondary ap-btn-sm" onClick={() => setPreviewArticle(previewArticle?.id === item.id ? null : item)}>
                          {previewArticle?.id === item.id ? 'Hide Preview' : 'Preview'}
                        </button>
                      </div>
                    );
                  })}
              </div>
            </div>
          )}
        </div>
      )}

      {/* 4. RESEARCH ACTIVITY */}
      {subView === 'research' && (
        <div className="ap-stack-lg">
          <div className="ap-card" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
            <div>
              <h3 style={{ margin: 0, fontSize: 15, fontWeight: 700 }}>Education &amp; Exam Research Feed</h3>
              <p style={{ margin: '4px 0 0', fontSize: 12.5, color: 'var(--ap-text-secondary)' }}>
                Verifiable official portals (NTA, GSEB, CBSE, NCERT, GTU, ACPC, ACPDC) &amp; education news with timestamps.
              </p>
            </div>
            <button type="button" className="ap-btn ap-btn-primary ap-btn-sm" onClick={() => runAgentOrPipeline({ agentId: 'marketResearch', label: 'Market Research Agent' })}>
              <FiSearch size={13} /> Run Research Now
            </button>
          </div>
          {(state?.research?.reports || []).map((rep) => (
            <div key={rep.id} className="ap-card">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8, flexWrap: 'wrap', gap: 8 }}>
                <span className="ap-badge">{rep.category}</span>
                <span style={{ fontSize: 12, color: 'var(--ap-text-muted)' }}>{new Date(rep.createdAt).toLocaleString()}</span>
              </div>
              <h4 style={{ margin: '0 0 10px', fontSize: 16, fontWeight: 700, color: 'var(--ap-text)' }}>{rep.recommendedTopic}</h4>
              <div style={{ fontSize: 12.5, color: 'var(--ap-text-secondary)', marginBottom: 12 }}>
                Keywords: {(rep.keywords || []).join(', ')}
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                {(rep.sources || []).map((s, idx) => (
                  <a key={idx} href={s.url} target="_blank" rel="noopener noreferrer" style={{ fontSize: 12.5, color: '#60A5FA', textDecoration: 'none', display: 'flex', alignItems: 'center', gap: 6 }}>
                    <FiExternalLink size={12} /> <strong>{s.source}:</strong> {s.headline || s.url}
                  </a>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* 5. BLOG MANAGEMENT & CONTENT CALENDAR */}
      {subView === 'blogs' && (
        <div className="ap-stack-lg">
          <div className="ap-card">
            <h3 className="ap-card-title">Content Calendar</h3>
            {(state?.calendar || []).length === 0 ? (
              <p style={{ color: 'var(--ap-text-muted)', fontSize: 13 }}>No scheduled calendar entries yet.</p>
            ) : (
              <div className="ap-table-wrap">
                <table className="ap-table">
                  <thead><tr><th>Date</th><th>Title</th><th>Category</th><th>Status</th></tr></thead>
                  <tbody>
                    {(state?.calendar || []).map((c) => (
                      <tr key={c.id}>
                        <td>{c.date}</td>
                        <td style={{ fontWeight: 600, color: 'var(--ap-text)' }}>{c.title}</td>
                        <td><span className="ap-badge">{c.category}</span></td>
                        <td><span className="ap-badge ap-badge-green">{c.status}</span></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
          <div className="ap-card">
            <h3 className="ap-card-title">Published CMS Blog Posts ({(state?.blogPosts || []).length})</h3>
            <div className="ap-table-wrap">
              <table className="ap-table">
                <thead><tr><th>Title</th><th>Category</th><th>Author</th><th>Updated</th></tr></thead>
                <tbody>
                  {(state?.blogPosts || []).map((b, i) => (
                    <tr key={b.slug || i}>
                      <td style={{ fontWeight: 600, color: 'var(--ap-text)' }}>{b.title}</td>
                      <td><span className="ap-badge">{b.category}</span></td>
                      <td>{b.author}</td>
                      <td>{b.updatedAt ? new Date(b.updatedAt).toLocaleDateString() : '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* 6. MEDIA LIBRARY */}
      {subView === 'media' && (
        <div className="ap-stack-lg">
          <div className="ap-card" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
            <div>
              <h3 style={{ margin: 0, fontSize: 15, fontWeight: 700 }}>AI Generated Educational Media</h3>
              <p style={{ margin: '4px 0 0', fontSize: 12.5, color: 'var(--ap-text-secondary)' }}>
                Academic exam banners &amp; study roadmap infographics with descriptive ALT text.
              </p>
            </div>
            <button type="button" className="ap-btn ap-btn-primary ap-btn-sm" onClick={() => runAgentOrPipeline({ agentId: 'mediaCreator', label: 'Media Creator Agent' })}>
              <FiImage size={13} /> Generate Sample Diagram
            </button>
          </div>
          <div className="ap-gallery-grid">
            {(state?.media || []).map((m, i) => (
              <div key={i} className="ap-gallery-card">
                <div className="ap-gallery-thumb" style={{ background: '#0F172A' }}>
                  <img src={m.featuredImage} alt={m.featuredAlt} onError={(e) => { e.currentTarget.style.display = 'none'; }} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                </div>
                <div className="ap-gallery-info">
                  <p className="ap-gallery-title">{m.title}</p>
                  <p style={{ margin: 0, fontSize: 11.5, color: 'var(--ap-text-muted)' }}>ALT: {m.featuredAlt}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 7. SEO & ANALYTICS */}
      {subView === 'seo' && (
        <div className="ap-stack-lg">
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: 16 }}>
            <div className="ap-card">
              <h3 className="ap-card-title">SEO &amp; Growth Audit</h3>
              <p style={{ fontSize: 13, color: 'var(--ap-text-secondary)' }}>
                Tracked Keywords: <strong>{(state?.seo?.keywordsTracked || []).length}</strong> · Cannibalization Alerts: <strong>{latestSeo?.cannibalizationWarnings?.length || 0}</strong>
              </p>
              <ul style={{ margin: '10px 0 0', paddingLeft: 18, fontSize: 12.5, color: 'var(--ap-text-secondary)', lineHeight: 1.7 }}>
                {(latestSeo?.recommendations || ['Run SEO & Growth Agent to inspect keyword opportunities.']).map((r, i) => (
                  <li key={i}>{r}</li>
                ))}
              </ul>
            </div>
            <div className="ap-card">
              <h3 className="ap-card-title">Website Analytics</h3>
              <p style={{ fontSize: 13, color: 'var(--ap-text-secondary)' }}>
                Published Articles: <strong>{latestAnalytics?.metrics?.publishedArticles ?? 0}</strong> · GA4: <strong>{latestAnalytics?.integrations?.googleAnalytics4 || 'Pending'}</strong>
              </p>
              <ul style={{ margin: '10px 0 0', paddingLeft: 18, fontSize: 12.5, color: 'var(--ap-text-secondary)', lineHeight: 1.7 }}>
                {(latestAnalytics?.recommendations || ['Run Website Analytics Agent for actionable insights.']).map((r, i) => (
                  <li key={i}>{r}</li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      )}

      {/* 8. TECHNICAL HEALTH */}
      {subView === 'health' && (
        <div className="ap-stack-lg">
          <div className="ap-card" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
            <div>
              <h3 style={{ margin: 0, fontSize: 15, fontWeight: 700 }}>Website Technical Health Monitor</h3>
              <p style={{ margin: '4px 0 0', fontSize: 12.5, color: 'var(--ap-text-secondary)' }}>
                Last checked: {latestHealth?.checkedAt ? new Date(latestHealth.checkedAt).toLocaleString() : 'Never'}
              </p>
            </div>
            <button type="button" className="ap-btn ap-btn-primary ap-btn-sm" onClick={() => runAgentOrPipeline({ agentId: 'websiteManager', label: 'Website Manager Agent' })}>
              <FiActivity size={13} /> Run Health Check
            </button>
          </div>
          {latestHealth?.checks && (
            <div className="ap-table-wrap">
              <table className="ap-table">
                <thead><tr><th>Route URL</th><th>HTTP Status</th><th>Latency</th><th>Viewport Meta</th></tr></thead>
                <tbody>
                  {latestHealth.checks.map((c, i) => (
                    <tr key={i}>
                      <td style={{ fontSize: 12.5, color: 'var(--ap-text)' }}>{c.url}</td>
                      <td><span className={`ap-badge ${c.ok ? 'ap-badge-green' : ''}`}>{c.status || 'ERR'}</span></td>
                      <td>{c.latencyMs}ms</td>
                      <td>{c.hasViewport ? 'Yes' : 'No'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* 9. SCHEDULER */}
      {subView === 'scheduler' && (
        <div className="ap-card">
          <h3 className="ap-card-title">24/7 Cloud Automation Schedules (GitHub Actions Cron)</h3>
          <p style={{ fontSize: 13, color: 'var(--ap-text-secondary)', marginBottom: 16 }}>
            These jobs run automatically on GitHub Actions servers 24/7 even when your computer and Antigravity are turned off.
          </p>
          <div className="ap-table-wrap">
            <table className="ap-table">
              <thead><tr><th>Schedule</th><th>Cron Expression</th><th>Frequency</th><th>Status</th></tr></thead>
              <tbody>
                {Object.entries(state?.config?.schedules || {}).map(([k, s]) => (
                  <tr key={k}>
                    <td style={{ fontWeight: 600, color: 'var(--ap-text)' }}>{k}</td>
                    <td><code>{s.cron}</code></td>
                    <td>{s.label}</td>
                    <td><span className="ap-badge ap-badge-green">{s.enabled ? 'Active 24/7' : 'Paused'}</span></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* 10. ACTIVITY & ERROR LOGS */}
      {subView === 'logs' && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: 16 }}>
          <div className="ap-card">
            <h3 className="ap-card-title"><FiTerminal style={{ marginRight: 8 }} /> Activity Logs</h3>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8, maxHeight: 420, overflowY: 'auto' }}>
              {(state?.activityLogs || []).length === 0 ? <p style={{ color: 'var(--ap-text-muted)', fontSize: 13 }}>No activity logged yet.</p> : (state?.activityLogs || []).slice(0, 25).map((l) => (
                <div key={l.id} style={{ padding: '10px 12px', borderRadius: 8, background: 'var(--ap-bg)', border: '1px solid var(--ap-border)', fontSize: 12.5 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', color: 'var(--ap-text-muted)', fontSize: 11, marginBottom: 4 }}>
                    <strong>{l.agentId}</strong>
                    <span>{new Date(l.timestamp).toLocaleString()}</span>
                  </div>
                  <div style={{ color: 'var(--ap-text-secondary)' }}>{l.message}</div>
                </div>
              ))}
            </div>
          </div>
          <div className="ap-card">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
              <h3 className="ap-card-title" style={{ color: '#F87171', margin: 0 }}><FiAlertTriangle style={{ marginRight: 8 }} /> Error Logs</h3>
              {(state?.errorLogs || []).length > 0 && !isLocal && (
                <button
                  type="button"
                  className="ap-btn ap-btn-secondary ap-btn-sm"
                  onClick={async () => {
                    if (!getAuthToken() || isTokenExpired()) {
                      if (showToast) showToast('Cloud session expired — click "Activate Cloud Session" at the top.', 'error');
                      return;
                    }
                    try {
                      await apiPost('/api/git/batch-commit', {
                        files: [{ path: 'content/agents/errorLogs.json', content: '[]\n' }],
                        commitMessage: 'chore(ai-agents): clear resolved error logs',
                      });
                      setState((prev) => ({ ...prev, errorLogs: [] }));
                      if (showToast) showToast('Error logs cleared.');
                    } catch (err) {
                      if (showToast) showToast(err.message, 'error');
                    }
                  }}
                >
                  Clear Logs
                </button>
              )}
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8, maxHeight: 420, overflowY: 'auto' }}>
              {(state?.errorLogs || []).length === 0 ? <p style={{ color: 'var(--ap-text-muted)', fontSize: 13 }}>0 errors recorded.</p> : (state?.errorLogs || []).slice(0, 25).map((l) => (
                <div key={l.id} style={{ padding: '10px 12px', borderRadius: 8, background: 'rgba(239,68,68,0.06)', border: '1px solid rgba(239,68,68,0.25)', fontSize: 12.5 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', color: '#FCA5A5', fontSize: 11, marginBottom: 4 }}>
                    <strong>{l.agentId}</strong>
                    <span>{new Date(l.timestamp).toLocaleString()}</span>
                  </div>
                  <div style={{ color: '#FECACA' }}>{l.message}</div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* 11. API INTEGRATIONS & SYSTEM SETTINGS */}
      {subView === 'settings' && (
        <div className="ap-stack-lg">
          <div className="ap-card">
            <h3 className="ap-card-title">API Integrations (Environment &amp; GitHub Secrets Only)</h3>
            <p style={{ fontSize: 12.5, color: 'var(--ap-text-secondary)', marginBottom: 14 }}>
              API keys are stored securely in server/GitHub Secrets and are never exposed in frontend code.
            </p>
            <div className="ap-table-wrap">
              <table className="ap-table">
                <thead><tr><th>Integration</th><th>Secret Variable</th><th>Status</th></tr></thead>
                <tbody>
                  <tr><td>Gemini AI (Research &amp; Writing)</td><td><code>GEMINI_API_KEY</code></td><td><span className={`ap-badge ${state?.integrations?.geminiConfigured ? 'ap-badge-green' : ''}`}>{state?.integrations?.geminiConfigured ? 'Connected' : 'Fallback Mode (Add Secret)'}</span></td></tr>
                  <tr><td>OpenAI (Alternative LLM)</td><td><code>OPENAI_API_KEY</code></td><td><span className={`ap-badge ${state?.integrations?.openaiConfigured ? 'ap-badge-green' : ''}`}>{state?.integrations?.openaiConfigured ? 'Connected' : 'Optional'}</span></td></tr>
                  <tr><td>Google Analytics 4</td><td><code>GA4_PROPERTY_ID</code></td><td><span className={`ap-badge ${state?.integrations?.ga4Configured ? 'ap-badge-green' : ''}`}>{state?.integrations?.ga4Configured ? 'Connected' : 'Pending Secret'}</span></td></tr>
                  <tr><td>Google Search Console</td><td><code>GSC_SITE_URL</code></td><td><span className={`ap-badge ${state?.integrations?.gscConfigured ? 'ap-badge-green' : ''}`}>{state?.integrations?.gscConfigured ? 'Connected' : 'Pending Secret'}</span></td></tr>
                  <tr><td>24/7 Cloud Scheduler</td><td><code>ai-agents-24x7.yml</code></td><td><span className="ap-badge ap-badge-green">Active</span></td></tr>
                </tbody>
              </table>
            </div>
          </div>

          <div className="ap-card">
            <h3 className="ap-card-title"><FiSettings style={{ marginRight: 8 }} /> Niche &amp; Accuracy Guardrails</h3>
            <p style={{ fontSize: 13, color: 'var(--ap-text-secondary)', margin: '0 0 8px' }}>
              <strong>Primary Niche:</strong> {state?.config?.niche?.primary || 'Education, Academic Updates, Entrance Exams & Engineering'}
            </p>
            <p style={{ fontSize: 13, color: 'var(--ap-text-secondary)', margin: 0 }}>
              <strong>Accuracy Policy:</strong> Official portal verification enforced · No invented exam dates, cutoffs, or results · Zero trading/financial content · Duplicate slug protection enabled.
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
