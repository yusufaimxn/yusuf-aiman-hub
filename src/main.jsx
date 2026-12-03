import React, { useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { createRoot } from 'react-dom/client';
import { motion, MotionConfig } from 'motion/react';
import { useCatalog, getCatalog } from './lib/catalog';
import { Icon, ThemeToggle, formatPrice, getPricing } from './ui/shared';
import './styles.css';

// Loaded only on /admin, so visitors never download the dashboard.
const AdminApp = React.lazy(() => import('./admin/AdminApp.jsx'));

const logo = '/logo.png';
const whatsappNumber = '601158955662';

const navItems = [
  ['Resources', '/#catalog'], ['Courses', '/courses'],
  ['Apps', '/apps'], ['Services', '/services']
];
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

function WhatsAppButton({ children = 'Discuss your project', serviceName, variant = 'primary' }) {
  return <a className={`button button-${variant}`} href={whatsappHref(serviceName)} target="_blank" rel="noopener noreferrer">{children}<Icon name="arrow" /></a>;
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

// Small screens: past the top the header drops to one row, hides while scrolling down and returns on the way up.
function useMobileHeader(menuOpen, searchOpen, headerRef) {
  const [mode, setMode] = useState('full');
  useEffect(() => {
    const narrow = window.matchMedia('(max-width:900px)');
    let lastY = window.scrollY;
    let frame = 0;
    const update = () => {
      frame = 0;
      const y = Math.max(0, window.scrollY);
      const delta = y - lastY;
      const busy = menuOpen || searchOpen || headerRef.current?.contains(document.activeElement);
      setMode(current => {
        if (!narrow.matches || y < 60) return 'full';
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
    narrow.addEventListener('change', update);
    return () => { window.removeEventListener('scroll', onScroll); narrow.removeEventListener('change', update); if (frame) window.cancelAnimationFrame(frame); };
  }, [menuOpen, searchOpen, headerRef]);
  useEffect(() => {
    if (mode === 'full') delete document.documentElement.dataset.header;
    else document.documentElement.dataset.header = mode;
  }, [mode]);
  useEffect(() => () => { delete document.documentElement.dataset.header; }, []);
  return mode;
}

function Header() {
  const [open, setOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const headerRef = useRef(null);
  const mode = useMobileHeader(open, searchOpen, headerRef);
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
      <nav className={`main-nav ${open ? 'is-open' : ''}`} aria-label="Main navigation">
        {navItems.map(([label, href]) => <a key={href} href={href} onClick={() => setOpen(false)}>{label}</a>)}
        <a className="nav-external" href={portfolioUrl} target="_blank" rel="noopener noreferrer" onClick={() => setOpen(false)}>Portfolio <Icon name="external" /><span className="sr-only">(opens in a new tab)</span></a>
      </nav>
      <div className="header-actions"><button className="header-search-toggle" type="button" onClick={() => { setSearchOpen(!searchOpen); setOpen(false); }} aria-label={searchOpen ? 'Close search' : 'Search'} aria-expanded={searchOpen}><Icon name={searchOpen ? 'close' : 'search'} /></button><ThemeToggle /><button className="menu-toggle" onClick={() => setOpen(!open)} aria-label={open ? 'Close menu' : 'Open menu'} aria-expanded={open}><Icon name={open ? 'close' : 'menu'} /></button></div>
    </div>
  </header>;
}

function Footer() {
  return <footer className="footer"><div className="container footer-grid">
    <div><a className="brand footer-brand" href="/"><img src={logo} alt="Yusuf Aiman" /><span><strong>yusufaimxn</strong><small>Technology, Made Understandable.</small></span></a><p className="footer-copy">Making technology clearer, more practical and closer to everyday life.</p></div>
    <div><h4>Explore</h4><a href="/#catalog">Resources</a><a href="/courses">Courses</a><a href="/apps">Apps</a></div>
    <div><h4>Help</h4><a href="/services">Services</a><a href="/faq">FAQ</a><a href="/contact">Contact</a><a href={portfolioUrl} target="_blank" rel="noopener noreferrer">Portfolio ↗</a></div>
    <div className="footer-note"><span className="eyebrow">Stay curious</span><h3>Technology becomes easier to understand when we break it down clearly.</h3><a href="/#catalog" className="text-link">Explore resources <Icon name="arrow" /></a></div>
  </div><div className="container footer-bottom"><span>© {new Date().getFullYear()} Yusuf Aiman. All rights reserved.</span><span><a href="/privacy-policy">Privacy</a><a href="/terms">Terms</a></span></div></footer>;
}

function PageShell({ children, title, description }) {
  useEffect(() => {
    document.title = title.includes('|') ? title : `${title} | Yusuf Aiman`;
    let meta = document.querySelector('meta[name="description"]');
    if (!meta) { meta = document.createElement('meta'); meta.name = 'description'; document.head.appendChild(meta); }
    meta.content = description || 'Yusuf Aiman Digital Hub | Technology, learning and digital resources made easier to understand.';
    window.scrollTo({ top: 0, behavior: 'instant' });
  }, [title, description]);
  return <><Header /><main>{children}</main><Footer /><ShareDialog /></>;
}

function SectionHeading({ eyebrow, title, text, action }) {
  return <div className="section-heading"><div><span className="eyebrow">{eyebrow}</span><h2>{title}</h2>{text && <p>{text}</p>}</div>{action}</div>;
}

function ProductVisual({ product, large = false }) {
  if (product.coverImage) return <div className={`product-visual product-cover-image ${large ? 'large' : ''}`}><img src={product.coverImage} alt={`${product.title} cover`} loading="lazy" decoding="async" /></div>;
  return <div className={`product-visual tone-${product.tone} ${large ? 'large' : ''}`}><div className="visual-top"><span>{product.category}</span><span>{product.mark}</span></div><div className="visual-mark">{product.mark}</div><div className="visual-lines"><i/><i/><i/></div><div className="visual-caption">YUSUF AIMAN / VISUAL LEARNING</div></div>;
}

function openResourceDownload(resource) {
  window.dispatchEvent(new CustomEvent('resource-download-request', { detail: resource }));
}

async function saveResourceLead({ resource, email, marketingConsent }) {
  const payload = {
    email: email.trim().toLowerCase(),
    resource_id: resource.slug,
    resource_title: resource.title,
    resource_category: resource.category,
    marketing_consent: marketingConsent,
    resource_consent: true,
    consent_timestamp: new Date().toISOString(),
  };
  const endpoint = import.meta.env.VITE_RESOURCE_LEAD_ENDPOINT;
  if (endpoint) {
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    if (!response.ok) throw new Error('Lead submission failed');
    return { persisted: true };
  }
  const storageKey = 'yusuf-resource-download-leads';
  const saved = JSON.parse(window.localStorage.getItem(storageKey) || '[]');
  const exists = saved.some(lead => lead.email === payload.email && lead.resource_id === payload.resource_id);
  if (!exists) window.localStorage.setItem(storageKey, JSON.stringify([...saved, { id: crypto.randomUUID?.() || `${Date.now()}-${Math.random()}`, ...payload, created_at: new Date().toISOString() }]));
  return { persisted: false };
}

function CardTags({ product, className = '' }) {
  const tags = getCardTags(product);
  if (!tags.length) return null;
  const visibleTags = tags.slice(0, 2);
  const hiddenCount = tags.length - visibleTags.length;
  return <div className={`card-tags ${className}`} aria-label="Product tags">{visibleTags.map(tag => <span className="card-tag" key={tag}>{tag}</span>)}{hiddenCount > 0 && <span className="card-tag card-tag-more">+{hiddenCount}</span>}</div>;
}


function ProductAction({ product, variant = 'primary' }) {
  if (getPricing(product).kind === 'paid') {
    const href = product.buyUrl || whatsappHref(product.title);
    return <a className={`button button-${variant}`} href={href} target="_blank" rel="noopener noreferrer">Buy now <Icon name="arrow" /></a>;
  }
  if (product.fileUrl) {
    const fileType = product.fileType || 'pdf';
    const downloadLabel = 'Download';
    const downloadName = product.downloadName || `${product.slug}.${fileType}`;
    return <a className={`button button-${variant}`} href={product.fileUrl} download={downloadName}>{downloadLabel} <Icon name="arrow" /></a>;
  }
  return <Button href="/contact" variant={variant}><span className="label-long">Register interest</span><span className="label-short">Notify me</span></Button>;
}

function ResourceDownloadModal() {
  const [resource, setResource] = useState(null);
  const [email, setEmail] = useState('');
  const [resourceConsent, setResourceConsent] = useState(false);
  const [marketingConsent, setMarketingConsent] = useState(false);
  const [status, setStatus] = useState('default');
  const [error, setError] = useState('');

  useEffect(() => {
    const handleRequest = event => {
      setResource(event.detail);
      setEmail('');
      setResourceConsent(false);
      setMarketingConsent(false);
      setStatus('default');
      setError('');
    };
    window.addEventListener('resource-download-request', handleRequest);
    return () => window.removeEventListener('resource-download-request', handleRequest);
  }, []);

  useEffect(() => {
    if (!resource) return undefined;
    const previousOverflow = document.body.style.overflow;
    const closeOnEscape = event => { if (event.key === 'Escape' && status !== 'loading') setResource(null); };
    document.body.style.overflow = 'hidden';
    document.addEventListener('keydown', closeOnEscape);
    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener('keydown', closeOnEscape);
    };
  }, [resource, status]);

  if (!resource) return null;
  const downloadName = resource.downloadName || `${resource.slug}.${resource.fileType || 'pdf'}`;
  const submit = async event => {
    event.preventDefault();
    const validEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
    if (!validEmail) { setError('Please enter a valid email address.'); return; }
    if (!resourceConsent) { setError('Please agree to receive the requested resource.'); return; }
    setError('');
    setStatus('loading');
    try {
      await saveResourceLead({ resource, email, marketingConsent });
      setStatus('success');
    } catch {
      setStatus('error');
      setError('We could not process your request. Please try again.');
    }
  };
  return <div className="resource-modal-backdrop" role="presentation" onMouseDown={event => { if (event.target === event.currentTarget && status !== 'loading') setResource(null); }}>
    <section className="resource-modal" role="dialog" aria-modal="true" aria-labelledby="resource-modal-title" aria-describedby="resource-modal-description">
      <button className="resource-modal-close" type="button" onClick={() => setResource(null)} disabled={status === 'loading'} aria-label="Close download dialog"><Icon name="close" /></button>
      <div className="resource-modal-content">
        <span className="eyebrow">Free learning resource</span>
        {status === 'success' ? <>
          <h2 id="resource-modal-title">Your resource is ready.</h2>
          <p id="resource-modal-description">Thank you. You can now access your learning material.</p>
          <a className="button button-primary resource-modal-download" href={resource.fileUrl} download={downloadName}>Download Now <Icon name="arrow" /></a>
        </> : <>
          <h2 id="resource-modal-title">Where should we send your resource?</h2>
          <p id="resource-modal-description">Enter your email address to access this learning material.</p>
          <div className="resource-modal-resource"><div className="resource-modal-thumb"><ProductVisual product={resource} /></div><div><strong>{resource.title}</strong><span>{resource.category}</span><p>{resource.description}</p></div></div>
          <form className="resource-modal-form" onSubmit={submit} noValidate>
            <label htmlFor="resource-email">Email Address</label>
            <input id="resource-email" type="email" value={email} onChange={event => setEmail(event.target.value)} placeholder="you@example.com" autoComplete="email" autoFocus disabled={status === 'loading'} />
            <label className="resource-checkbox"><input type="checkbox" checked={resourceConsent} onChange={event => setResourceConsent(event.target.checked)} disabled={status === 'loading'} /><span>I agree to receive the requested resource and acknowledge the <a href="/privacy-policy">Privacy Policy</a>.</span></label>
            <label className="resource-checkbox"><input type="checkbox" checked={marketingConsent} onChange={event => setMarketingConsent(event.target.checked)} disabled={status === 'loading'} /><span>Send me occasional technology insights and new learning resources.</span></label>
            {error && <p className="resource-modal-error" role="alert">{error}</p>}
            <button className="button button-primary resource-modal-submit" type="submit" disabled={status === 'loading'}>{status === 'loading' ? 'Preparing your resource...' : 'Get My Resource'} {!status || status !== 'loading' ? <Icon name="arrow" /> : null}</button>
          </form>
          <small className="resource-modal-note">No account required. Your email will only be used according to our privacy policy.</small>
        </>}
        {status === 'error' && <button className="resource-modal-retry" type="button" onClick={() => { setStatus('default'); setError(''); }}>Try again</button>}
      </div>
    </section>
  </div>;
}

const isAppAvailable = application => Boolean(application.status === 'available' && application.downloadUrl);

function AppAction({ application }) {
  if (!isAppAvailable(application)) return <button className="button button-app-disabled" type="button" disabled aria-disabled="true">Coming Soon <Icon name="arrow" /></button>;
  const isFile = /\.(apk|exe|msi|dmg|zip|pkg|appimage|deb)(\?|$)/i.test(application.downloadUrl);
  if (isFile) return <a className="button button-primary" href={application.downloadUrl} download>Download <Icon name="arrow" /></a>;
  return <a className="button button-primary" href={application.downloadUrl} target="_blank" rel="noopener noreferrer">Open app <Icon name="arrow" /></a>;
}

function ApplicationCard({ application }) {
  const href = appPath(application);
  return <article className="application-card">
    <a className="application-card-top" href={href} tabIndex={-1} aria-hidden="true">
      <div className="application-logo-frame"><img src={application.logo} alt="" /></div>
      <span className="application-status"><i />{isAppAvailable(application) ? 'Available' : 'Coming Soon'}</span>
    </a>
    <div className="application-card-body">
      <div className="application-meta"><span>{application.category}</span><span>Omni</span></div>
      <h3><a href={href}>{application.name}</a></h3>
      <p>{application.description}</p>
    </div>
    <div className="application-card-action"><AppAction application={application} /><ShareButton title={application.name} path={href} /></div>
  </article>;
}

const currentPath = () => window.location.pathname.replace(/\/$/, '') || '/';
const scrollToId = id => document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });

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
    {stats && <ul className="sf-stats" aria-label="At a glance">{stats.map(([value, label]) => <li key={label}><strong>{value}</strong><span>{label}</span></li>)}</ul>}
  </div></section>;
}

// Compact dropdown: a labelled pill on desktop, a round icon button on mobile. Custom menu, so it stays on-theme.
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
      {options.map(([v, text]) => <button key={v} type="button" role="option" aria-selected={v === value} className={v === value ? 'is-active' : ''} onClick={() => choose(v)}><span>{text}</span>{v === value && <Icon name="check" />}</button>)}
    </div>}
  </div>;
}

