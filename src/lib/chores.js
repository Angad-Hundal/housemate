function nextRotationMember(rotation, afterId, activeIds, awayIds = []) {
  if (!rotation.length) return null;
  const active = new Set(activeIds);
  const away = new Set(awayIds);
  const start = Math.max(rotation.indexOf(afterId), -1);
  let fallback = null;
  for (let offset = 0; offset < rotation.length; offset += 1) {
    const index = (start + offset + 1) % rotation.length;
    const memberId = rotation[index];
    if (!active.has(memberId)) continue;
    fallback ??= memberId;
    if (!away.has(memberId)) return memberId;
  }
  return fallback;
}

function nextDueDate(dueOn, everyDays, now = new Date()) {
  if (!everyDays) return null;
  const today = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  const due = new Date(`${dueOn}T00:00:00Z`);
  const lateNext = new Date(due);
  lateNext.setUTCDate(lateNext.getUTCDate() + everyDays);
  const tomorrow = new Date(today);
  tomorrow.setUTCDate(tomorrow.getUTCDate() + 1);
  return isoDate(lateNext >= tomorrow ? lateNext : tomorrow);
}

function isoDate(date) {
  return date.toISOString().slice(0, 10);
}

module.exports = { nextRotationMember, nextDueDate, isoDate };
