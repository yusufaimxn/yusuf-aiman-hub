import React, { useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { createRoot } from 'react-dom/client';
import { motion, MotionConfig } from 'motion/react';
import { useCatalog, getCatalog } from './lib/catalog';
import { track, trackPageView } from './lib/track';
import { Icon, ThemeToggle, formatPrice, getPricing } from './ui/shared';
import { faqs } from './data/faqs.js';
import { PAGE_SEO, SITE_URL, resourceDescription, courseDescription, appDescription, serviceDescription, resourceTitle, courseTitle, appTitle, serviceTitle } from './data/seo.js';
import { renderContent, catalogResolver, faqList } from './lib/content.js';
import { PRIVACY_MARKDOWN, PRIVACY_UPDATED } from './data/privacy.js';
import { TERMS_MARKDOWN, TERMS_UPDATED } from './data/terms.js';
import './styles.css';

// The admin moved to its own app; old /admin links are sent there (vercel.json redirects too).
const ADMIN_URL = 'https://admin.yusufaiman.me';

const logo = '/logo.png';
const whatsappNumber = '601158955662';

const portfolioUrl = 'https://yusufaiman.me';

function getCardTags(product) {
  if (product.category === 'Cheat Sheets') return ['Malay', `${product.pages} pages`];
  if (product.category === 'Infographics') return product.tags || [];
  return [];
}

function Button({ children, href, variant = 'primary', onClick, type = 'button' }) {
  const className = `button button-${variant}`;
  if (href) return <a className={className} href={href}>{children}<Icon name="arrow" /></a>;
  return <button className={className} onClick={onClick} type={type}>{children}</button>;
}

function whatsappHref(serviceName = 'a digital project') {
  const message = `Hi, I am interested in ${serviceName}. I would like to discuss my project requirements and get more information.`;
  return `https://wa.me/${whatsappNumber}?text=${encodeURIComponent(message)}`;
}

function WhatsAppButton({ children = 'Discuss your project', serviceName, variant = 'primary', item }) {
  return <a className={`button button-${variant}`} href={whatsappHref(serviceName)} target="_blank" rel="noopener noreferrer" onClick={() => track('enquiry_click', item ? 'service' : null, item || { title: serviceName })}>{children}<Icon name="arrow" /></a>;
}

// Service categories live in Supabase (service_divisions), read through the catalog store.
const findDivision = id => getCatalog().divisions.find(entry => entry.id === id);

function servicePath(item) {
  return `/services/${findDivision(item.division)?.slug || item.division}/${item.slug}`;
}

const coursePath = course => `/courses/${course.slug}`;
const appPath = app => `/apps/${app.slug}`;

// Share: the phone's own share sheet where there is one, otherwise a small dialog with the link and common apps.
const absoluteUrl = path => new URL(path, window.location.origin).href;
function requestShare(title, path) {
  const url = absoluteUrl(path);
  if (navigator.share && window.matchMedia('(pointer: coarse)').matches) {
    navigator.share({ title, url }).catch(() => {});
    return;
  }
  window.dispatchEvent(new CustomEvent('share-request', { detail: { title, url } }));
}

function ShareButton({ title, path, className = '', label = false }) {
  return <button className={`share-button ${label ? 'has-label' : ''} ${className}`} type="button" onClick={() => requestShare(title, path)} aria-label={`Share ${title}`} title="Share"><Icon name="share" />{label && <span>Share</span>}</button>;
}

function ShareDialog() {
  const [item, setItem] = useState(null);
  const [copied, setCopied] = useState(false);
  const closeRef = useRef(null);
  useEffect(() => {
    const open = event => { setItem(event.detail); setCopied(false); };
    window.addEventListener('share-request', open);
    return () => window.removeEventListener('share-request', open);
  }, []);
  useEffect(() => {
    if (!item) return undefined;
    const opener = document.activeElement;
    const onKey = event => { if (event.key === 'Escape') setItem(null); };
    document.addEventListener('keydown', onKey);
    closeRef.current?.focus();
    return () => { document.removeEventListener('keydown', onKey); opener?.focus?.(); };
  }, [item]);
  if (!item) return null;
  const url = encodeURIComponent(item.url);
  const text = encodeURIComponent(item.title);
  const targets = [
    ['WhatsApp', `https://wa.me/?text=${text}%20${url}`],
    ['Telegram', `https://t.me/share/url?url=${url}&text=${text}`],
    ['Facebook', `https://www.facebook.com/sharer/sharer.php?u=${url}`],
    ['X', `https://x.com/intent/post?url=${url}&text=${text}`],
    ['LinkedIn', `https://www.linkedin.com/sharing/share-offsite/?url=${url}`],
    ['Email', `mailto:?subject=${text}&body=${url}`],
  ];
  const copy = async () => {
    try { await navigator.clipboard.writeText(item.url); }
    catch { const field = document.getElementById('share-url'); field?.select(); document.execCommand?.('copy'); }
    setCopied(true);
    window.setTimeout(() => setCopied(false), 2000);
  };
  return <div className="share-backdrop" role="presentation" onMouseDown={event => { if (event.target === event.currentTarget) setItem(null); }}>
    <section className="share-dialog" role="dialog" aria-modal="true" aria-labelledby="share-title">
      <div className="share-head"><div><span className="eyebrow">Share</span><h2 id="share-title">{item.title}</h2></div><button ref={closeRef} className="share-close" type="button" onClick={() => setItem(null)} aria-label="Close"><Icon name="close" /></button></div>
      <div className="share-link"><Icon name="link" /><input id="share-url" value={item.url} readOnly onFocus={event => event.target.select()} aria-label="Link" /><button className="button button-primary" type="button" onClick={copy}>{copied ? <>Copied <Icon name="check" /></> : <>Copy link</>}</button></div>
      <div className="share-targets">{targets.map(([name, href]) => <a key={name} href={href} target="_blank" rel="noopener noreferrer">{name}</a>)}</div>
      <span className="sr-only" aria-live="polite">{copied ? 'Link copied' : ''}</span>
    </section>
  </div>;
}

// Every screen size: past the top the header hides while scrolling down and returns on the way up.
// On small screens it also drops to one row ('compact'); see the header block in styles.css.
function useMobileHeader(menuOpen, searchOpen, headerRef) {
  const [mode, setMode] = useState('full');
  useEffect(() => {
    let lastY = window.scrollY;
    let frame = 0;
    const update = () => {
      frame = 0;
      const y = Math.max(0, window.scrollY);
      const delta = y - lastY;
      // Typing in the search pins it; a link that keeps focus after a click does not.
      const typing = document.activeElement instanceof HTMLInputElement && headerRef.current?.contains(document.activeElement);
      const busy = menuOpen || searchOpen || typing;
      setMode(current => {
        if (y < 60) return 'full';
        if (busy) return 'compact';
        if (delta > 6 && y > 140) return 'hidden';
        if (delta < -6) return 'compact';
        return current === 'full' ? 'compact' : current;
      });
      if (Math.abs(delta) > 6 || y < 60) lastY = y;
    };
    const onScroll = () => { if (!frame) frame = window.requestAnimationFrame(update); };
    update();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => { window.removeEventListener('scroll', onScroll); if (frame) window.cancelAnimationFrame(frame); };
  }, [menuOpen, searchOpen, headerRef]);
  useEffect(() => {
    if (mode === 'full') delete document.documentElement.dataset.header;
    else document.documentElement.dataset.header = mode;
  }, [mode]);
  useEffect(() => () => { delete document.documentElement.dataset.header; }, []);
  return mode;
}

// Everything lives on the home page now, so the header only needs search, Portfolio and the theme switch.
function Header() {
  const [searchOpen, setSearchOpen] = useState(false);
  const headerRef = useRef(null);
  const mode = useMobileHeader(false, searchOpen, headerRef);
  useEffect(() => { if (mode === 'full') setSearchOpen(false); }, [mode]);
  useEffect(() => {
    if (!searchOpen) return undefined;
    headerRef.current?.querySelector('.header-search input')?.focus();
    const onDown = event => { if (!headerRef.current?.contains(event.target)) setSearchOpen(false); };
    document.addEventListener('pointerdown', onDown);
    return () => document.removeEventListener('pointerdown', onDown);
  }, [searchOpen]);
  return <header className={`site-header ${searchOpen ? 'search-open' : ''}`} ref={headerRef}>
    <div className="container header-inner">
      <a href="/" className="brand" aria-label="Yusuf Aiman home"><img src={logo} alt="Yusuf Aiman" /><span><strong>yusufaimxn</strong><small>Technology, Made Understandable.</small></span></a>
      <HeaderSearch />
      <div className="header-actions"><button className="header-search-toggle" type="button" onClick={() => setSearchOpen(!searchOpen)} aria-label={searchOpen ? 'Close search' : 'Search'} aria-expanded={searchOpen}><Icon name={searchOpen ? 'close' : 'search'} /></button><a className="header-portfolio" href={portfolioUrl} target="_blank" rel="noopener noreferrer">Portfolio <Icon name="external" /><span className="sr-only">(opens in a new tab)</span></a><ThemeToggle /></div>
    </div>
  </header>;
}

function Footer() {
  return <footer className="footer"><div className="container footer-grid">
    <div><a className="brand footer-brand" href="/"><img src={logo} alt="Yusuf Aiman" /><span><strong>yusufaimxn</strong><small>Technology, Made Understandable.</small></span></a><p className="footer-copy">Making technology clearer, more practical and closer to everyday life.</p></div>
    <div><h4>Explore</h4><a href="/resources">Resources</a><a href="/courses">Courses</a><a href="/apps">Apps</a><a href="/services">Services</a></div>
    <div><h4>Help</h4><a href="/faq">FAQ</a><a href="/contact">Contact</a><a href={portfolioUrl} target="_blank" rel="noopener noreferrer">Portfolio ↗</a></div>
    <div className="footer-note"><span className="eyebrow">Stay curious</span><h3>Technology becomes easier to understand when we break it down clearly.</h3><a href="/resources" className="text-link">Explore the hub <Icon name="arrow" /></a></div>
  </div><div className="container footer-bottom"><span>© {new Date().getFullYear()} Yusuf Aiman. All rights reserved.</span><span><a href="/privacy-policy">Privacy</a><a href="/terms">Terms</a></span></div></footer>;
}

// Keeps the head in step with the page: title, description, canonical and the share tags.
// scripts/prerender.mjs writes the same tags into each route's HTML at build time, for crawlers and link previews.
const DEFAULT_DESCRIPTION = PAGE_SEO.resources.description;
function setMeta(selector, attr, name, content) {
  let el = document.head.querySelector(selector);
  if (!el) { el = document.createElement('meta'); el.setAttribute(attr, name); document.head.appendChild(el); }
  el.setAttribute('content', content);
}
// Same rule as clip() in scripts/prerender.mjs: at most 160 characters, cut at a word.
function clipDescription(text) {
  const clean = String(text).replace(/\s+/g, ' ').trim();
  if (clean.length <= 160) return clean;
  const cut = clean.slice(0, 159);
  return `${cut.slice(0, cut.lastIndexOf(' ') > 80 ? cut.lastIndexOf(' ') : cut.length).replace(/[,.;:\s]+$/, '')}…`;
}
function setHead(title, rawDescription = DEFAULT_DESCRIPTION, noindex = false) {
  const description = clipDescription(rawDescription);
  setMeta('meta[name="robots"]', 'name', 'robots', noindex ? 'noindex, follow' : 'index, follow, max-image-preview:large');
  const full = title.includes('|') ? title : `${title} | Yusuf Aiman Hub`;
  const url = SITE_URL + (window.location.pathname.replace(/\/+$/, '') || '/');
  document.title = full;
  setMeta('meta[name="description"]', 'name', 'description', description);
  setMeta('meta[property="og:title"]', 'property', 'og:title', full);
  setMeta('meta[property="og:description"]', 'property', 'og:description', description);
  setMeta('meta[property="og:url"]', 'property', 'og:url', url);
  let link = document.head.querySelector('link[rel="canonical"]');
  if (!link) { link = document.createElement('link'); link.rel = 'canonical'; document.head.appendChild(link); }
  link.href = url;
  trackPageView();
}

function PageShell({ children, title, description, noindex = false }) {
  useEffect(() => {
    // A loading screen keeps the head the prerendered HTML already set.
    if (title !== 'Loading') setHead(title, description || DEFAULT_DESCRIPTION, noindex);
    window.scrollTo({ top: 0, behavior: 'instant' });
  }, [title, description, noindex]);
  return <><Header /><main>{children}</main><Footer /><ShareDialog /><ResourceDownloadModal /></>;
}

function SectionHeading({ eyebrow, title, text, action }) {
  return <div className="section-heading"><div><span className="eyebrow">{eyebrow}</span><h2>{title}</h2>{text && <p>{text}</p>}</div>{action}</div>;
}

function ProductVisual({ product, large = false }) {
  if (product.coverImage) return <div className={`product-visual product-cover-image ${large ? 'large' : ''}`}><img src={product.coverImage} alt={`${product.title} cover`} loading="lazy" decoding="async" /></div>;
  return <div className={`product-visual tone-${product.tone} ${large ? 'large' : ''}`}><div className="visual-top"><span>{product.category}</span><span>{product.mark}</span></div><div className="visual-mark">{product.mark}</div><div className="visual-lines"><i/><i/><i/></div><div className="visual-caption">YUSUF AIMAN / VISUAL LEARNING</div></div>;
}

// Free downloads open a small box first: leave an email to get new resources (optional), or just download.
// The address goes to the portfolio's /api/newsletter, the same list as the blog (double opt-in: the reader
// confirms by email). Once someone subscribes here, later downloads start straight away.
const NEWSLETTER_API = `${(import.meta.env.VITE_PORTFOLIO_URL || 'https://www.yusufaiman.me').replace(/\/$/, '')}/api/newsletter`;
const SUBSCRIBED_KEY = 'ya-newsletter';
const isSubscribed = () => { try { return localStorage.getItem(SUBSCRIBED_KEY) === 'subscribed'; } catch { return false; } };

function startDownload(resource, itemType) {
  const fileType = resource.fileType || 'pdf';
  const a = Object.assign(document.createElement('a'), { href: resource.fileUrl, download: resource.downloadName || `${resource.slug}.${fileType}`, rel: 'noopener' });
  document.body.append(a); a.click(); a.remove();
  track('download', itemType, resource);
}

function openResourceDownload(resource, itemType) {
  if (isSubscribed()) { startDownload(resource, itemType); return; }
  window.dispatchEvent(new CustomEvent('resource-download-request', { detail: { resource, itemType } }));
}

function CardTags({ product, className = '' }) {
  const tags = getCardTags(product);
  if (!tags.length) return null;
  const visibleTags = tags.slice(0, 2);
  const hiddenCount = tags.length - visibleTags.length;
  return <div className={`card-tags ${className}`} aria-label="Product tags">{visibleTags.map(tag => <span className="card-tag" key={tag}>{tag}</span>)}{hiddenCount > 0 && <span className="card-tag card-tag-more">+{hiddenCount}</span>}</div>;
}


function ProductAction({ product, variant = 'primary' }) {
  const itemType = product.level !== undefined ? 'course' : 'resource';
  if (getPricing(product).kind === 'paid') {
    const href = product.buyUrl || whatsappHref(product.title);
    return <a className={`button button-${variant}`} href={href} target="_blank" rel="noopener noreferrer" onClick={() => track('buy_click', itemType, product)}>Buy now <Icon name="arrow" /></a>;
  }
  if (product.fileUrl) {
    const fileType = product.fileType || 'pdf';
    const downloadName = product.downloadName || `${product.slug}.${fileType}`;
    // A real link (works without JavaScript and for "save link as"); a click opens the download box instead.
    return <a className={`button button-${variant}`} href={product.fileUrl} download={downloadName} onClick={event => { if (event.metaKey || event.ctrlKey || event.shiftKey) { track('download', itemType, product); return; } event.preventDefault(); openResourceDownload(product, itemType); }}>Download <Icon name="arrow" /></a>;
  }
  return <Button href="/contact" variant={variant}><span className="label-long">Register interest</span><span className="label-short">Notify me</span></Button>;
}

function ResourceDownloadModal() {
  const [request, setRequest] = useState(null); // { resource, itemType }
  const [email, setEmail] = useState('');
  const [status, setStatus] = useState('default'); // default | loading | subscribed | downloaded
  const [error, setError] = useState('');
  const inputRef = useRef(null);

  useEffect(() => {
    const handleRequest = event => { setRequest(event.detail); setEmail(''); setStatus('default'); setError(''); };
    window.addEventListener('resource-download-request', handleRequest);
    return () => window.removeEventListener('resource-download-request', handleRequest);
  }, []);

  useEffect(() => {
    if (!request) return undefined;
    const previousOverflow = document.body.style.overflow;
    const closeOnEscape = event => { if (event.key === 'Escape' && status !== 'loading') setRequest(null); };
    document.body.style.overflow = 'hidden';
    document.addEventListener('keydown', closeOnEscape);
    const focus = window.setTimeout(() => inputRef.current?.focus(), 60);
    return () => { document.body.style.overflow = previousOverflow; document.removeEventListener('keydown', closeOnEscape); window.clearTimeout(focus); };
  }, [request, status]);

  if (!request) return null;
  const { resource, itemType } = request;
  const close = () => { if (status !== 'loading') setRequest(null); };
  const justDownload = () => { startDownload(resource, itemType); setStatus('downloaded'); };

  const subscribe = async event => {
    event.preventDefault();
    const value = email.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) { setError('Please enter a valid email address.'); inputRef.current?.focus(); return; }
    setError('');
    setStatus('loading');
    try {
      const response = await fetch(NEWSLETTER_API, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'subscribe', email: value, lang: 'en', source: `hub:${window.location.pathname}`, website: new FormData(event.currentTarget).get('website') || '' }),
      });
      const result = await response.json().catch(() => ({ ok: false }));
      if (!result.ok) throw new Error(result.error === 'email' ? 'Please enter a valid email address.' : result.error === 'busy' ? 'Too many sign-ups right now. Your download still works below.' : 'We could not sign you up just now. Your download still works below.');
      try { localStorage.setItem(SUBSCRIBED_KEY, 'subscribed'); } catch { /* private mode */ }
      track('newsletter_signup', itemType, resource);
      startDownload(resource, itemType);
      setStatus('subscribed');
    } catch (err) {
      setStatus('default');
      setError(err.message);
    }
  };

  const done = status === 'subscribed' || status === 'downloaded';
  return <div className="resource-modal-backdrop" role="presentation" onMouseDown={event => { if (event.target === event.currentTarget) close(); }}>
    <section className="resource-modal" role="dialog" aria-modal="true" aria-labelledby="resource-modal-title" aria-describedby="resource-modal-description">
      <button className="resource-modal-close" type="button" onClick={close} disabled={status === 'loading'} aria-label="Close download dialog"><Icon name="close" /></button>
      <div className="resource-modal-content">
        <span className="eyebrow">Free download</span>
        {done ? <>
          <h2 id="resource-modal-title">{status === 'subscribed' ? 'Downloading. Check your inbox.' : 'Your download has started.'}</h2>
          <p id="resource-modal-description">{status === 'subscribed'
            ? 'I sent you a link to confirm your subscription. It may take a minute, and sometimes lands in spam or promotions.'
            : 'If it did not start, use the button below.'}</p>
          <a className="button button-primary resource-modal-download" href={resource.fileUrl} download={resource.downloadName || `${resource.slug}.${resource.fileType || 'pdf'}`} onClick={() => track('download', itemType, resource)}>Download again <Icon name="arrow" /></a>
          <button className="resource-modal-skip" type="button" onClick={close}>Close</button>
        </> : <>
          <h2 id="resource-modal-title">Get new resources like this one.</h2>
          <p id="resource-modal-description">Leave your email and I'll send you the next free guide when it's out. One short email at a time, no spam. It's optional.</p>
          <div className="resource-modal-resource"><div className="resource-modal-thumb"><ProductVisual product={resource} /></div><div><strong>{resource.title}</strong><span>{resource.category}</span>{resource.description && <p>{resource.description}</p>}</div></div>
          <form className="resource-modal-form" onSubmit={subscribe} noValidate>
            <label htmlFor="resource-email">Email address</label>
            <input ref={inputRef} id="resource-email" type="email" name="email" value={email} onChange={event => { setEmail(event.target.value); setError(''); }} placeholder="you@example.com" autoComplete="email" inputMode="email" maxLength={254} disabled={status === 'loading'} aria-invalid={Boolean(error)} aria-describedby={error ? 'resource-modal-error' : 'resource-modal-fine'} />
            <input className="resource-modal-trap" type="text" name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" />
            {error && <p className="resource-modal-error" id="resource-modal-error" role="alert">{error}</p>}
            <button className="button button-primary resource-modal-submit" type="submit" disabled={status === 'loading'}>{status === 'loading' ? 'Subscribing…' : 'Subscribe & download'} {status !== 'loading' && <Icon name="arrow" />}</button>
          </form>
          <button className="resource-modal-skip" type="button" onClick={justDownload} disabled={status === 'loading'}>No thanks, just download</button>
          <small className="resource-modal-note" id="resource-modal-fine">You'll get an email to confirm. Unsubscribe any time with one click. See the <a href="/privacy-policy">Privacy Policy</a>.</small>
        </>}
      </div>
    </section>
  </div>;
}

