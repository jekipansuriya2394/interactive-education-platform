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