function FilterTabs({ label, items, active, onChange, countFor, allLabel = 'All', labelFor = item => item }) {
  return <div className="sf-tabs" role="tablist" aria-label={label}>{items.map(item => <button key={item} type="button" role="tab" aria-selected={active === item} className={active === item ? 'active' : ''} onClick={() => onChange(item)}>{item === 'All' ? allLabel : labelFor(item)}<small>{countFor(item)}</small></button>)}</div>;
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
      {tags.length > 0 && <div className="sf-tags">{tags.map(tag => <span key={tag}>{tag}</span>)}</div>}
    </div>
    <div className="sf-card-foot"><span className={`sf-price is-${pricing.kind}`}>{pricing.label}</span><div className="sf-card-actions"><ShareButton title={product.title} path={href} /><ProductAction product={product} /></div></div>
  </motion.article>;
}

function Catalog() {
  const [query, setQuery] = useSearch();
  const [category, setCategory] = useState('All');
  const [sort, setSort] = useState('featured');
  const [priceFilter, setPriceFilter] = useState('all');
  const { products } = useCatalog();
  const hasPaid = useMemo(() => products.some(p => getPricing(p).kind === 'paid'), [products]);
  const categories = useMemo(() => ['All', ...new Set(products.map(p => p.category))], [products]);
  const countFor = value => (value === 'All' ? products.length : products.filter(p => p.category === value).length);
  const filtered = useMemo(() => {
    const list = products.filter(p => (category === 'All' || p.category === category) && (priceFilter === 'all' || getPricing(p).kind === priceFilter) && matchesQuery(p, query));
    if (sort === 'az') return [...list].sort((a, b) => a.title.localeCompare(b.title));
    if (sort === 'price-asc' || sort === 'price-desc') {
      const value = p => (getPricing(p).kind === 'paid' ? p.price : getPricing(p).kind === 'free' ? 0 : Infinity);
      return [...list].sort((a, b) => (sort === 'price-asc' ? value(a) - value(b) : value(b) - value(a)));
    }
    return [...list].sort((a, b) => Number(Boolean(b.featured)) - Number(Boolean(a.featured)));
  }, [products, query, category, sort, priceFilter]);
  const hasFilters = Boolean(query.trim() || category !== 'All' || priceFilter !== 'all');
  const clearFilters = () => { setQuery(''); setCategory('All'); setPriceFilter('all'); };
  return <section id="catalog" className="sf-catalog" aria-label="Resource catalogue">
    <div className="sf-bar"><div className="container sf-bar-inner">
      <FilterTabs label="Resource categories" items={categories} active={category} onChange={setCategory} countFor={countFor} />
      <div className="sf-controls">
        {hasPaid && <ControlSelect icon="tag" label="Price" value={priceFilter} defaultValue="all" onChange={setPriceFilter} options={[['all', 'Any price'], ['free', 'Free'], ['paid', 'Paid']]} />}
        <ControlSelect icon="sort" label="Sort" value={sort} defaultValue="featured" onChange={setSort} options={[['featured', 'Featured first'], ['az', 'A – Z'], ...(hasPaid ? [['price-asc', 'Price: low to high'], ['price-desc', 'Price: high to low']] : [])]} />
      </div>
    </div></div>
    <div className="container sf-catalog-body">
      <div className="sf-results"><span>Showing <strong>{filtered.length}</strong> {filtered.length === 1 ? 'resource' : 'resources'}{query.trim() && <> for “<b>{query.trim()}</b>”</>}{category !== 'All' && <> in {category}</>}</span>{hasFilters && <button className="clear-filters" type="button" onClick={clearFilters}>Clear filters <Icon name="close" /></button>}</div>
      {filtered.length ? <div className="sf-grid">{filtered.map((p, i) => <StoreCard key={p.slug} product={p} index={i} />)}</div> : <EmptyState text="No resources found." onClear={clearFilters} />}
    </div>
  </section>;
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
      {course.topics.length > 0 && <div className="sf-tags">{course.topics.slice(0, 2).map(topic => <span key={topic}>{topic}</span>)}</div>}
    </div>
    <div className="sf-card-foot"><span className={`sf-price is-${pricing.kind}`}>{pricing.label}</span><div className="sf-card-actions"><ShareButton title={course.title} path={href} /><ProductAction product={course} /></div></div>
  </motion.article>;
}