const isAppAvailable = application => Boolean(application.status === 'available' && application.downloadUrl);

function AppAction({ application }) {
  if (!isAppAvailable(application)) return <button className="button button-app-disabled" type="button" disabled aria-disabled="true">Coming Soon <Icon name="arrow" /></button>;
  const isFile = /\.(apk|exe|msi|dmg|zip|pkg|appimage|deb)(\?|$)/i.test(application.downloadUrl);
  if (isFile) return <a className="button button-primary" href={application.downloadUrl} download onClick={() => track('download', 'app', application)}>Download <Icon name="arrow" /></a>;
  return <a className="button button-primary" href={application.downloadUrl} target="_blank" rel="noopener noreferrer" onClick={() => track('app_open', 'app', application)}>Open app <Icon name="arrow" /></a>;
}

// Every card in the hub shares one shape: media, title, two lines of text, a tag row, then status and a full-width action with share.
function CardFoot({ status, action, share }) {
  return <div className="sf-card-foot"><div className="sf-card-status">{status}</div><div className="sf-card-actions">{action}{share}</div></div>;
}

function ApplicationCard({ application, index = 0 }) {
  const href = appPath(application);
  const available = isAppAvailable(application);
  return <motion.article className="sf-card app-card" initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.35, delay: Math.min(index, 8) * 0.03 }}>
    <a className="sf-card-media app-card-media" href={href} tabIndex={-1} aria-hidden="true">
      <span className="application-logo-frame"><img src={application.logo} alt="" loading="lazy" decoding="async" /></span>
      <span className="sf-badge">{application.category}</span>{application.featured && <span className="sf-flag">Featured</span>}
    </a>
    <div className="sf-card-body">
      <h3><a href={href}>{application.name}</a></h3>
      <p>{application.description}</p>
      <div className="sf-tags"><span>Omni</span></div>
    </div>
    <CardFoot status={<span className={`sf-price ${available ? 'is-free' : 'is-soon'}`}>{available ? 'Available' : 'Coming soon'}</span>} action={<AppAction application={application} />} share={<ShareButton title={application.name} path={href} />} />
  </motion.article>;
}


