// Standalone views still need their own stylesheet. In the dashboard these
// rules are already in the head before the first student card is painted.
export function ensureDashboardStyle(href) {
  if (document.head.querySelector('link[data-dashboard-bundle], link[rel="stylesheet"][href="' + href + '"]')) return;
  const style = document.createElement('link');
  style.rel = 'stylesheet';
  style.href = href;
  document.head.append(style);
}