const LEVEL_ORDER = ['Beginner', 'Intermediate', 'Advanced'];

function CoursesPage() {
  const [query, setQuery] = useSearch();
  const { courses } = useCatalog();
  const [level, setLevel] = useState('All');
  const [sort, setSort] = useState('default');
  const levels = useMemo(() => ['All', ...[...new Set(courses.map(c => c.level))].sort((a, b) => (LEVEL_ORDER.indexOf(a) + 1 || 99) - (LEVEL_ORDER.indexOf(b) + 1 || 99))], [courses]);
  const hasPaid = useMemo(() => courses.some(c => getPricing(c).kind === 'paid'), [courses]);
  const filtered = useMemo(() => {
    const list = courses.filter(c => (level === 'All' || c.level === level) && matchesCourse(c, query));
    if (sort === 'az') return [...list].sort((a, b) => a.title.localeCompare(b.title));
    if (sort === 'price-asc' || sort === 'price-desc') {
      const value = c => (getPricing(c).kind === 'paid' ? c.price : Infinity);
      return [...list].sort((a, b) => (sort === 'price-asc' ? value(a) - value(b) : value(b) - value(a)));
    }
    return [...list].sort((a, b) => Number(Boolean(b.featured)) - Number(Boolean(a.featured)));
  }, [courses, level, query, sort]);
  const countFor = item => (item === 'All' ? courses.length : courses.filter(c => c.level === item).length);
  const hasFilters = Boolean(level !== 'All' || query.trim());
  const clearFilters = () => { setLevel('All'); setQuery(''); };
  return <PageShell title="Courses" description="Step-by-step courses on technology, AI and digital systems.">
    <StoreHero eyebrow="Courses" title={<>Learn it, <em>step by step.</em></>} text="Structured courses on technology, AI and digital systems." stats={[[courses.length, 'Courses'], [levels.length - 1, 'Levels']]} />
    <section className="sf-catalog" aria-label="Course catalogue">
      <div className="sf-bar"><div className="container sf-bar-inner">
        <FilterTabs label="Course levels" items={levels} active={level} onChange={setLevel} countFor={countFor} />
        <div className="sf-controls"><ControlSelect icon="sort" label="Sort" value={sort} defaultValue="default" onChange={setSort} options={[['default', 'Recommended'], ['az', 'A – Z'], ...(hasPaid ? [['price-asc', 'Price: low to high'], ['price-desc', 'Price: high to low']] : [])]} /></div>
      </div></div>
      <div className="container sf-catalog-body">
        <div className="sf-results"><span>Showing <strong>{filtered.length}</strong> {filtered.length === 1 ? 'course' : 'courses'}{query.trim() && <> for “<b>{query.trim()}</b>”</>}{level !== 'All' && <> in {level}</>}</span>{hasFilters && <button className="clear-filters" type="button" onClick={clearFilters}>Clear filters <Icon name="close" /></button>}</div>
        {filtered.length ? <div className="sf-grid">{filtered.map((c, i) => <CourseCard course={c} index={i} key={c.slug || c.title} />)}</div> : <EmptyState text="No courses found." onClear={clearFilters} />}
      </div>
    </section>
  </PageShell>;
}