const currentPath = () => window.location.pathname.replace(/\/$/, '') || '/';

const searchStore = { q: new URLSearchParams(window.location.search).get('q') || '', subs: new Set() };
const subscribeSearch = fn => { searchStore.subs.add(fn); return () => searchStore.subs.delete(fn); };
function setSearch(q) { searchStore.q = q; searchStore.subs.forEach(fn => fn()); }
function useSearch() { return [useSyncExternalStore(subscribeSearch, () => searchStore.q), setSearch]; }

function matchesText(text, query) {
  const tokens = query.toLowerCase().split(/\s+/).filter(Boolean);
  if (!tokens.length) return true;
  const haystack = text.toLowerCase();
  return tokens.every(token => haystack.includes(token));
}
const matchesQuery = (product, query) => matchesText(`${product.title} ${product.description} ${product.type} ${product.category} ${(product.tags || []).join(' ')}`, query);
const matchesApp = (app, query) => matchesText(`${app.name} ${app.description} ${app.category}`, query);
const matchesCourse = (course, query) => matchesText(`${course.title} ${course.description} ${course.level} ${course.topics.join(' ')}`, query);
const matchesService = (item, query) => matchesText(`${item.code} ${item.name} ${item.shortDescription} ${item.overview} ${item.capabilities.join(' ')}`, query);

// One search across everything the hub offers. Used by the header dropdown and the /search page.
function searchAll(query, { products, courses, apps, services }) {
  if (!query.trim()) return { resources: [], apps: [], courses: [], services: [], total: 0 };
  const results = {
    resources: products.filter(p => matchesQuery(p, query)),
    apps: apps.filter(a => matchesApp(a, query)),
    courses: courses.filter(c => matchesCourse(c, query)),
    services: services.filter(s => matchesService(s, query)),
  };
  results.total = results.resources.length + results.apps.length + results.courses.length + results.services.length;
  return results;
}
const searchHref = query => `/search${query.trim() ? `?q=${encodeURIComponent(query.trim())}` : ''}`;

