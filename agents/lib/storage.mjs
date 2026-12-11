import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const ROOT_DIR = path.resolve(__dirname, '../..');
export const AGENTS_DATA_DIR = path.join(ROOT_DIR, 'content', 'agents');
export const CONTENT_DIR = path.join(ROOT_DIR, 'content');
export const PUBLIC_MEDIA_DIR = path.join(ROOT_DIR, 'public', 'images', 'ai-blog');
export const SYNC_DATA_PATH = path.join(ROOT_DIR, 'src', 'data', 'sync_data.json');

export function ensureDirs() {
  [AGENTS_DATA_DIR, CONTENT_DIR, PUBLIC_MEDIA_DIR].forEach((dir) => {
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
  });
}

export function readJson(filePath, fallback = null) {
  try {
    if (!fs.existsSync(filePath)) return fallback;
    const raw = fs.readFileSync(filePath, 'utf-8');
    return JSON.parse(raw);
  } catch {
    return fallback;
  }
}

export function writeJson(filePath, data) {
  ensureDirs();
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.writeFileSync(filePath, JSON.stringify(data, null, 2), 'utf-8');
}

export function getAgentStore(name, fallback) {
  return readJson(path.join(AGENTS_DATA_DIR, `${name}.json`), fallback);
}

export function saveAgentStore(name, data) {
  writeJson(path.join(AGENTS_DATA_DIR, `${name}.json`), data);
}

export function getAgentMemory() {
  return getAgentStore('memory', {
    brandVoice:
      'Warm, mentor-like, authoritative academic guidance from Noble Education (Waghodia Road, Vadodara, Gujarat).',
    learnedRules: [],
    rejectedPatterns: [],
    recentDecisions: [],
    updatedAt: new Date().toISOString(),
  });
}

export function rememberRule(rule) {
  const clean = (rule || '').trim();
  if (!clean) return getAgentMemory();
  const mem = getAgentMemory();
  const existing = Array.isArray(mem.learnedRules) ? mem.learnedRules : [];
  if (!existing.some((r) => r.toLowerCase() === clean.toLowerCase())) {
    mem.learnedRules = [clean, ...existing].slice(0, 40);
  }
  mem.updatedAt = new Date().toISOString();
  saveAgentStore('memory', mem);
  return mem;
}

export function recordMemoryDecision(entry) {
  const mem = getAgentMemory();
  const list = Array.isArray(mem.recentDecisions) ? mem.recentDecisions : [];
  mem.recentDecisions = [{ ...entry, timestamp: new Date().toISOString() }, ...list].slice(0, 30);
  mem.updatedAt = new Date().toISOString();
  saveAgentStore('memory', mem);
  return mem;
}

export function appendLog(level, agentId, message, meta = {}) {
  const storeName = level === 'error' ? 'errorLogs' : 'activityLogs';
  const logs = getAgentStore(storeName, []);
  const entry = {
    id: `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    timestamp: new Date().toISOString(),
    level,
    agentId,
    message,
    meta,
  };
  const updated = [entry, ...logs].slice(0, 250);
  saveAgentStore(storeName, updated);
  return entry;
}

export function updateAgentState(agentId, patch) {
  const config = getAgentStore('config', {});
  if (!config.agents) config.agents = {};
  const current = config.agents[agentId] || { id: agentId, name: agentId, enabled: true, status: 'Idle', runsCount: 0, errorCount: 0 };
  config.agents[agentId] = { ...current, ...patch };
  saveAgentStore('config', config);
  return config.agents[agentId];
}

export function recordTask(task) {
  const tasks = getAgentStore('tasks', []);
  const idx = tasks.findIndex((t) => t.id === task.id);
  if (idx >= 0) {
    tasks[idx] = { ...tasks[idx], ...task, updatedAt: new Date().toISOString() };
  } else {
    tasks.unshift({
      ...task,
      createdAt: task.createdAt || new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    });
  }
  saveAgentStore('tasks', tasks.slice(0, 200));
}
