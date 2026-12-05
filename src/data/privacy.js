// The hub's privacy policy (/privacy-policy), as Markdown rendered by lib/content.js.
// It describes what the code does: keep it true when tracking (lib/track.js), the newsletter box, embeds or the
// services behind the hub change, and update PRIVACY_UPDATED. The portfolio has its own copy (src/data/privacy.ts).
export const PRIVACY_UPDATED = '5 December 2026';
export const PRIVACY_EMAIL = 'myusufaiman05@gmail.com';

export const PRIVACY_MARKDOWN = `
This policy explains what the Yusuf Aiman Hub (hub.yusufaiman.me) collects when you use it, why, and what you can do about it. The hub is run by me, Yusuf Aiman, an individual based in Cyberjaya, Malaysia. I handle personal data in line with Malaysia's Personal Data Protection Act 2010 (PDPA).

## The short version

- You can browse the hub and download free resources without giving any personal details.
- I count visits anonymously to see which resources help people. No names, no IP addresses, no advertising trackers.
- If you join the newsletter, I keep your email address only to send it, until you unsubscribe.
- I never sell, rent or share your details for advertising.
- The hub sets no cookies of its own.

## What I collect and why

### Visit statistics

When you open a page, download a free resource, tap Buy, open an app or start a WhatsApp enquiry, the hub records an anonymous event so I can see what is useful and improve it. Each event holds:

- what happened, and on which page or item;
- a random visit ID that lives only in your browser tab and is deleted when you close it;
- the website you came from (the domain only, such as google.com), on the first page of a visit;
- a campaign label, if the link you arrived by has one (for example, a link in one of my blog articles);
- your device type: mobile, tablet or desktop;
- the date and time.

These events do not include your IP address, name, email, precise location or a browser fingerprint, and I cannot use them to identify you. Visits from search engines and other bots are not counted.

**Turn it off:** open any page with \`?notrack=1\` at the end of the address, for example hub.yusufaiman.me/?notrack=1. Your browser then sends no statistics until you open a page with \`?notrack=0\`.

### Newsletter

If you leave your email address in the download box, I store:

- your email address and language;
- the page you signed up from;
- whether you have confirmed, and when you subscribed or unsubscribed;
- a random code used in your confirm and unsubscribe links.

You first get one email asking you to confirm, and nothing else is sent until you do. Every newsletter has a one-click unsubscribe link. Signing up is optional: “No thanks, just download” gives you the file without it.

### WhatsApp enquiries and purchases

Service enquiries open WhatsApp, and paid resources and courses open the payment provider's checkout page. What you send there is handled by WhatsApp (Meta) or that provider under their own privacy policies. The hub itself only records, anonymously, that the button was tapped. I use what you send me on WhatsApp only to reply to your enquiry and deliver what you asked for.

## What is stored on your device

The hub sets no cookies of its own. It keeps a few small items in your browser's storage so the site works the way you left it:

- your light or dark theme, and grid or list view;
- whether you have joined the newsletter, so the download box does not ask again;
- a copy of the catalogue, so pages open faster;
- the visit ID, the website you came from and the campaign, for the statistics above (in tab storage, cleared when you close the tab);
- your choice to turn statistics off, if you made it.

You can clear these at any time in your browser settings.

## Services that help run the hub

- **Vercel** hosts the website.
- **Supabase** stores the catalogue, the newsletter list and the visit statistics, and runs the newsletter.
- **Resend** sends the newsletter emails.
- **Google Fonts** supplies the fonts, so your browser connects to Google to download them.
- **YouTube and social platforms** (Instagram, Facebook, Threads, TikTok, X and LinkedIn): videos and posts embedded in a page load from them. YouTube videos use its privacy-enhanced mode (youtube-nocookie.com). These platforms may set their own cookies and collect data when their content loads.

Like any website, these providers see your IP address when they deliver something to your browser, and may keep it for a short time in their security logs. Some of them process data outside Malaysia. I use established providers that protect the data they handle.

## How long I keep it

- **Visit statistics:** kept so I can compare traffic over time. They do not identify you.
- **Newsletter:** while you are subscribed. If you unsubscribe, your address stays marked as unsubscribed so you are never emailed again. Ask me and I will delete it completely.
- **WhatsApp messages:** as long as needed to deal with your enquiry.

## Your rights

Under the PDPA you can:

- ask what personal data I hold about you, and for a copy of it;
- ask me to correct it;
- withdraw your consent, for example by unsubscribing, and ask me to delete your data;
- ask me to stop using it in a way that causes you damage or distress.

Email me at [${PRIVACY_EMAIL}](mailto:${PRIVACY_EMAIL}) and I will reply within 21 days. If you are not satisfied with my answer, you can complain to Malaysia's Personal Data Protection Commissioner ([pdp.gov.my](https://www.pdp.gov.my)).

## Keeping it safe

The hub is served only over HTTPS. The newsletter list and the statistics can be read only by me, through a sign-in protected admin, and the database's access rules stop anyone else from reading them.

## Children

The hub is for a general audience and is not aimed at children under 13. If you believe a child has given me their email address, contact me and I will delete it.

## Changes

If I change this policy, I will update this page and the date at the top.

## Contact

Questions about this policy or your data: [${PRIVACY_EMAIL}](mailto:${PRIVACY_EMAIL}). My portfolio and blog have their own policy at [yusufaiman.me/privacy-policy](https://www.yusufaiman.me/privacy-policy).
`;