function SuggestGroup({ label, count, children }) {
  if (!count) return null;
  return <div className="suggest-group"><div className="suggest-label"><span>{label}</span><small>{count}</small></div>{children}</div>;
}

function HeaderSearch() {
  const [query, setQuery] = useSearch();
  const [focused, setFocused] = useState(false);
  const inputRef = useRef(null);
  const catalog = useCatalog();
  const results = useMemo(() => searchAll(query, catalog), [query, catalog]);

  useEffect(() => {
    const onKey = event => {
      const tag = document.activeElement?.tagName || '';
      if (event.key === '/' && !/INPUT|TEXTAREA|SELECT/.test(tag) && !event.metaKey && !event.ctrlKey) { event.preventDefault(); inputRef.current?.focus(); }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, []);

  const submit = event => {
    event.preventDefault();
    if (!query.trim()) return;
    setFocused(false);
    inputRef.current?.blur();
    if (currentPath() !== '/search') window.location.href = searchHref(query);
  };

  return <form className={`header-search ${focused ? 'is-focused' : ''}`} role="search" onSubmit={submit}>
    <Icon name="search" />
    <input ref={inputRef} type="search" value={query} onChange={event => setQuery(event.target.value)} onFocus={() => setFocused(true)} onBlur={() => setFocused(false)} onKeyDown={event => { if (event.key === 'Escape') { setFocused(false); event.currentTarget.blur(); } }} placeholder="Search resources, apps, courses, services…" aria-label="Search the hub" autoComplete="off" />
    {query ? <button className="search-clear" type="button" onMouseDown={event => event.preventDefault()} onClick={() => { setQuery(''); inputRef.current?.focus(); }} aria-label="Clear search"><Icon name="close" /></button> : <kbd aria-hidden="true">/</kbd>}
    {focused && query.trim() && currentPath() !== '/search' && <div className="search-suggest" role="listbox" onMouseDown={event => event.preventDefault()}>
      {results.total ? <>
        <SuggestGroup label="Resources" count={results.resources.length}>{results.resources.slice(0, 3).map(item => <a className="suggest-item" role="option" href={`/resources/${item.slug}`} key={item.slug}><span className="suggest-thumb"><ProductVisual product={item} /></span><span className="suggest-text"><strong>{item.title}</strong><small>{item.category} · {getPricing(item).label}</small></span></a>)}</SuggestGroup>
        <SuggestGroup label="Apps" count={results.apps.length}>{results.apps.slice(0, 3).map(app => <a className="suggest-item" role="option" href={appPath(app)} key={app.id}><span className="suggest-thumb suggest-logo"><img src={app.logo} alt="" /></span><span className="suggest-text"><strong>{app.name}</strong><small>{app.category}</small></span></a>)}</SuggestGroup>
        <SuggestGroup label="Courses" count={results.courses.length}>{results.courses.slice(0, 2).map(course => <a className="suggest-item" role="option" href={coursePath(course)} key={course.slug || course.title}><span className="suggest-thumb suggest-glyph"><Icon name="book" /></span><span className="suggest-text"><strong>{course.title}</strong><small>{course.level} · {getPricing(course).label}</small></span></a>)}</SuggestGroup>
        <SuggestGroup label="Services" count={results.services.length}>{results.services.slice(0, 3).map(item => <a className="suggest-item" role="option" href={servicePath(item)} key={item.code}><span className="suggest-thumb suggest-glyph"><b>{item.code}</b></span><span className="suggest-text"><strong>{item.name}</strong><small>Service</small></span></a>)}</SuggestGroup>
        <button className="suggest-all" type="submit">See all {results.total} {results.total === 1 ? 'result' : 'results'} <Icon name="arrow" /></button>
      </> : <p className="suggest-empty">Nothing matches “{query.trim()}”.</p>}
    </div>}
  </form>;
}

function StoreHero({ eyebrow, title, text, stats }) {
  return <section className="sf-hero"><div className="container sf-hero-inner">
    <div><span className="eyebrow">{eyebrow}</span><h1>{title}</h1>{text && <p>{text}</p>}</div>
    {stats && <ul className="sf-stats" aria-label="At a glance">{stats.map(([value, label, onClick, active]) => <li key={label}>{onClick ? <button type="button" className={active ? 'is-active' : ''} aria-pressed={Boolean(active)} onClick={onClick}><strong>{value}</strong><span>{label}</span></button> : <><strong>{value}</strong><span>{label}</span></>}</li>)}</ul>}
  </div></section>;
}

// Compact dropdown: a labelled pill on desktop, a round icon button on mobile. Custom menu, so it stays on-theme.
// Grid or list view of the catalogue. The choice is kept in this browser.
const VIEW_KEY = 'hub-catalog-view';
function useCatalogView() {
  const [view, setViewState] = useState(() => { try { return localStorage.getItem(VIEW_KEY) === 'list' ? 'list' : 'grid'; } catch { return 'grid'; } });
  const setView = next => { setViewState(next); try { localStorage.setItem(VIEW_KEY, next); } catch { /* private mode */ } };
  return [view, setView];
}

function ViewToggle({ value, onChange }) {
  return <div className="sf-view" role="group" aria-label="View">
    {[['grid', 'Grid view'], ['list', 'List view']].map(([v, label]) => <button key={v} type="button" aria-pressed={value === v} aria-label={label} title={label} onClick={() => onChange(v)}><Icon name={v} /></button>)}
  </div>;
}

function ControlSelect({ icon, label, value, defaultValue, onChange, options }) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef(null);
  const listRef = useRef(null);
  const current = options.find(([v]) => v === value) || options[0];
  useEffect(() => {
    if (!open) return undefined;
    const onDown = event => { if (!rootRef.current?.contains(event.target)) setOpen(false); };
    const onKey = event => { if (event.key === 'Escape') { setOpen(false); rootRef.current?.querySelector('.sf-sort-trigger')?.focus(); } };
    document.addEventListener('pointerdown', onDown);
    document.addEventListener('keydown', onKey);
    listRef.current?.querySelector('[aria-selected="true"]')?.focus();
    return () => { document.removeEventListener('pointerdown', onDown); document.removeEventListener('keydown', onKey); };
  }, [open]);
  const choose = v => { onChange(v); setOpen(false); rootRef.current?.querySelector('.sf-sort-trigger')?.focus(); };
  const onListKey = event => {
    if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
    event.preventDefault();
    const items = [...listRef.current.querySelectorAll('button')];
    const i = items.indexOf(document.activeElement);
    items[(i + (event.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length]?.focus();
  };
  return <div className={`sf-sort ${value !== defaultValue ? 'is-set' : ''} ${open ? 'is-open' : ''}`} ref={rootRef}>
    <button className="sf-sort-trigger" type="button" onClick={() => setOpen(!open)} aria-haspopup="listbox" aria-expanded={open} aria-label={`${label}: ${current[1]}`} title={label}>
      <span className="sf-sort-label">{label}</span><span className="sf-sort-value">{current[1]}</span><Icon name="chevron" /><span className="sf-sort-icon"><Icon name={icon} /></span>
    </button>
    {open && <div className="sf-menu" role="listbox" aria-label={label} ref={listRef} onKeyDown={onListKey}>
      <div className="sf-menu-head">{label}</div>
      {options.map(([v, text, count]) => <button key={v} type="button" role="option" aria-selected={v === value} className={v === value ? 'is-active' : ''} onClick={() => choose(v)}><span>{text}</span><span className="sf-menu-end">{count != null && <small>{count}</small>}{v === value && <Icon name="check" />}</span></button>)}
    </div>}
  </div>;
}

function FilterTabs({ label, items, active, onChange, countFor, allLabel = 'All', labelFor = item => item, className = '' }) {
  return <div className={`sf-tabs ${className}`} role="tablist" aria-label={label}>{items.map(item => <button key={item} type="button" role="tab" aria-selected={active === item} className={active === item ? 'active' : ''} onClick={() => onChange(item)}>{item === 'All' ? allLabel : labelFor(item)}<small>{countFor(item)}</small></button>)}</div>;
}

function StoreCard({ product, index }) {
  const pricing = getPricing(product);
  const tags = getCardTags(product).slice(0, 2);
  const href = `/resources/${product.slug}`;
  return <motion.article className="sf-card" initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.35, delay: Math.min(index, 8) * 0.03 }}>
    <a className="sf-card-media" href={href} tabIndex={-1} aria-hidden="true"><ProductVisual product={product} /><span className="sf-badge">{product.category}</span>{product.featured && <span className="sf-flag">Featured</span>}</a>
    <div className="sf-card-body">
      <h3><a href={href}>{product.title}</a></h3>
      <p>{product.description}</p>
      <div className="sf-tags">{tags.map(tag => <span key={tag}>{tag}</span>)}</div>
    </div>
    <CardFoot status={<span className={`sf-price is-${pricing.kind}`}>{pricing.label}</span>} action={<ProductAction product={product} />} share={<ShareButton title={product.title} path={href} />} />
  </motion.article>;
}


// Course card: same storefront card as resources and services.
function CourseCard({ course, index = 0 }) {
  const pricing = getPricing(course);
  const number = String((course.sortOrder ? Math.round(course.sortOrder / 10) : index + 1)).padStart(2, '0');
  const href = coursePath(course);
  return <motion.article className="sf-card svc-card course-card" initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.35, delay: Math.min(index, 8) * 0.03 }}>
    <a className={`svc-card-media ${course.coverImage ? 'has-cover' : ''}`} href={href} tabIndex={-1} aria-hidden="true">
      {course.coverImage ? <img src={course.coverImage} alt="" loading="lazy" decoding="async" /> : <span className="svc-code">{number}</span>}
      <span className="sf-badge">{course.level}</span>{course.featured && <span className="sf-flag">Featured</span>}
    </a>
    <div className="sf-card-body">
      <h3><a href={href}>{course.title}</a></h3>
      <p>{course.description}</p>
      <div className="sf-tags">{course.topics.slice(0, 2).map(topic => <span key={topic}>{topic}</span>)}</div>
    </div>
    <CardFoot status={<span className={`sf-price is-${pricing.kind}`}>{pricing.label}</span>} action={<ProductAction product={course} />} share={<ShareButton title={course.title} path={href} />} />
  </motion.article>;
}