function AppsShelf() {
  const { apps } = useCatalog();
  return <section className="sf-shelf" id="apps-shelf"><div className="container">
    <div className="store-section-head"><div><span className="eyebrow">Apps</span><h2>Useful apps, made usable.</h2></div><a className="text-link" href="/apps">See all apps <Icon name="arrow" /></a></div>
    <div className="sf-apps-grid">{apps.slice(0, 4).map(item => <ApplicationCard key={item.id} application={item} />)}</div>
  </div></section>;
}

function ServicesBand() {
  const { divisions } = useCatalog();
  return <section className="sf-shelf sf-services"><div className="container">
    <div className="store-section-head"><div><span className="eyebrow">Services</span><h2>Need something built?</h2></div><a className="text-link" href="/services">Explore services <Icon name="arrow" /></a></div>
    <div className="sf-service-grid">{divisions.map((division, index) => <a href={`/services/${division.slug}`} className="sf-service" key={division.id}><span>0{index + 1}</span><h3>{division.name}</h3><p>{division.description}</p><Icon name="arrow" /></a>)}</div>
  </div></section>;
}

function Home() {
  const { products, apps } = useCatalog();
  useEffect(() => {
    const path = currentPath();
    let hash = window.location.hash;
    if (!hash && path === '/resources') hash = '#catalog';
    if (hash === '#courses') { window.location.replace('/courses'); return undefined; } // old links
    if (!hash && searchStore.q) hash = '#catalog';
    if (path !== '/' || hash !== window.location.hash) window.history.replaceState({}, '', `/${window.location.search}${hash}`);
    if (hash) { const timer = window.setTimeout(() => scrollToId(hash.slice(1)), 60); return () => window.clearTimeout(timer); }
    return undefined;
  }, []);
  return <PageShell title="Yusuf Aiman Hub | Technology Ebooks, Infographics & Cheat Sheets" description="Find ebooks, infographics, cheat sheets, courses, apps and services that make technology, software and IT easier to understand.">
    <div className="storefront-home">
      <StoreHero eyebrow="Resource hub" title={<>Technology, <em>made simple.</em></>} text="Ebooks, infographics and cheat sheets in one place." stats={[[products.length, 'Resources'], [new Set(products.map(p => p.category)).size, 'Formats'], [apps.length, 'Apps']]} />
      <Catalog />
      <AppsShelf />
      <ServicesBand />
    </div>
  </PageShell>;
}


