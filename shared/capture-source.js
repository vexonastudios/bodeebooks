// One broad source for the first 30 minutes across the BodeeBooks sites.
// No URL, free text, timestamp or identifier is written or sent.
export function captureSource() {
  try {
    const cookies = document.cookie.split(/;\s*/);
    if (cookies.some(c => c.startsWith('bb_entry_v1=') || c === '__Host-bodee-private=1')) return;
    const tag = new URLSearchParams(location.search).get('utm_source')?.trim().toLowerCase();
    const host = document.referrer ? new URL(document.referrer).hostname.toLowerCase() : '';
    const matches = (/** @type {string} */ name) => host === name || host.endsWith('.' + name);
    let source = 'direct';
    if (tag) {
      if (['youtube', 'spotify', 'google', 'social', 'search'].includes(tag)) source = tag;
      else if (tag === 'x' || tag === 'twitter') source = 'x';
      else if (['facebook', 'instagram', 'pinterest', 'tiktok'].includes(tag)) source = 'social';
      else source = 'other';
    } else if (host && !matches('bodeebooks.com') && !matches('clerk.com') && !matches('accounts.google.com')) {
      if (matches('youtube.com') || matches('youtu.be')) source = 'youtube';
      else if (matches('spotify.com') || matches('spotify.link')) source = 'spotify';
      else if (/(^|\.)google\.(?:com|[a-z]{2}|(?:com|co)\.[a-z]{2})$/.test(host)) source = 'google';
      else if (['bing.com', 'duckduckgo.com', 'search.yahoo.com', 'brave.com', 'ecosia.org'].some(matches)) source = 'search';
      else if (['x.com', 'twitter.com', 't.co'].some(matches)) source = 'x';
      else if (['facebook.com', 'instagram.com', 'pinterest.com', 'tiktok.com', 'reddit.com'].some(matches)) source = 'social';
      else source = 'other';
    }
    const value = 'bb_entry_v1=' + source;
    document.cookie = value + '; Domain=bodeebooks.com; Path=/; Max-Age=1800; SameSite=Lax; Secure';
    if (document.cookie.split(/;\s*/).includes(value)) return source;
  } catch { /* No referral measurement when storage is unavailable. */ }
}
