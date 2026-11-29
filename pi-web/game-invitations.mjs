const kinds = new Set(['ludo', 'jackaroo', 'pool']);
const validCode = /^[A-F0-9]{10}$/;

export function gameInvitation(location) {
  const url = new URL(location.href);
  const kind = url.searchParams.get('game');
  const code = (url.searchParams.get('table') || '').toUpperCase();
  return kinds.has(kind) && validCode.test(code) ? {kind, code} : null;
}

export function gameInvitationUrl(location, kind, code) {
  if (!kinds.has(kind) || !validCode.test(code)) return null;
  const url = new URL(location.pathname.startsWith('/play') ? '/play/'+kind : location.pathname.startsWith('/clipi') ? '/clipi' : '/room', location.origin);
  url.searchParams.set('game', kind);
  url.searchParams.set('table', code);
  return url.href;
}
