// activity.js — Activity log entries with description and ISO timestamps
// Phase 1 stub. Full coverage wiring arrives in Phase 6 (T6.1–T6.3) (AR-01…03).

export function logActivity(state, description) {
  if (!state) return null;
  if (!Array.isArray(state.activities)) state.activities = [];
  const entry = {
    id: `ACT-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    description: String(description ?? ''),
    timestamp: new Date().toISOString(),
  };
  state.activities.push(entry);
  return entry;
}

export function getRecentActivities(state, n = 50) {
  const source = state?.activities || [];
  // Newest first; same-millisecond ties fall back to insertion order (later = newer).
  const index = new Map(source.map((entry, i) => [entry, i]));
  const list = [...source].sort(
    (a, b) => String(b.timestamp).localeCompare(String(a.timestamp)) || index.get(b) - index.get(a)
  );
  return list.slice(0, n);
}