function PageIntro({ eyebrow, title, text, actions }) { return <section className="page-intro"><div className="container page-intro-inner"><span className="eyebrow">{eyebrow}</span><h1>{title}</h1><p>{text}</p>{actions && <div className="page-intro-actions">{actions}</div>}</div></section>; }
function EmptyState({ text, onClear }) { return <div className="empty-state"><Icon name="search" /><h3>{text}</h3><p>Try another keyword or clear your filters.</p>{onClear && <button className="empty-clear" type="button" onClick={onClear}>Clear filters <Icon name="close" /></button>}</div>; }

function ProductDetail({ product }) {
  const pricing = getPricing(product);
  const isAvailable = pricing.kind !== 'soon';
  return <PageShell title={product.title}>
    <section className="detail-hero">
      <div className="container">
        <nav className="breadcrumbs" aria-label="Breadcrumb"><a href="/#catalog">Resources</a><span>›</span><span>{product.category}</span><span>›</span><strong>{product.title}</strong></nav>
        <div className="detail-grid"><div><span className="eyebrow">{product.category} / {product.type}</span><h1>{product.title}</h1><p className="detail-lede">{product.description} Written in clear language with visuals that make complex ideas easier to understand.</p><CardTags product={product} className="detail-tags" /><div className="detail-buy"><span className={`detail-price is-${pricing.kind}`}>{pricing.label}</span><ProductAction product={product} /><ShareButton title={product.title} path={`/resources/${product.slug}`} label /></div></div><ProductVisual product={product} large /></div>
      </div>
    </section>
    {!isAvailable && <>
      <section id="included" className="section"><div className="container"><SectionHeading eyebrow="What you get" title="One idea explained from several angles." text="Each format helps you read, see and reuse the idea according to your needs." /><div className="feature-columns"><InfoCard number="01" title="Visual breakdown" text="Diagrams and comparisons that give structure to abstract concepts."/><InfoCard number="02" title="Practical context" text="Examples that connect technology ideas to real situations."/><InfoCard number="03" title="Easy to revisit" text="A clean structure you can return to whenever you need it."/></div></div></section>
      <section className="section section-blue"><div className="container detail-story"><div><span className="eyebrow">The approach</span><h2>Clarity is a design choice.</h2></div><div><p>Good explanations do more than shorten terminology. They show relationships, add context and leave you with understanding you can use.</p><div className="process-row"><span>Concept</span><i>→</i><span>Context</span><i>→</i><span>Confidence</span></div></div></div></section>
      <section className="section"><div className="container"><div className="purchase-panel"><div><span className="eyebrow">Next step</span><h2>Ready when you are.</h2><p>Register your interest to receive more information when this resource is ready to explore.</p></div><div className="purchase-side"><ProductAction product={product} /></div></div></div></section>
    </>}
  </PageShell>;
}

const initials = text => text.split(/\s+/).filter(word => /^[A-Za-z0-9]/.test(word)).slice(0, 2).map(word => word[0].toUpperCase()).join('');

function CourseDetail({ course }) {
  const pricing = getPricing(course);
  const { courses } = useCatalog();
  const others = courses.filter(c => c.slug !== course.slug).slice(0, 3);
  return <PageShell title={course.title} description={course.description}>
    <section className="detail-hero">
      <div className="container">
        <nav className="breadcrumbs" aria-label="Breadcrumb"><a href="/courses">Courses</a><span>›</span><span>{course.level}</span><span>›</span><strong>{course.title}</strong></nav>
        <div className="detail-grid"><div><span className="eyebrow">Course / {course.level}</span><h1>{course.title}</h1><p className="detail-lede">{course.description}</p>{course.topics.length > 0 && <div className="card-tags detail-tags">{course.topics.slice(0, 4).map(topic => <span className="card-tag" key={topic}>{topic}</span>)}</div>}<div className="detail-buy"><span className={`detail-price is-${pricing.kind}`}>{pricing.label}</span><ProductAction product={course} /><ShareButton title={course.title} path={coursePath(course)} label /></div></div><ProductVisual product={{ ...course, category: course.level, mark: initials(course.title), tone: 'navy' }} large /></div>
      </div>
    </section>
    {course.topics.length > 0 && <section className="section"><div className="container"><ServiceListSection eyebrow="What you will learn" title="Topics covered." items={course.topics} /></div></section>}
    {others.length > 0 && <section className="section related-services-section"><div className="container"><SectionHeading eyebrow="More courses" title="Keep learning." action={<a className="text-link" href="/courses">All courses <Icon name="arrow" /></a>} /><div className="sf-grid">{others.map((c, i) => <CourseCard course={c} index={i} key={c.slug} />)}</div></div></section>}
  </PageShell>;
}

