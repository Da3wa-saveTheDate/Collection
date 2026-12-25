/**
 * Vercel Routing Middleware: Ajwaa's own designs open only inside the gallery's
 * preview. A direct link goes to that preview, and files asked for from outside
 * the site are refused. Other hosts ignore this file and rely on protect.js.
 *
 * This raises the effort of copying; request headers can still be forged.
 */

// Written by scripts/protect-designs.mjs.
// <protected>
export const config = { matcher: [
  "/winter-palace(.*)",
  "/sponse-wedding(.*)",
  "/celestial-love(.*)",
  "/desert-rose(.*)",
  "/emerald-noir(.*)",
  "/cherry-blossom(.*)",
  "/midnight-garden(.*)",
  "/royal-blue(.*)",
  "/coral-sunset(.*)",
  "/olive-sage(.*)",
  "/velvet-theatre(.*)",
  "/adamfarah12(.*)",
  "/karim-somia(.*)",
  "/mohamed-farah(.*)",
  "/omar-laila(.*)",
  "/omarlayla(.*)",
  "/zeyad-lara-wedd(.*)",
  "/selim-menna-wedding(.*)",
  "/yassersalma(.*)",
  "/maya-youssef-engagement(.*)",
  "/emerald-gold(.*)",
  "/garden-bloom(.*)",
  "/midnight-stars(.*)",
  "/video-invitation-1(.*)",
  "/invitation-card-1(.*)",
  "/invitation-card-2(.*)",
  "/invitation-card-3(.*)",
  "/invitation-card-4(.*)",
  "/invitation-card-5(.*)",
  "/invitation-fan-1(.*)",
  "/invitation-fan-2(.*)",
  "/invitation-fan-3(.*)",
  "/assets/video_invitation_3.mp4",
  "/assets/video_invitation_4.mp4",
  "/assets/video_invitation_5.mp4",
  "/assets/video_invitation_6.mp4",
  "/assets/video_invitation_7.mp4"
] };
const videos = {
  "/assets/video_invitation_3.mp4": "video-invitation-1",
  "/assets/video_invitation_4.mp4": "video-invitation-4",
  "/assets/video_invitation_5.mp4": "video-invitation-5",
  "/assets/video_invitation_6.mp4": "video-invitation-6",
  "/assets/video_invitation_7.mp4": "video-invitation-7"
};
// </protected>

const MEDIA = /\.(mp4|webm|mp3|m4a|wav|ogg)$/i;

export default function middleware(request) {
  const url = new URL(request.url);
  const folder = url.pathname.split('/')[1];
  const design = videos[url.pathname] ?? folder;
  const toPreview = () => new Response(null, {
    status: 307,
    headers: { location: `/?design=${encodeURIComponent(design)}`, 'cache-control': 'no-store' },
  });

  const site = request.headers.get('sec-fetch-site');
  const referer = request.headers.get('referer');
  // Browsers too old to send Sec-Fetch-* still send a referer.
  const fromOurSite = site ? site === 'same-origin' : Boolean(referer) && URL.canParse(referer) && new URL(referer).host === url.host;

  if (request.headers.get('sec-fetch-dest') === 'document') return toPreview();
  if (fromOurSite) return undefined; // carry on as normal

  const isPage = !/\.[a-z0-9]+$/i.test(url.pathname) || /\.html?$/i.test(url.pathname);
  if (isPage) return toPreview();
  // Some phones' video players send neither header; refusing them would break the preview.
  if (!site && !referer && MEDIA.test(url.pathname)) return undefined;
  return new Response('This file belongs to an Ajwaa design. See /copyright/', { status: 403, headers: { 'cache-control': 'no-store' } });
}
