// Titles and descriptions for the hub's main pages. Used by the app (setHead) and by scripts/prerender.mjs,
// so the HTML crawlers fetch and the page people see always agree.
export const SITE_URL = 'https://hub.yusufaiman.me';
export const SITE_NAME = 'Yusuf Aiman Hub';

export const PAGE_SEO = {
  resources: { path: '/', title: 'Yusuf Aiman Hub | Technology Ebooks, Infographics & Cheat Sheets', description: 'Free and paid technology ebooks, infographics and cheat sheets by Yusuf Aiman that make software, IT and digital topics easier to understand.' },
  courses: { path: '/courses', title: 'Technology Courses | Yusuf Aiman Hub', description: 'Practical technology courses by Yusuf Aiman: clear, structured lessons on software, IT and digital skills for beginners and beyond.' },
  apps: { path: '/apps', title: 'Apps & Tools | Yusuf Aiman Hub', description: 'Web and mobile apps and tools built by Yusuf Aiman and Omni Systems Technology to make everyday work simpler.' },
  services: { path: '/services', title: 'Website, App & Software Development Services in Malaysia | Yusuf Aiman Hub', description: 'Website development, web and mobile apps, business systems and digital services in Malaysia by Yusuf Aiman. Clear scope, honest pricing and a short brief to get started.' },
  faq: { path: '/faq', title: 'FAQ | Yusuf Aiman Hub', description: 'Answers about the Yusuf Aiman Hub: how the resources work, which are free, hiring Yusuf for a project and suggesting topics.' },
  contact: { path: '/contact', title: 'Contact | Yusuf Aiman Hub', description: 'Contact Yusuf Aiman about resources, courses, apps or a website, app or software project.' },
  privacy: { path: '/privacy-policy', title: 'Privacy Policy | Yusuf Aiman Hub', description: 'What the Yusuf Aiman Hub collects, why, and your rights: anonymous visit statistics, an optional newsletter, no advertising trackers and no cookies of its own.' },
  terms: { path: '/terms', title: 'Terms | Yusuf Aiman Hub', description: 'How you can use the Yusuf Aiman Hub: free resources, paid resources and courses, apps and services, refunds, and your rights.' },
  search: { path: '/search', title: 'Search | Yusuf Aiman Hub', description: 'Search resources, apps, courses and services.' },
};

// A short admin description is topped up with one line about what the item is, so search snippets have enough to show.
// The app (setHead) and scripts/prerender.mjs both use these, so the two always agree.
const topUp = (text, extra) => {
  const clean = String(text || '').trim();
  return clean.length < 110 ? `${clean.replace(/\.?$/, '.')} ${extra}`.trim() : clean;
};
// The SEO title and meta description written in the admin win; empty fields fall back to these.
const own = (value, fallback) => String(value || '').trim() || fallback;
export const resourceDescription = p => own(p.seoDescription, topUp(p.description, `${p.type || 'Resource'} by Yusuf Aiman on ${p.category || 'technology'}, made easy to understand.`));
export const courseDescription = c => own(c.seoDescription, topUp(c.description, `A ${String(c.level || 'practical').toLowerCase()} technology course by Yusuf Aiman.`));
export const appDescription = a => own(a.seoDescription, topUp(a.description, `${a.category ? `A ${a.category.toLowerCase()} app` : 'An app'} by Yusuf Aiman and Omni Systems Technology.`));
export const serviceDescription = s => own(s.seoDescription, s.shortDescription && s.overview ? `${s.shortDescription} ${s.overview}` : (s.shortDescription || s.overview || ''));
export const resourceTitle = p => own(p.seoTitle, p.title);
export const courseTitle = c => own(c.seoTitle, c.title);
export const appTitle = a => own(a.seoTitle, a.name);
export const serviceTitle = s => own(s.seoTitle, `${s.name} in Malaysia`);