// ---------- Home: one page, four sections ----------
const HUB_TABS = ['resources', 'courses', 'apps', 'services'];
const HUB_LABEL = { resources: 'Resources', courses: 'Courses', apps: 'Apps', services: 'Services' };
const SERVICE_ALIASES = { web: 'website-development', desktop: 'desktop-software', mobile: 'mobile-applications' };
const tabFromPath = path => { const first = path.split('/').filter(Boolean)[0]; return HUB_TABS.includes(first) ? first : 'resources'; };
function divisionFromPath(path, divisions) {
  const [first, slug] = path.split('/').filter(Boolean);
  if (first !== 'services' || !slug) return 'All';
  return divisions.find(d => d.slug === (SERVICE_ALIASES[slug] || slug))?.id || 'All';
}
const LEVEL_ORDER = ['Beginner', 'Intermediate', 'Advanced'];
const priceValue = item => { const kind = getPricing(item).kind; return kind === 'paid' ? item.price : kind === 'free' ? 0 : Infinity; };
const nameOf = item => item.title || item.name || '';

function sortItems(list, sort) {
  if (sort === 'az') return [...list].sort((a, b) => nameOf(a).localeCompare(nameOf(b)));
  if (sort === 'price-asc') return [...list].sort((a, b) => priceValue(a) - priceValue(b));
  if (sort === 'price-desc') return [...list].sort((a, b) => priceValue(b) - priceValue(a));
  if (sort === 'featured') return [...list].sort((a, b) => Number(Boolean(b.featured)) - Number(Boolean(a.featured)));
  return list;
}

function Home({ initialTab, initialDivision = 'All' }) {
  const [query, setQuery] = useSearch();
  const { products, courses, apps, services, divisions } = useCatalog();
  const [tab, setTabState] = useState(() => initialTab || (window.location.hash === '#courses' ? 'courses' : tabFromPath(currentPath())));
  const [filters, setFilters] = useState({ resources: 'All', courses: 'All', apps: 'All', services: initialDivision });
  const [sorts, setSorts] = useState({ resources: 'featured', courses: 'featured', apps: 'default', services: 'default' });
  const [price, setPrice] = useState('all');
  const [view, setView] = useCatalogView();
  const catalogRef = useRef(null);

  const sections = useMemo(() => {
    const paid = list => list.some(item => getPricing(item).kind === 'paid');
    const priceSorts = list => (paid(list) ? [['price-asc', 'Price: low to high'], ['price-desc', 'Price: high to low']] : []);
    return {
      resources: { items: products, catOf: p => p.category, match: matchesQuery, filterLabel: 'Category', noun: ['resource', 'resources'], cats: [...new Set(products.map(p => p.category))], labelOf: c => c, hasPaid: paid(products), defaultSort: 'featured', sortOptions: [['featured', 'Featured first'], ['az', 'A – Z'], ...priceSorts(products)] },
      courses: { items: courses, catOf: c => c.level, match: matchesCourse, filterLabel: 'Level', noun: ['course', 'courses'], cats: [...new Set(courses.map(c => c.level))].sort((a, b) => (LEVEL_ORDER.indexOf(a) + 1 || 99) - (LEVEL_ORDER.indexOf(b) + 1 || 99)), labelOf: c => c, defaultSort: 'featured', sortOptions: [['featured', 'Recommended'], ['az', 'A – Z'], ...priceSorts(courses)] },
      apps: { items: apps, catOf: a => a.category, match: matchesApp, filterLabel: 'Category', noun: ['app', 'apps'], cats: [...new Set(apps.map(a => a.category))], labelOf: c => c, defaultSort: 'default', sortOptions: [['default', 'Recommended'], ['az', 'A – Z']] },
      services: { items: services, catOf: s => s.division, match: matchesService, filterLabel: 'Category', noun: ['service', 'services'], cats: divisions.map(d => d.id), labelOf: divisionLabel, defaultSort: 'default', sortOptions: [['default', 'Recommended'], ['az', 'A – Z']] },
    };
  }, [products, courses, apps, services, divisions]);

  const urlFor = (t, f) => {
    if (t === 'services' && f.services !== 'All') { const slug = divisions.find(d => d.id === f.services)?.slug; if (slug) return `/services/${slug}`; }
    return t === 'resources' ? '/' : `/${t}`;
  };
  const setTab = next => {
    if (next === tab) return;
    setTabState(next);
    window.history.pushState({}, '', urlFor(next, filters) + window.location.search);
    const el = catalogRef.current;
    if (el && el.getBoundingClientRect().top < 0) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };
  const setFilter = value => {
    const next = { ...filters, [tab]: value };
    setFilters(next);
    window.history.replaceState({}, '', urlFor(tab, next) + window.location.search);
  };

  useEffect(() => {
    const onPop = () => {
      const path = currentPath();
      setTabState(tabFromPath(path));
      if (tabFromPath(path) === 'services') setFilters(f => ({ ...f, services: divisionFromPath(path, getCatalog().divisions) }));
    };
    window.addEventListener('popstate', onPop);
    const path = currentPath();
    const hash = window.location.hash;
    if (path === '/resources' || hash === '#courses') window.history.replaceState({}, '', urlFor(tab, filters) + window.location.search);
    let timer;
    if (hash === '#catalog' || (searchStore.q && path === '/')) timer = window.setTimeout(() => catalogRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 60);
    return () => { window.removeEventListener('popstate', onPop); window.clearTimeout(timer); };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    // A service category (/services/<division>) gets its own title, the same one scripts/prerender.mjs writes.
    const division = tab === 'services' && filters.services !== 'All' ? findDivision(filters.services) : null;
    if (division) setHead(`${division.name} Services in Malaysia`, division.description || PAGE_SEO.services.description);
    else setHead(PAGE_SEO[tab].title, PAGE_SEO[tab].description);
  }, [tab, filters.services]);

  const sec = sections[tab];
  const filter = filters[tab];
  const sort = sorts[tab];
  const matching = sec.items.filter(item => sec.match(item, query) && (tab !== 'resources' || price === 'all' || getPricing(item).kind === price));
  const list = sortItems(matching.filter(item => filter === 'All' || sec.catOf(item) === filter), sort);
  const countFor = t => sections[t].items.filter(item => sections[t].match(item, query)).length;
  const hasFilters = Boolean(query.trim() || filter !== 'All' || (tab === 'resources' && price !== 'all'));
  const clearFilters = () => { setQuery(''); setFilter('All'); setPrice('all'); };
  const noun = list.length === 1 ? sec.noun[0] : sec.noun[1];

  const controls = <div className="sf-controls">
    <ControlSelect icon="grid" label={sec.filterLabel} value={filter} defaultValue="All" onChange={setFilter} options={[['All', `All ${sec.noun[1]}`, matching.length], ...sec.cats.map(c => [c, sec.labelOf(c), matching.filter(item => sec.catOf(item) === c).length])]} />
    {tab === 'resources' && sec.hasPaid && <ControlSelect icon="tag" label="Price" value={price} defaultValue="all" onChange={setPrice} options={[['all', 'Any price'], ['free', 'Free'], ['paid', 'Paid']]} />}
    <ControlSelect icon="sort" label="Sort" value={sort} defaultValue={sec.defaultSort} onChange={value => setSorts({ ...sorts, [tab]: value })} options={sec.sortOptions} />
    <ViewToggle value={view} onChange={setView} />
  </div>;

  const gridClass = `sf-grid${view === 'list' ? ' is-list' : ''}`;
  const grid = tab === 'apps'
    ? <div className={gridClass}>{list.map((app, i) => <ApplicationCard key={app.id} application={app} index={i} />)}</div>
    : <div className={gridClass}>{list.map((item, i) => tab === 'resources' ? <StoreCard key={item.slug} product={item} index={i} /> : tab === 'courses' ? <CourseCard key={item.slug || item.title} course={item} index={i} /> : <ServiceCard key={item.code} item={item} index={i} />)}</div>;

  return <PageShell title={PAGE_SEO.resources.title} description={PAGE_SEO.resources.description}>
    <div className="storefront-home">
      <StoreHero eyebrow="Yusuf Aiman Hub" title={<>Technology, <em>made simple.</em></>} text="Resources, courses, apps and services in one place." stats={HUB_TABS.map(t => [sections[t].items.length, HUB_LABEL[t], () => setTab(t), t === tab])} />
      <section id="catalog" className="sf-catalog" aria-label={`${HUB_LABEL[tab]} catalogue`} ref={catalogRef}>
        <div className="sf-bar"><div className="container sf-bar-inner">
          <FilterTabs className="hub-tabs" label="Sections" items={HUB_TABS} active={tab} onChange={setTab} countFor={countFor} labelFor={t => HUB_LABEL[t]} />
          <div className="hub-bar-controls">{controls}</div>
        </div></div>
        <div className="container sf-catalog-body">
          <div className="sf-results"><span>Showing <strong>{list.length}</strong> {noun}{query.trim() && <> for “<b>{query.trim()}</b>”</>}{filter !== 'All' && <> in {sec.labelOf(filter)}</>}</span>{hasFilters && <button className="clear-filters" type="button" onClick={clearFilters}>Clear <Icon name="close" /></button>}<div className="hub-inline-controls">{controls}</div></div>
          {list.length ? grid : <EmptyState text={`No ${sec.noun[1]} found.`} onClear={clearFilters} />}
        </div>
      </section>
      {tab === 'services' && <ServiceCTA serviceName="a digital project" />}
    </div>
  </PageShell>;
}