function AppDetail({ application }) {
  const { apps } = useCatalog();
  const available = isAppAvailable(application);
  const related = apps.filter(app => app.slug !== application.slug && app.category === application.category).slice(0, 4);
  return <PageShell title={application.name} description={application.description}>
    <section className="detail-hero">
      <div className="container">
        <nav className="breadcrumbs" aria-label="Breadcrumb"><a href="/apps">Apps</a><span>›</span><span>{application.category}</span><span>›</span><strong>{application.name}</strong></nav>
        <div className="detail-grid"><div><span className="eyebrow">App / {application.category}</span><h1>{application.name}</h1><p className="detail-lede">{application.description}</p><div className="detail-buy"><span className={`detail-price ${available ? 'is-free' : 'is-soon'}`}>{available ? 'Available' : 'Coming soon'}</span><AppAction application={application} /><ShareButton title={application.name} path={appPath(application)} label /></div></div><div className="app-detail-visual"><div className="application-logo-frame"><img src={application.logo} alt={`${application.name} logo`} /></div></div></div>
      </div>
    </section>
    {related.length > 0 && <section className="section related-services-section"><div className="container"><SectionHeading eyebrow={`More in ${application.category}`} title="Similar apps." action={<a className="text-link" href="/apps">All apps <Icon name="arrow" /></a>} /><div className="applications-grid">{related.map(app => <ApplicationCard key={app.id} application={app} />)}</div></div></section>}
  </PageShell>;
}

function InfoCard({ number, title, text }) { return <div className="info-card"><span className="info-number">{number}</span><h3>{title}</h3><p>{text}</p></div>; }


function AppsPage() {
  const [query, setQuery] = useSearch();
  const { apps: applications } = useCatalog();
  const applicationCategories = useMemo(() => ['All', ...new Set(applications.map(app => app.category))], [applications]);
  const [category, setCategory] = useState('All');
  const [sort, setSort] = useState('default');
  const filtered = useMemo(() => {
    const list = applications.filter(app => (category === 'All' || app.category === category) && matchesApp(app, query));
    return sort === 'az' ? [...list].sort((a, b) => a.name.localeCompare(b.name)) : list;
  }, [applications, category, query, sort]);
  const countFor = item => (item === 'All' ? applications.length : applications.filter(app => app.category === item).length);
  const hasFilters = Boolean(category !== 'All' || query.trim());
  const clearFilters = () => { setCategory('All'); setQuery(''); };
  return <PageShell title="Apps" description="Simple apps for everyday work, learning and creativity.">
    <StoreHero eyebrow="Apps" title={<>Useful ideas, <em>made usable.</em></>} text="Simple apps for everyday tasks." stats={[[applications.length, 'Apps'], [applicationCategories.length - 1, 'Categories']]} />
    <section className="sf-catalog" aria-label="App catalogue">
      <div className="sf-bar"><div className="container sf-bar-inner">
        <FilterTabs label="App categories" items={applicationCategories} active={category} onChange={setCategory} countFor={countFor} />
        <div className="sf-controls"><ControlSelect icon="sort" label="Sort" value={sort} defaultValue="default" onChange={setSort} options={[['default', 'Recommended'], ['az', 'A – Z']]} /></div>
      </div></div>
      <div className="container sf-catalog-body">
        <div className="sf-results"><span>Showing <strong>{filtered.length}</strong> {filtered.length === 1 ? 'app' : 'apps'}{query.trim() && <> for “<b>{query.trim()}</b>”</>}{category !== 'All' && <> in {category}</>}</span>{hasFilters && <button className="clear-filters" type="button" onClick={clearFilters}>Clear filters <Icon name="close" /></button>}</div>
        {filtered.length ? <div className="applications-grid">{filtered.map(app => <ApplicationCard key={app.id} application={app} />)}</div> : <EmptyState text="No apps found." onClear={clearFilters} />}
      </div>
    </section>
  </PageShell>;
}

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
  return <PageShell title="Search" description="Search resources, apps, courses and services.">
    <StoreHero eyebrow="Search" title={q ? <>Results for <em>“{q}”</em></> : <>Search <em>everything.</em></>} text={q ? `${results.total} ${results.total === 1 ? 'result' : 'results'} across resources, apps, courses and services.` : 'Type in the search bar above.'} />
    <div className="container sf-search-body">
      {q && !results.total && <EmptyState text={`Nothing matches “${q}”.`} onClear={() => setQuery('')} />}
      <SearchSection label="Resources" count={results.resources.length} href="/#catalog" linkLabel="All resources"><div className="sf-grid">{results.resources.map((p, i) => <StoreCard key={p.slug} product={p} index={i} />)}</div></SearchSection>
      <SearchSection label="Apps" count={results.apps.length} href="/apps" linkLabel="All apps"><div className="applications-grid">{results.apps.map(app => <ApplicationCard key={app.id} application={app} />)}</div></SearchSection>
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
    <div className="sf-card-body"><h3><a href={href}>{item.name}</a></h3><p>{item.shortDescription}</p></div>
    <div className="sf-card-foot">{item.priceFrom > 0 ? <span className="sf-price is-paid">From {formatPrice(item.priceFrom, item.currency)}</span> : <span className="sf-price is-soon">By quote</span>}<div className="sf-card-actions"><ShareButton title={item.name} path={href} /><a className="button button-primary" href={href}>Details <Icon name="arrow" /></a></div></div>
  </motion.article>;
}

function ServiceListSection({ eyebrow, title, items, className = '' }) {
  return <section className={`service-detail-section ${className}`}><span className="eyebrow">{eyebrow}</span><h2>{title}</h2><div className="service-bullet-list">{items.map(item => <div className="service-bullet" key={item}><Icon name="check" /><span>{item}</span></div>)}</div></section>;
}

function ServiceCTA({ serviceName }) {
  return <section className="service-final-cta"><div className="container service-final-cta-inner"><div><span className="eyebrow eyebrow-light">Start with a clear conversation</span><h2>Have a project in mind?</h2><p>Tell us what you are trying to build. We will discuss your requirements and identify a suitable approach.</p></div><div className="service-final-actions"><WhatsAppButton serviceName={serviceName}>Discuss Your Project on WhatsApp</WhatsAppButton></div></div></section>;
}

