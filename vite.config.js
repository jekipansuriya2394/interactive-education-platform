import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import fs from 'fs'
import path from 'path'
import { executeAgentById, handleApprovalAction } from './agents/runner.mjs'
import { runSupervisorPipeline } from './agents/core/supervisor.mjs'
import { getAgentStore, saveAgentStore, readJson, CONTENT_DIR, appendLog } from './agents/lib/storage.mjs'

function localSyncPlugin() {
  const dataPath = path.resolve(__dirname, 'src/data/sync_data.json')

  if (!fs.existsSync(dataPath)) {
    fs.mkdirSync(path.dirname(dataPath), { recursive: true })
    fs.writeFileSync(dataPath, JSON.stringify({}), 'utf-8')
  }

  return {
    name: 'local-sync-plugin',
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const urlPath = req.url.split('?')[0]
        const normalizedUrlPath = urlPath.replace(/^\/interactive-education-platform/, '')

        if (normalizedUrlPath === '/api/sync-data') {
          res.setHeader('Access-Control-Allow-Origin', '*')
          res.setHeader('Access-Control-Allow-Headers', 'Content-Type')
          res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, OPTIONS')

          if (req.method === 'OPTIONS') {
            res.statusCode = 200
            res.end()
            return
          }

          if (req.method === 'GET') {
            res.setHeader('Content-Type', 'application/json')
            try {
              const data = fs.readFileSync(dataPath, 'utf-8')
              res.end(data)
            } catch {
              res.end(JSON.stringify({}))
            }
            return
          }

          if (req.method === 'POST' || req.method === 'PUT') {
            let body = ''
            req.on('data', chunk => { body += chunk })
            req.on('end', () => {
              try {
                const parsed = JSON.parse(body)
                let existing = {}
                try {
                  if (fs.existsSync(dataPath)) {
                    existing = JSON.parse(fs.readFileSync(dataPath, 'utf-8'))
                  }
                } catch {}
                const merged = { ...existing, ...parsed }
                fs.writeFileSync(dataPath, JSON.stringify(merged, null, 2), 'utf-8')
                res.setHeader('Content-Type', 'application/json')
                res.end(JSON.stringify({ success: true }))
              } catch (e) {
                res.statusCode = 400
                res.setHeader('Content-Type', 'application/json')
                res.end(JSON.stringify({ error: 'Invalid JSON payload' }))
              }
            })
            return
          }
        }

        if (normalizedUrlPath === '/api/agents/state' && req.method === 'GET') {
          res.setHeader('Content-Type', 'application/json')
          res.setHeader('Access-Control-Allow-Origin', '*')
          const state = {
            config: getAgentStore('config', {}),
            tasks: getAgentStore('tasks', []),
            research: getAgentStore('research', { reports: [], usedTopics: [] }),
            approvals: getAgentStore('approvals', []),
            seo: getAgentStore('seo', { audits: [], keywordsTracked: [] }),
            analytics: getAgentStore('analytics', { latest: null, history: [] }),
            health: getAgentStore('health', { latest: null, history: [] }),
            calendar: getAgentStore('calendar', []),
            media: getAgentStore('media', []),
            activityLogs: getAgentStore('activityLogs', []),
            errorLogs: getAgentStore('errorLogs', []),
            revisions: getAgentStore('revisions', []),
            memory: getAgentStore('memory', { brandVoice: '', learnedRules: [], rejectedPatterns: [], recentDecisions: [] }),
            blogPosts: readJson(path.join(CONTENT_DIR, 'blogPosts.json'), []),
            integrations: {
              geminiConfigured: Boolean(process.env.GEMINI_API_KEY),
              openaiConfigured: Boolean(process.env.OPENAI_API_KEY),
              ga4Configured: Boolean(process.env.GA4_PROPERTY_ID && process.env.GOOGLE_SERVICE_ACCOUNT_JSON),
              gscConfigured: Boolean(process.env.GSC_SITE_URL && process.env.GOOGLE_SERVICE_ACCOUNT_JSON),
              githubActions24x7: true,
            },
          }
          res.end(JSON.stringify(state))
          return
        }

        if ((normalizedUrlPath.startsWith('/api/agents/') || normalizedUrlPath.startsWith('/api/copilot/')) && req.method === 'POST') {
          let body = ''
          req.on('data', chunk => { body += chunk })
          req.on('end', async () => {
            res.setHeader('Content-Type', 'application/json')
            res.setHeader('Access-Control-Allow-Origin', '*')
            try {
              const payload = body ? JSON.parse(body) : {}
              if (normalizedUrlPath === '/api/agents/run') {
                const out = payload.agentId
                  ? await executeAgentById(payload.agentId)
                  : await runSupervisorPipeline(payload.mode || 'content_production', {
                      customTopic: payload.topic || null,
                      customPrompt: payload.customPrompt || null,
                      forcePublish: Boolean(payload.forcePublish),
                    })
                res.end(JSON.stringify({ ok: true, out }))
                return
              }
              if (normalizedUrlPath === '/api/agents/config') {
                const current = getAgentStore('config', {})
                const next = {
                  ...current,
                  ...(payload.approvalRules ? { approvalRules: { ...current.approvalRules, ...payload.approvalRules } } : {}),
                  ...(payload.niche ? { niche: { ...current.niche, ...payload.niche } } : {}),
                  ...(payload.schedules ? { schedules: { ...current.schedules, ...payload.schedules } } : {}),
                  ...(payload.agentToggle ? {
                    agents: {
                      ...current.agents,
                      [payload.agentToggle.agentId]: {
                        ...(current.agents?.[payload.agentToggle.agentId] || {}),
                        enabled: Boolean(payload.agentToggle.enabled),
                      },
                    },
                  } : {}),
                }
                saveAgentStore('config', next)
                appendLog('info', 'supervisor', 'Updated AI Agent configuration settings.')
                res.end(JSON.stringify({ ok: true, config: next }))
                return
              }
              if (normalizedUrlPath === '/api/agents/approval') {
                const out = await handleApprovalAction(payload.approvalId, payload.action)
                res.end(JSON.stringify(out))
                return
              }
              if (normalizedUrlPath === '/api/agents/blogPosts') {
                const posts = Array.isArray(payload.blogPosts) ? payload.blogPosts : []
                fs.writeFileSync(path.join(CONTENT_DIR, 'blogPosts.json'), JSON.stringify(posts, null, 2), 'utf-8')
                res.end(JSON.stringify({ ok: true, count: posts.length }))
                return
              }
              if (normalizedUrlPath === '/api/agents/memory') {
                const current = getAgentStore('memory', { brandVoice: '', learnedRules: [], rejectedPatterns: [], recentDecisions: [] })
                if (payload.rule) {
                  const clean = String(payload.rule).trim()
                  if (clean && !current.learnedRules.some(r => r.toLowerCase() === clean.toLowerCase())) {
                    current.learnedRules = [clean, ...(current.learnedRules || [])].slice(0, 40)
                  }
                }
                current.updatedAt = new Date().toISOString()
                saveAgentStore('memory', current)
                res.end(JSON.stringify({ ok: true, memory: current }))
                return
              }
              if (normalizedUrlPath === '/api/copilot/chat') {
                const geminiKey = process.env.GEMINI_API_KEY
                if (!geminiKey) {
                  res.end(JSON.stringify({ fallback: true }))
                  return
                }
                const sysPrompt = `You are Noble AI Admin Copilot — a senior human-like website operations manager for Noble Education (Vadodara, Gujarat). Return STRICT JSON {"reply": string, "actions": Array}. Context: ${JSON.stringify(payload.context || {}).slice(0, 4000)}. Available action types: publish_topic(topic, customPrompt), run_agent(agentId, mode, label), show_pending(), approve_latest(), toggle_auto_publish(enabled), navigate(section, label), create_draft(topic), remember_rule(rule), site_status(). IMPORTANT: Whenever the user asks to write or publish a blog/article (including long detailed prompts), ALWAYS use publish_topic (NEVER create_draft).`
                const historyParts = (Array.isArray(payload.history) ? payload.history.slice(-8) : []).map((h) => ({
                  role: h.role === 'user' ? 'user' : 'model',
                  parts: [{ text: String(h.text || '') }],
                }))
                const gRes = await fetch(
                  `https://generativelanguage.googleapis.com/v1beta/models/gemini-flash-latest:generateContent?key=${encodeURIComponent(geminiKey)}`,
                  {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                      systemInstruction: { parts: [{ text: sysPrompt }] },
                      contents: [...historyParts, { role: 'user', parts: [{ text: String(payload.message || '') }] }],
                      generationConfig: { temperature: 0.4, responseMimeType: 'application/json' },
                    }),
                  }
                )
                if (!gRes.ok) {
                  res.end(JSON.stringify({ fallback: true }))
                  return
                }
                const gData = await gRes.json()
                const rawText = gData?.candidates?.[0]?.content?.parts?.[0]?.text || '{}'
                const cleaned = rawText.replace(/^```(?:json)?\s*/i, '').replace(/```\s*$/i, '').trim()
                let parsed = { reply: rawText, actions: [] }
                try { parsed = JSON.parse(cleaned) } catch {}
                res.end(JSON.stringify({ ok: true, reply: parsed.reply || '', actions: Array.isArray(parsed.actions) ? parsed.actions : [] }))
                return
              }
              res.statusCode = 404
              res.end(JSON.stringify({ error: 'Unknown agent endpoint' }))
            } catch (err) {
              res.statusCode = 500
              res.end(JSON.stringify({ ok: false, error: err.message }))
            }
          })
          return
        }

        next()
      })
    }
  }
}

export default defineConfig({
  plugins: [react(), tailwindcss(), localSyncPlugin()],
  base: '/'
})