function PageIntro({ eyebrow, title, text, actions }) { return <section className="page-intro"><div className="container page-intro-inner"><span className="eyebrow">{eyebrow}</span><h1>{title}</h1><p>{text}</p>{actions && <div className="page-intro-actions">{actions}</div>}</div></section>; }
function EmptyState({ text, onClear }) { return <div className="empty-state"><Icon name="search" /><h3>{text}</h3><p>Try another keyword or clear your filters.</p>{onClear && <button className="empty-clear" type="button" onClick={onClear}>Clear filters <Icon name="close" /></button>}</div>; }

// An item's About section (Markdown from the admin) and FAQ. scripts/prerender.mjs writes the same HTML into the page
// for search engines (lib/content.js), so what Google indexes is what people read.
function ItemAbout({ item, eyebrow = 'About' }) {
  const catalog = useCatalog();
  const { html } = useMemo(() => renderContent(item.content, { resolve: catalogResolver(catalog) }), [item.content, catalog]);
  if (!html) return null;
  return <section className="section item-about-section"><div className="container item-about"><span className="eyebrow">{eyebrow}</span><div className="item-prose" dangerouslySetInnerHTML={{ __html: html }} /></div></section>;
}

function ItemFaq({ faqs }) {
  const list = faqList(faqs);
  if (!list.length) return null;
  return <section className="section item-faq-section"><div className="container">
    <SectionHeading eyebrow="FAQ" title="Questions people ask." />
    <div className="faq-list item-faq-list">{list.map((f, i) => <details className="faq-item item-faq" key={f.q} open={i === 0}>
      <summary><span>{String(i + 1).padStart(2, '0')}</span><b>{f.q}</b><Icon name="chevron" /></summary>
      <div className="faq-answer">{f.a.split(/\n\s*\n/).map((p, j) => <p key={j}>{p}</p>)}</div>
    </details>)}</div>
  </div></section>;
}

function ProductDetail({ product }) {
  const pricing = getPricing(product);
  const isAvailable = pricing.kind !== 'soon';
  const { products } = useCatalog();
  const related = products.filter(p => p.slug !== product.slug && p.category === product.category).slice(0, 3);
  const hasAbout = Boolean(product.content?.trim());
  return <PageShell title={resourceTitle(product)} description={resourceDescription(product)} noindex={product.noindex}>
    <section className="detail-hero">
      <div className="container">
        <nav className="breadcrumbs" aria-label="Breadcrumb"><a href="/resources">Resources</a><span>›</span><span>{product.category}</span><span>›</span><strong>{product.title}</strong></nav>
        <div className="detail-grid"><div><span className="eyebrow">{product.category} / {product.type}</span><h1>{product.title}</h1><p className="detail-lede">{product.description} Written in clear language with visuals that make complex ideas easier to understand.</p><CardTags product={product} className="detail-tags" /><div className="detail-buy"><span className={`detail-price is-${pricing.kind}`}>{pricing.label}</span><ProductAction product={product} /><ShareButton title={product.title} path={`/resources/${product.slug}`} label /></div></div><ProductVisual product={product} large /></div>
      </div>
    </section>
    <ItemAbout item={product} eyebrow={`About this ${String(product.type || 'resource').toLowerCase()}`} />
    {!isAvailable && !hasAbout && <>
      <section id="included" className="section"><div className="container"><SectionHeading eyebrow="What you get" title="One idea explained from several angles." text="Each format helps you read, see and reuse the idea according to your needs." /><div className="feature-columns"><InfoCard number="01" title="Visual breakdown" text="Diagrams and comparisons that give structure to abstract concepts."/><InfoCard number="02" title="Practical context" text="Examples that connect technology ideas to real situations."/><InfoCard number="03" title="Easy to revisit" text="A clean structure you can return to whenever you need it."/></div></div></section>
      <section className="section section-blue"><div className="container detail-story"><div><span className="eyebrow">The approach</span><h2>Clarity is a design choice.</h2></div><div><p>Good explanations do more than shorten terminology. They show relationships, add context and leave you with understanding you can use.</p><div className="process-row"><span>Concept</span><i>→</i><span>Context</span><i>→</i><span>Confidence</span></div></div></div></section>
      <section className="section"><div className="container"><div className="purchase-panel"><div><span className="eyebrow">Next step</span><h2>Ready when you are.</h2><p>Register your interest to receive more information when this resource is ready to explore.</p></div><div className="purchase-side"><ProductAction product={product} /></div></div></div></section>
    </>}
    <ItemFaq faqs={product.faqs} />
    {related.length > 0 && <section className="section related-services-section"><div className="container"><SectionHeading eyebrow={`More ${product.category}`} title="You may also like." action={<a className="text-link" href="/resources">All resources <Icon name="arrow" /></a>} /><div className="sf-grid">{related.map((p, i) => <StoreCard product={p} index={i} key={p.slug} />)}</div></div></section>}
  </PageShell>;
}

const initials = text => text.split(/\s+/).filter(word => /^[A-Za-z0-9]/.test(word)).slice(0, 2).map(word => word[0].toUpperCase()).join('');

function CourseDetail({ course }) {
  const pricing = getPricing(course);
  const { courses } = useCatalog();
  const others = courses.filter(c => c.slug !== course.slug).slice(0, 3);
  return <PageShell title={courseTitle(course)} description={courseDescription(course)} noindex={course.noindex}>
    <section className="detail-hero">
      <div className="container">
        <nav className="breadcrumbs" aria-label="Breadcrumb"><a href="/courses">Courses</a><span>›</span><span>{course.level}</span><span>›</span><strong>{course.title}</strong></nav>
        <div className="detail-grid"><div><span className="eyebrow">Course / {course.level}</span><h1>{course.title}</h1><p className="detail-lede">{course.description}</p>{course.topics.length > 0 && <div className="card-tags detail-tags">{course.topics.slice(0, 4).map(topic => <span className="card-tag" key={topic}>{topic}</span>)}</div>}<div className="detail-buy"><span className={`detail-price is-${pricing.kind}`}>{pricing.label}</span><ProductAction product={course} /><ShareButton title={course.title} path={coursePath(course)} label /></div></div><ProductVisual product={{ ...course, category: course.level, mark: initials(course.title), tone: 'navy' }} large /></div>
      </div>
    </section>
    {course.topics.length > 0 && <section className="section"><div className="container"><ServiceListSection eyebrow="What you will learn" title="Topics covered." items={course.topics} /></div></section>}
    <ItemAbout item={course} eyebrow="About this course" />
    <ItemFaq faqs={course.faqs} />
    {others.length > 0 && <section className="section related-services-section"><div className="container"><SectionHeading eyebrow="More courses" title="Keep learning." action={<a className="text-link" href="/courses">All courses <Icon name="arrow" /></a>} /><div className="sf-grid">{others.map((c, i) => <CourseCard course={c} index={i} key={c.slug} />)}</div></div></section>}
  </PageShell>;
}

