// 교사용 앱 업데이트 규칙: 새 버전을 받으면 알리고, 처음 알린 날부터 GRACE_DAYS가 지나도 안 하면 다음 실행 때 업데이트해요.
const GRACE_DAYS = 7;
const DAY = 24 * 60 * 60 * 1000;

// 기한은 '처음 새 버전이 준비된 때'부터 세요. 그사이 더 새 버전이 나와도 기한은 늘어나지 않아요.
function track(pending, version, now) {
  return { version, since: pending && typeof pending.since === 'number' ? pending.since : now };
}

function daysLeft(pending, now, grace = GRACE_DAYS) {
  return Math.max(0, Math.ceil(grace - (now - pending.since) / DAY));
}

module.exports = { GRACE_DAYS, track, daysLeft };
