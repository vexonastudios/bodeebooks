export const make = (tag, cls = '', text = '') => {
  const el = document.createElement(tag);
  el.className = cls;
  el.textContent = text;
  return el;
};
export const icon = (name) => {
  const el = make('i');
  el.dataset.lucide = name;
  el.setAttribute('aria-hidden', 'true');
  return el;
};
export const action = (label, symbol, fn, cls = 'btn btn-secondary') => {
  const el = make('button', cls);
  const glyph = icon(symbol);
  glyph.classList.add('nav-icon');
  el.type = 'button';
  el.append(glyph, document.createTextNode(label));
  el.onclick = fn;
  return el;
};
export function field(text, input) {
  const label = make('label', 'daily-plan-field', text);
  label.append(input);
  return label;
}

export const daysOfWeek = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
export function dayNames(days) {
  return days.map((d) => daysOfWeek[d]).join(', ');
}
export function paint(root) {
  window.lucide?.createIcons({ root });
}