function AppDetail({ application }) {
  const { apps } = useCatalog();
  const available = isAppAvailable(application);
  const related = apps.filter(app => app.slug !== application.slug && app.category === application.category).slice(0, 4);
  return <PageShell title={appTitle(application)} description={appDescription(application)} noindex={application.noindex}>
    <section className="detail-hero">
      <div className="container">
        <nav className="breadcrumbs" aria-label="Breadcrumb"><a href="/apps">Apps</a><span>›</span><span>{application.category}</span><span>›</span><strong>{application.name}</strong></nav>
        <div className="detail-grid"><div><span className="eyebrow">App / {application.category}</span><h1>{application.name}</h1><p className="detail-lede">{application.description}</p><div className="detail-buy"><span className={`detail-price ${available ? 'is-free' : 'is-soon'}`}>{available ? 'Available' : 'Coming soon'}</span><AppAction application={application} /><ShareButton title={application.name} path={appPath(application)} label /></div></div><div className="app-detail-visual"><div className="application-logo-frame"><img src={application.logo} alt={`${application.name} logo`} /></div></div></div>
      </div>
    </section>
    <ItemAbout item={application} eyebrow="About this app" />
    <ItemFaq faqs={application.faqs} />
    {related.length > 0 && <section className="section related-services-section"><div className="container"><SectionHeading eyebrow={`More in ${application.category}`} title="Similar apps." action={<a className="text-link" href="/apps">All apps <Icon name="arrow" /></a>} /><div className="sf-grid">{related.map((app, i) => <ApplicationCard key={app.id} application={app} index={i} />)}</div></div></section>}
  </PageShell>;
}

function InfoCard({ number, title, text }) { return <div className="info-card"><span className="info-number">{number}</span><h3>{title}</h3><p>{text}</p></div>; }



function SearchSection({ label, count, href, linkLabel, children }) {
  if (!count) return null;
  return <section className="sf-search-group"><div className="sf-search-head"><span className="eyebrow">{label}</span><small>{count}</small>{href && <a className="text-link" href={href}>{linkLabel} <Icon name="arrow" /></a>}</div>{children}</section>;
}

function SearchPage() {
  const [query, setQuery] = useSearch();
  const q = query.trim();
  const catalog = useCatalog();
  const results = useMemo(() => searchAll(query, catalog), [query, catalog]);
  useEffect(() => { window.history.replaceState({}, '', searchHref(query)); }, [query]);
  return <PageShell title={PAGE_SEO.search.title} description={PAGE_SEO.search.description}>
    <StoreHero eyebrow="Search" title={q ? <>Results for <em>“{q}”</em></> : <>Search <em>everything.</em></>} text={q ? `${results.total} ${results.total === 1 ? 'result' : 'results'} across resources, apps, courses and services.` : 'Type in the search bar above.'} />
    <div className="container sf-search-body">
      {q && !results.total && <EmptyState text={`Nothing matches “${q}”.`} onClear={() => setQuery('')} />}
      <SearchSection label="Resources" count={results.resources.length} href="/resources" linkLabel="All resources"><div className="sf-grid">{results.resources.map((p, i) => <StoreCard key={p.slug} product={p} index={i} />)}</div></SearchSection>
      <SearchSection label="Apps" count={results.apps.length} href="/apps" linkLabel="All apps"><div className="sf-grid">{results.apps.map((app, i) => <ApplicationCard key={app.id} application={app} index={i} />)}</div></SearchSection>
      <SearchSection label="Courses" count={results.courses.length} href="/courses" linkLabel="All courses"><div className="sf-grid">{results.courses.map((c, i) => <CourseCard course={c} index={i} key={c.slug || c.title} />)}</div></SearchSection>
      <SearchSection label="Services" count={results.services.length} href="/services" linkLabel="All services"><div className="sf-grid">{results.services.map((item, i) => <ServiceCard item={item} index={i} key={item.code} />)}</div></SearchSection>
    </div>
  </PageShell>;
}

function ServiceBreadcrumbs({ division, item }) {
  return <nav className="breadcrumbs service-breadcrumbs" aria-label="Breadcrumb"><a href="/">Home</a><span>›</span><a href="/services">Services</a>{division && <><span>›</span><a href={`/services/${division.slug}`}>{division.name}</a></>}{item && <><span>›</span><strong>{item.name}</strong></>}</nav>;
}

const divisionLabel = id => { const division = findDivision(id); return division?.shortName || division?.name || id; };

function ServiceCard({ item, index = 0 }) {
  const href = servicePath(item);
  return <motion.article className="sf-card svc-card" initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.35, delay: Math.min(index, 8) * 0.03 }}>
    <a className={`svc-card-media ${item.coverImage ? 'has-cover' : ''}`} href={href} tabIndex={-1} aria-hidden="true">{item.coverImage ? <img src={item.coverImage} alt="" loading="lazy" decoding="async" /> : <span className="svc-code">{item.code}</span>}<span className="sf-badge">{divisionLabel(item.division)}</span>{item.featured && <span className="sf-flag">Featured</span>}</a>
    <div className="sf-card-body"><h3><a href={href}>{item.name}</a></h3><p>{item.shortDescription}</p><div className="sf-tags"><span>{item.code}</span></div></div>
    <CardFoot status={item.priceFrom > 0 ? <span className="sf-price is-paid">From {formatPrice(item.priceFrom, item.currency)}</span> : <span className="sf-price is-soon">By quote</span>} action={<a className="button button-primary" href={href}>Details <Icon name="arrow" /></a>} share={<ShareButton title={item.name} path={href} />} />
  </motion.article>;
}

function ServiceListSection({ eyebrow, title, items, className = '' }) {
  return <section className={`service-detail-section ${className}`}><span className="eyebrow">{eyebrow}</span><h2>{title}</h2><div className="service-bullet-list">{items.map(item => <div className="service-bullet" key={item}><Icon name="check" /><span>{item}</span></div>)}</div></section>;
}

function ServiceCTA({ serviceName }) {
  return <section className="service-final-cta"><div className="container service-final-cta-inner"><div><span className="eyebrow eyebrow-light">Start with a clear conversation</span><h2>Have a project in mind?</h2><p>Tell us what you are trying to build. We will discuss your requirements and identify a suitable approach.</p></div><div className="service-final-actions"><WhatsAppButton serviceName={serviceName}>Discuss Your Project on WhatsApp</WhatsAppButton></div></div></section>;
}


function ServiceDetailPage({ item, division }) {
  const { services } = useCatalog();
  const relatedServices = item.relatedServices.map(code => services.find(s => s.code === code)).filter(Boolean);
  return <PageShell title={serviceTitle(item)} description={serviceDescription(item)} noindex={item.noindex}>
    <section className="service-detail-hero"><div className="container"><ServiceBreadcrumbs division={division} item={item} /><div className="service-detail-hero-content"><span className="eyebrow">{item.code} / {division.name}</span><h1>{item.name}</h1><p>{item.shortDescription}</p>{item.priceFrom > 0 && <p className="service-price-line">From <strong>{formatPrice(item.priceFrom, item.currency)}</strong> · final quote depends on scope</p>}<div className="hero-actions"><WhatsAppButton serviceName={item.name} item={item}>Discuss This Project</WhatsAppButton><ShareButton title={item.name} path={servicePath(item)} label /></div></div></div></section>
    <section className="service-detail-main"><div className="container service-detail-layout"><div className="service-detail-primary"><ServiceListSection eyebrow="Overview" title="What this service does." items={[item.overview]} className="service-overview" /><ServiceListSection eyebrow="What we can build" title="A scope shaped around the real need." items={item.capabilities} /><ServiceListSection eyebrow="Typical deliverables" title="What you may receive." items={item.deliverables} /></div><aside className="service-detail-aside"><ServiceListSection eyebrow="Who this is for" title="A good fit for teams that need." items={item.suitableFor} /><ServiceListSection eyebrow="Scope considerations" title="Things to clarify early." items={item.scopeConsiderations} /></aside></div></section>
    <ItemAbout item={item} eyebrow="In detail" />
    <ItemFaq faqs={item.faqs} />
    {relatedServices.length > 0 && <section className="section related-services-section"><div className="container"><SectionHeading eyebrow="Related services" title="Explore nearby solutions." text="These services may be useful depending on your requirements and project direction." /><div className="sf-grid">{relatedServices.map((related, i) => <ServiceCard item={related} index={i} key={related.code} />)}</div></div></section>}
    <ServiceCTA serviceName={item.name} />
  </PageShell>;
}

