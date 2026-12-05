// An item's "About" section (Markdown written in the admin's editor) as HTML, plus its FAQ.
// Used by the app (detail pages in main.jsx) and by scripts/prerender.mjs, so the HTML search engines read without
// JavaScript is the same text people see. Plain JS with no browser APIs, so Node can run it too.
//
// Besides Markdown it knows the editor's blocks:
//   :::product {type="course" slug="x"} :::   a card linking to another hub item (resource, course, app, service)
//   :::callout {type="tip"} … :::             a tip, note or warning
//   :::embed {url="…" caption="…"} :::        a YouTube video or a social post (lib/embeds.js); other links become a card
// Raw HTML in the Markdown is shown as text, never run.
import { Marked } from 'marked';
import { parseEmbed } from './embeds.js';

export const escapeHtml = text => String(text ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const parseAttrs = (text = '') => Object.fromEntries([...text.matchAll(/([\w-]+)="([^"]*)"/g)].map(m => [m[1], m[2]]));
const headingId = text => text.toLowerCase().replace(/<[^>]+>/g, '').replace(/&[a-z#0-9]+;/g, '').normalize('NFKD').replace(/[̀-ͯ]/g, '')
  .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 80) || 'section';

const CALLOUT_LABEL = { tip: 'Tip', note: 'Note', warning: 'Warning' };
const ARROW = '<svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true"><path d="M7 17 17 7M8 7h9v9" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
const INTERNAL = /(^|\.)yusufaiman\.me$/;

/** FAQ entries that have both a question and an answer. */
export const faqList = faqs => (Array.isArray(faqs) ? faqs : [])
  .map(f => ({ q: String(f?.q || '').trim(), a: String(f?.a || '').trim() }))
  .filter(f => f.q && f.a);

function embedHtml(rawUrl, caption = '') {
  const e = parseEmbed(rawUrl || '');
  if (!e) return '';
  const label = caption || (e.platform === 'youtube' ? `${e.label} video` : `${e.label} post`);
  const out = `<a href="${escapeHtml(e.url)}" target="_blank" rel="noopener">${escapeHtml(e.platform === 'link' ? 'Open link' : `View on ${e.label}`)} ${ARROW}</a>`;
  if (!e.src) {
    return `<a class="item-embed-card" href="${escapeHtml(e.url)}" target="_blank" rel="noopener"><span>${escapeHtml(e.label)}</span><strong>${escapeHtml(caption || e.url)}</strong>${ARROW}</a>`;
  }
  // YouTube without autoplay here: the iframe only loads when it scrolls near (loading="lazy").
  const src = e.platform === 'youtube' ? e.src.replace('autoplay=1&', '') : e.src;
  const cls = `item-embed is-${e.platform}${e.vertical ? ' is-vertical' : ''}`;
  const height = e.platform === 'youtube' ? '' : ` height="${e.height}"`;
  return `<figure class="${cls}"><div class="item-embed-frame"><iframe src="${escapeHtml(src)}" title="${escapeHtml(label)}" loading="lazy"${height} allow="clipboard-write; encrypted-media; picture-in-picture; web-share" allowfullscreen referrerpolicy="strict-origin-when-cross-origin"></iframe></div>`
    + `<figcaption>${caption ? `<span>${escapeHtml(caption)}</span>` : ''}${out}</figcaption></figure>`;
}

/**
 * markdown → { html, headings }.
 * resolve(type, slug) → { title, kind, text, image, price, path } | null, for :::product cards (only published items).
 */
export function renderContent(markdown, { resolve = () => null } = {}) {
  const headings = [];
  const used = new Map();
  const blockRule = name => ({
    name, level: 'block',
    start: src => src.match(new RegExp(`^ {0,3}:::${name}\\b`, 'm'))?.index,
  });

  const product = {
    ...blockRule('product'),
    tokenizer(src) {
      const match = /^ {0,3}:::product(?:\s+\{([^}]*)\})?\s*:::(?:\n|$)/.exec(src);
      if (match) return { type: 'product', raw: match[0], attrs: parseAttrs(match[1]) };
    },
    renderer(token) {
      const item = resolve(token.attrs.type, token.attrs.slug);
      if (!item) return '';
      const media = item.image ? `<img src="${escapeHtml(item.image)}" alt="" loading="lazy" decoding="async" />` : `<span aria-hidden="true">${escapeHtml(item.title.slice(0, 1))}</span>`;
      return `<a class="item-product" href="${escapeHtml(item.path)}"><span class="item-product-media">${media}</span>`
        + `<span class="item-product-body"><small>${escapeHtml(item.kind)}</small><strong>${escapeHtml(item.title)}</strong>`
        + (item.text ? `<span>${escapeHtml(item.text)}</span>` : '')
        + `<b>${escapeHtml(item.price || '')}</b></span>${ARROW}</a>`;
    },
  };

  const callout = {
    ...blockRule('callout'),
    tokenizer(src) {
      const match = /^ {0,3}:::callout(?:\s+\{([^}]*)\})?[ \t]*\n([\s\S]*?)\n {0,3}:::[ \t]*(?:\n|$)/.exec(src);
      if (!match) return;
      const token = { type: 'callout', raw: match[0], attrs: parseAttrs(match[1]), tokens: [] };
      this.lexer.blockTokens(match[2].trim(), token.tokens);
      return token;
    },
    renderer(token) {
      const type = CALLOUT_LABEL[token.attrs.type] ? token.attrs.type : 'tip';
      return `<aside class="item-callout is-${type}"><p class="item-callout-label">${CALLOUT_LABEL[type]}</p>${this.parser.parse(token.tokens)}</aside>`;
    },
  };

  const embed = {
    ...blockRule('embed'),
    tokenizer(src) {
      const match = /^ {0,3}:::embed(?:\s+\{([^}]*)\})?\s*:::(?:\n|$)/.exec(src);
      if (match) return { type: 'embed', raw: match[0], attrs: parseAttrs(match[1]) };
    },
    renderer(token) { return embedHtml(token.attrs.url, token.attrs.caption); },
  };

  const marked = new Marked({ gfm: true, breaks: false });
  marked.use({
    extensions: [product, callout, embed],
    renderer: {
      heading({ tokens, depth }) {
        const inner = this.parser.parseInline(tokens);
        let id = headingId(inner);
        const n = used.get(id) ?? 0;
        used.set(id, n + 1);
        if (n) id = `${id}-${n + 1}`;
        const level = Math.min(Math.max(depth, 2), 4); // the page has the only h1
        if (level <= 3) headings.push({ id, level, text: inner.replace(/<[^>]+>/g, '') });
        return `<h${level} id="${id}">${inner}</h${level}>\n`;
      },
      image({ href, title, text }) {
        const caption = title ? `<figcaption>${escapeHtml(title)}</figcaption>` : '';
        return `<figure class="item-figure"><img src="${escapeHtml(href)}" alt="${escapeHtml(text)}" loading="lazy" decoding="async" />${caption}</figure>`;
      },
      link({ href, title, tokens }) {
        const inner = this.parser.parseInline(tokens);
        let external = false;
        try { external = !INTERNAL.test(new URL(href, 'https://hub.yusufaiman.me').hostname); } catch { /* relative */ }
        return `<a href="${escapeHtml(href)}"${title ? ` title="${escapeHtml(title)}"` : ''}${external ? ' target="_blank" rel="noopener"' : ''}>${inner}</a>`;
      },
      html({ text }) { return escapeHtml(text); },
      table(token) {
        const head = token.header.map(cell => `<th>${this.parser.parseInline(cell.tokens)}</th>`).join('');
        const body = token.rows.map(row => `<tr>${row.map(cell => `<td>${this.parser.parseInline(cell.tokens)}</td>`).join('')}</tr>`).join('');
        return `<div class="item-table"><table><thead><tr>${head}</tr></thead><tbody>${body}</tbody></table></div>`;
      },
    },
  });

  const html = String(markdown || '').trim() ? marked.parse(markdown) : '';
  return { html, headings };
}