function ServicesPage({ initialDivision = 'All' }) {
  const [query, setQuery] = useSearch();
  const { services: serviceCatalog, divisions: serviceDivisions } = useCatalog();
  const [division, setDivisionState] = useState(initialDivision);
  const [sort, setSort] = useState('default');
  const tabs = useMemo(() => ['All', ...serviceDivisions.map(d => d.id)], [serviceDivisions]);
  const countFor = id => (id === 'All' ? serviceCatalog.length : serviceCatalog.filter(item => item.division === id).length);
  // Keep the URL in step with the tab so /services/<division> stays shareable.
  const setDivision = id => {
    setDivisionState(id);
    const slug = serviceDivisions.find(d => d.id === id)?.slug;
    window.history.replaceState({}, '', `${slug ? `/services/${slug}` : '/services'}${window.location.search}`);
  };
  const filtered = useMemo(() => {
    const list = serviceCatalog.filter(item => (division === 'All' || item.division === division) && matchesService(item, query));
    return sort === 'az' ? [...list].sort((a, b) => a.name.localeCompare(b.name)) : list;
  }, [serviceCatalog, division, query, sort]);
  const hasFilters = Boolean(division !== 'All' || query.trim());
  const clearFilters = () => { setDivision('All'); setQuery(''); };
  return <PageShell title="Services" description="Websites, web apps, desktop software and mobile apps, built to scope.">
    <StoreHero eyebrow="Services" title={<>Build something <em>that works.</em></>} text="Websites, apps and software, built to scope." stats={[[serviceCatalog.length, 'Services'], [serviceDivisions.length, 'Categories']]} />
    <section className="sf-catalog" aria-label="Service catalogue">
      <div className="sf-bar"><div className="container sf-bar-inner">
        <FilterTabs label="Service categories" items={tabs} active={division} onChange={setDivision} countFor={countFor} labelFor={divisionLabel} />
        <div className="sf-controls"><ControlSelect icon="sort" label="Sort" value={sort} defaultValue="default" onChange={setSort} options={[['default', 'Recommended'], ['az', 'A – Z']]} /></div>
      </div></div>
      <div className="container sf-catalog-body">
        <div className="sf-results"><span>Showing <strong>{filtered.length}</strong> {filtered.length === 1 ? 'service' : 'services'}{query.trim() && <> for “<b>{query.trim()}</b>”</>}{division !== 'All' && <> in {divisionLabel(division)}</>}</span>{hasFilters && <button className="clear-filters" type="button" onClick={clearFilters}>Clear filters <Icon name="close" /></button>}</div>
        {filtered.length ? <div className="sf-grid">{filtered.map((item, i) => <ServiceCard item={item} index={i} key={item.code} />)}</div> : <EmptyState text="No services found." onClear={clearFilters} />}
      </div>
    </section>
    <ServiceCTA serviceName="a digital project" />
  </PageShell>;
}

function ServiceDetailPage({ item, division }) {
  const { services } = useCatalog();
  const relatedServices = item.relatedServices.map(code => services.find(s => s.code === code)).filter(Boolean);
  return <PageShell title={item.name} description={item.shortDescription}>
    <section className="service-detail-hero"><div className="container"><ServiceBreadcrumbs division={division} item={item} /><div className="service-detail-hero-content"><span className="eyebrow">{item.code} / {division.name}</span><h1>{item.name}</h1><p>{item.shortDescription}</p>{item.priceFrom > 0 && <p className="service-price-line">From <strong>{formatPrice(item.priceFrom, item.currency)}</strong> · final quote depends on scope</p>}<div className="hero-actions"><WhatsAppButton serviceName={item.name}>Discuss This Project</WhatsAppButton><ShareButton title={item.name} path={servicePath(item)} label /></div></div></div></section>
    <section className="service-detail-main"><div className="container service-detail-layout"><div className="service-detail-primary"><ServiceListSection eyebrow="Overview" title="What this service does." items={[item.overview]} className="service-overview" /><ServiceListSection eyebrow="What we can build" title="A scope shaped around the real need." items={item.capabilities} /><ServiceListSection eyebrow="Typical deliverables" title="What you may receive." items={item.deliverables} /></div><aside className="service-detail-aside"><ServiceListSection eyebrow="Who this is for" title="A good fit for teams that need." items={item.suitableFor} /><ServiceListSection eyebrow="Scope considerations" title="Things to clarify early." items={item.scopeConsiderations} /></aside></div></section>
    {relatedServices.length > 0 && <section className="section related-services-section"><div className="container"><SectionHeading eyebrow="Related services" title="Explore nearby solutions." text="These services may be useful depending on your requirements and project direction." /><div className="sf-grid">{relatedServices.map((related, i) => <ServiceCard item={related} index={i} key={related.code} />)}</div></div></section>}
    <ServiceCTA serviceName={item.name} />
  </PageShell>;
}

function ContactPage() { const [sent, setSent] = useState(false); const [error, setError] = useState(''); function submit(e) { e.preventDefault(); const data = new FormData(e.currentTarget); if (!data.get('name') || !data.get('email') || !data.get('message')) { setError('Please enter your name, email and message before sending.'); return; } setError(''); setSent(true); } return <PageShell title="Contact"><PageIntro eyebrow="Contact" title={<>Let’s make something <em>clear.</em></>} text="Have a question, idea or context to discuss? Send a message and I will take a look." /><section className="section section-after-intro"><div className="container contact-grid"><div className="contact-aside"><span className="eyebrow">Get in touch</span><h2>Start with a short story.</h2><p>This form is ready to connect to an email service or backend when the final workflow is decided.</p><div className="contact-detail"><span><Icon name="mail" /></span><div><b>Email</b><a href="mailto:hello@yusufaiman.me">hello@yusufaiman.me</a></div></div></div><form className="contact-form" onSubmit={submit} noValidate>{sent ? <div className="success-state"><span className="success-icon"><Icon name="check" /></span><h2>Your message is ready.</h2><p>In production, this message will be sent through the connected email service or backend.</p><Button href="/">Back to home</Button></div> : <><label>Name<input name="name" placeholder="Your name" /></label><label>Email<input name="email" type="email" placeholder="you@example.com" /></label><label>Subject<input name="subject" placeholder="What would you like to discuss?" /></label><label>Message<textarea name="message" rows="5" placeholder="Write your message here..." /></label>{error && <p className="form-error">{error}</p>}<Button type="submit">Send message</Button></>}</form></div></section></PageShell>; }