function ContactPage() { const [sent, setSent] = useState(false); const [error, setError] = useState(''); function submit(e) { e.preventDefault(); const data = new FormData(e.currentTarget); if (!data.get('name') || !data.get('email') || !data.get('message')) { setError('Please enter your name, email and message before sending.'); return; } setError(''); setSent(true); } return <PageShell title={PAGE_SEO.contact.title} description={PAGE_SEO.contact.description}><PageIntro eyebrow="Contact" title={<>Let’s make something <em>clear.</em></>} text="Have a question, idea or context to discuss? Send a message and I will take a look." /><section className="section section-after-intro"><div className="container contact-grid"><div className="contact-aside"><span className="eyebrow">Get in touch</span><h2>Start with a short story.</h2><p>This form is ready to connect to an email service or backend when the final workflow is decided.</p><div className="contact-detail"><span><Icon name="mail" /></span><div><b>Email</b><a href="mailto:hello@yusufaiman.me">hello@yusufaiman.me</a></div></div></div><form className="contact-form" onSubmit={submit} noValidate>{sent ? <div className="success-state"><span className="success-icon"><Icon name="check" /></span><h2>Your message is ready.</h2><p>In production, this message will be sent through the connected email service or backend.</p><Button href="/">Back to home</Button></div> : <><label>Name<input name="name" placeholder="Your name" /></label><label>Email<input name="email" type="email" placeholder="you@example.com" /></label><label>Subject<input name="subject" placeholder="What would you like to discuss?" /></label><label>Message<textarea name="message" rows="5" placeholder="Write your message here..." /></label>{error && <p className="form-error">{error}</p>}<Button type="submit">Send message</Button></>}</form></div></section></PageShell>; }

function FAQPage() { const [open, setOpen] = useState(0); return <PageShell title={PAGE_SEO.faq.title} description={PAGE_SEO.faq.description}><PageIntro eyebrow="Frequently asked" title={<>Questions that often <em>come up.</em></>} text="Short answers about the hub, its content and how to get started." /><section className="section section-after-intro"><div className="container faq-list">{faqs.map(([q, a], i) => <div className={`faq-item ${open === i ? 'open' : ''}`} key={q}><button onClick={() => setOpen(open === i ? -1 : i)} aria-expanded={open === i}><span>0{i + 1}</span><b>{q}</b><Icon name="chevron" /></button>{open === i && <div className="faq-answer"><p>{a}</p></div>}</div>)}</div></section></PageShell>; }


// The privacy policy (data/privacy.js) and terms (data/terms.js): Markdown rendered with the same styles as an
// item's About section.
function LegalPage({ seo, heading, text, markdown }) {
  const html = useMemo(() => renderContent(markdown).html, [markdown]);
  return <PageShell title={seo.title} description={seo.description}>
    <PageIntro eyebrow="Legal" title={heading} text={text} />
    <section className="section section-after-intro"><div className="container"><div className="item-prose legal-prose" dangerouslySetInnerHTML={{ __html: html }} /></div></section>
  </PageShell>;
}

function LegacyProductsRedirect({ slug }) {
  useEffect(() => {
    const target = slug ? `/resources/${slug}` : '/resources';
    window.history.replaceState({}, '', target);
  }, [slug]);
  return slug ? <ResourceRoute slug={slug} /> : <Home />;
}

// A product added in the admin may not be in the offline copy yet: wait for the live catalog before falling back.
function ResourceRoute({ slug }) {
  const { products, settled } = useCatalog();
  const product = products.find(p => p.slug === slug);
  if (product) return <ProductDetail product={product} />;
  if (!settled) return <PageShell title="Loading"><section className="section"><div className="container sf-loading" aria-busy="true"><span className="eyebrow">Loading resource</span></div></section></PageShell>;
  return <ProductDetail product={products[0]} />;
}

const LoadingPage = ({ label }) => <PageShell title="Loading"><section className="section"><div className="container sf-loading" aria-busy="true"><span className="eyebrow">{label}</span></div></section></PageShell>;

// Shared links to a course or app: wait for the live catalog, then fall back to the list if it is gone.
function CourseRoute({ slug }) {
  const { courses, settled } = useCatalog();
  const course = courses.find(c => c.slug === slug);
  if (course) return <CourseDetail course={course} />;
  if (!settled) return <LoadingPage label="Loading course" />;
  window.history.replaceState({}, '', '/courses');
  return <Home initialTab="courses" />;
}

function AppRoute({ slug }) {
  const { apps, settled } = useCatalog();
  const application = apps.find(app => app.slug === slug);
  if (application) return <AppDetail application={application} />;
  if (!settled) return <LoadingPage label="Loading app" />;
  window.history.replaceState({}, '', '/apps');
  return <Home initialTab="apps" />;
}

// A service added in the admin may not be in the offline copy yet: wait for the live catalog first.
function ServiceRoute({ division, slug }) {
  const { services, settled } = useCatalog();
  const item = services.find(service => service.division === division.id && service.slug === slug);
  if (item) return <ServiceDetailPage item={item} division={division} />;
  if (!settled) return <PageShell title="Loading"><section className="section"><div className="container sf-loading" aria-busy="true"><span className="eyebrow">Loading service</span></div></section></PageShell>;
  return <Home initialTab="services" initialDivision={division.id} />;
}

function ServicesRoute({ divisionSlug, slug }) {
  const { divisions, settled } = useCatalog();
  const division = divisions.find(entry => entry.slug === (SERVICE_ALIASES[divisionSlug] || divisionSlug));
  if (!division) return settled ? <Home initialTab="services" /> : <PageShell title="Loading"><section className="section"><div className="container sf-loading" aria-busy="true"><span className="eyebrow">Loading services</span></div></section></PageShell>;
  if (!slug) return <Home initialTab="services" initialDivision={division.id} />;
  return <ServiceRoute division={division} slug={slug} />;
}

function App() {
  const path = window.location.pathname.replace(/\/$/, '') || '/';
  const segments = path.split('/').filter(Boolean);
  if (segments[0] === 'admin') { window.location.replace(ADMIN_URL + path.slice('/admin'.length)); return null; }
  if (path === '/') return <Home />;
  if (path === '/resources') return <Home />;
  if (path.startsWith('/resources/')) return <ResourceRoute slug={path.split('/')[2]} />;
  if (path === '/products') return <LegacyProductsRedirect />;
  if (path.startsWith('/products/')) return <LegacyProductsRedirect slug={path.split('/')[2]} />;
  if (path === '/courses') return <Home initialTab="courses" />;
  if (segments[0] === 'courses' && segments[1]) return <CourseRoute slug={decodeURIComponent(segments[1])} />;
  if (path === '/apps') return <Home initialTab="apps" />;
  if (segments[0] === 'apps' && segments[1]) return <AppRoute slug={decodeURIComponent(segments[1])} />;
  if (path === '/search') return <SearchPage />;
  if (segments[0] === 'services') {
    if (segments.length === 1) return <Home initialTab="services" />;
    return <ServicesRoute divisionSlug={segments[1]} slug={segments[2]} />;
  }
  if (path === '/about') { window.history.replaceState({}, '', '/'); return <Home />; }
  if (path === '/contact') return <ContactPage />;
  if (path === '/faq') return <FAQPage />;
  if (path === '/privacy-policy') return <LegalPage seo={PAGE_SEO.privacy} markdown={PRIVACY_MARKDOWN} heading={<>Privacy, explained with <em>care.</em></>} text={`What the hub collects, why, and what you can do about it. Last updated ${PRIVACY_UPDATED}.`} />;
  if (path === '/terms') return <LegalPage seo={PAGE_SEO.terms} markdown={TERMS_MARKDOWN} heading={<>Simple terms for a <em>clear experience.</em></>} text={`How you can use the hub's resources, courses, apps and services. Last updated ${TERMS_UPDATED}.`} />;
  return <Home />;
}

createRoot(document.getElementById('root')).render(<MotionConfig reducedMotion="user"><App /></MotionConfig>);