const money = (value, currency = 'MYR') => `${currency === 'MYR' ? 'RM' : `${currency} `}${Number(value).toLocaleString('en-MY', { maximumFractionDigits: 2 })}`;

/** resolve(type, slug) for :::product cards, from the hub catalog (published items only). */
export function catalogResolver({ products = [], courses = [], apps = [], services = [], divisions = [] }) {
  return (type, slug) => {
    if (type === 'resource') {
      const p = products.find(x => x.slug === slug);
      return p && { title: p.title, kind: p.type || 'Resource', text: p.description, image: p.coverImage, price: p.price > 0 ? money(p.price, p.currency) : p.fileUrl ? 'Free' : 'Coming soon', path: `/resources/${p.slug}` };
    }
    if (type === 'course') {
      const c = courses.find(x => x.slug === slug);
      return c && { title: c.title, kind: `${c.level || ''} course`.trim(), text: c.description, image: c.coverImage, price: c.price > 0 ? money(c.price, c.currency) : 'Free', path: `/courses/${c.slug}` };
    }
    if (type === 'app') {
      const a = apps.find(x => x.slug === slug);
      return a && { title: a.name, kind: a.category || 'App', text: a.description, image: a.logo, price: a.status === 'available' ? 'Available' : 'Coming soon', path: `/apps/${a.slug}` };
    }
    if (type === 'service') {
      const s = services.find(x => x.slug === slug);
      const division = s && divisions.find(d => d.id === s.division);
      return s && { title: s.name, kind: 'Service', text: s.shortDescription || s.overview, image: s.coverImage, price: s.priceFrom > 0 ? `From ${money(s.priceFrom, s.currency)}` : 'Get a quote', path: `/services/${division?.slug || s.division}/${s.slug}` };
    }
    return null;
  };
}