function FAQPage() { const faqs = [['How do the learning resources work?', 'Each resource is structured as content you can explore, revisit and use to build a clearer understanding.'], ['Are all resources free?', 'No. Some resources are free to download and some are paid. The price is shown on every resource card and product page.'], ['Can I hire you for a project?', 'Yes. Browse the Services page, then send a short brief through WhatsApp or the Contact page.'], ['Is this a course platform?', 'It is a technology education hub with resources, learning paths and practical explanations. Full courses will be added when the content is ready.'], ['Can I suggest a topic?', 'Yes. Topic suggestions help keep the content close to the real questions people are trying to answer.']]; const [open, setOpen] = useState(0); return <PageShell title="FAQ"><PageIntro eyebrow="Frequently asked" title={<>Questions that often <em>come up.</em></>} text="Short answers about the hub, its content and how to get started." /><section className="section section-after-intro"><div className="container faq-list">{faqs.map(([q, a], i) => <div className={`faq-item ${open === i ? 'open' : ''}`} key={q}><button onClick={() => setOpen(open === i ? -1 : i)} aria-expanded={open === i}><span>0{i + 1}</span><b>{q}</b><Icon name="chevron" /></button>{open === i && <div className="faq-answer"><p>{a}</p></div>}</div>)}</div></section></PageShell>; }

function SimplePage({ title, eyebrow, heading, text }) { return <PageShell title={title}><PageIntro eyebrow={eyebrow} title={heading} text={text} /><section className="section section-after-intro"><div className="container legal-copy"><h2>Important note</h2><p>This page is an early content framework for the Yusuf Aiman Digital Hub. Official content and final terms should be reviewed before the site launches in production.</p><p>Use the Contact page for questions while the full information is being prepared.</p></div></section></PageShell>; }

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
  return <CoursesPage />;
}

function AppRoute({ slug }) {
  const { apps, settled } = useCatalog();
  const application = apps.find(app => app.slug === slug);
  if (application) return <AppDetail application={application} />;
  if (!settled) return <LoadingPage label="Loading app" />;
  window.history.replaceState({}, '', '/apps');
  return <AppsPage />;
}

// A service added in the admin may not be in the offline copy yet: wait for the live catalog first.
function ServiceRoute({ division, slug }) {
  const { services, settled } = useCatalog();
  const item = services.find(service => service.division === division.id && service.slug === slug);
  if (item) return <ServiceDetailPage item={item} division={division} />;
  if (!settled) return <PageShell title="Loading"><section className="section"><div className="container sf-loading" aria-busy="true"><span className="eyebrow">Loading service</span></div></section></PageShell>;
  return <ServicesPage initialDivision={division.id} />;
}

function ServicesRoute({ divisionSlug, slug }) {
  const { divisions, settled } = useCatalog();
  const aliases = { web: 'website-development', desktop: 'desktop-software', mobile: 'mobile-applications' };
  const division = divisions.find(entry => entry.slug === (aliases[divisionSlug] || divisionSlug));
  if (!division) return settled ? <ServicesPage /> : <PageShell title="Loading"><section className="section"><div className="container sf-loading" aria-busy="true"><span className="eyebrow">Loading services</span></div></section></PageShell>;
  if (!slug) return <ServicesPage key={division.id} initialDivision={division.id} />;
  return <ServiceRoute division={division} slug={slug} />;
}

function App() {
  const path = window.location.pathname.replace(/\/$/, '') || '/';
  const segments = path.split('/').filter(Boolean);
  if (segments[0] === 'admin') return <React.Suspense fallback={null}><AdminApp /></React.Suspense>;
  if (path === '/') return <Home />;
  if (path === '/resources') return <Home />;
  if (path.startsWith('/resources/')) return <ResourceRoute slug={path.split('/')[2]} />;
  if (path === '/products') return <LegacyProductsRedirect />;
  if (path.startsWith('/products/')) return <LegacyProductsRedirect slug={path.split('/')[2]} />;
  if (path === '/courses') return <CoursesPage />;
  if (segments[0] === 'courses' && segments[1]) return <CourseRoute slug={decodeURIComponent(segments[1])} />;
  if (path === '/apps') return <AppsPage />;
  if (segments[0] === 'apps' && segments[1]) return <AppRoute slug={decodeURIComponent(segments[1])} />;
  if (path === '/search') return <SearchPage />;
  if (segments[0] === 'services') {
    if (segments.length === 1) return <ServicesPage />;
    return <ServicesRoute divisionSlug={segments[1]} slug={segments[2]} />;
  }
  if (path === '/about') { window.history.replaceState({}, '', '/'); return <Home />; }
  if (path === '/contact') return <ContactPage />;
  if (path === '/faq') return <FAQPage />;
  if (path === '/privacy-policy') return <SimplePage title="Privacy Policy" eyebrow="Legal" heading={<>Privacy, explained with <em>care.</em></>} text="A short privacy policy framework for this hub." />;
  if (path === '/terms') return <SimplePage title="Terms" eyebrow="Legal" heading={<>Simple terms for a <em>clear experience.</em></>} text="A short terms framework for using this hub." />;
  return <Home />;
}

createRoot(document.getElementById('root')).render(<MotionConfig reducedMotion="user"><App /></MotionConfig>);
