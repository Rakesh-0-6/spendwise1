import type { Metadata } from "next";
import Link from "next/link";
import { headers } from "next/headers";
import { ArrowLeft, ArrowUpRight, Check, Download, FileText, Globe2, Presentation, QrCode, Smartphone } from "lucide-react";
import { Brand } from "@/components/shared/ui";
import { resolveSiteUrl } from "@/lib/site";

export const metadata: Metadata = {
  title: "Supervision Presentation & Website QR",
  description: "Download the professional SpendWise supervision presentation and a direct website QR code.",
};

const deckSections = [
  "Executive brief and prototype audit",
  "Information architecture and feature coverage",
  "System architecture and workspace data model",
  "Financial formulas and transaction integrity",
  "Budgets, analytics, exports and planning modules",
  "Insight methodology and interface system",
  "Privacy, validation and Render deployment",
  "Roadmap, evaluation and QR-enabled live access",
];

export const dynamic = "force-dynamic";

export default async function PresentationResourcesPage() {
  const siteUrl = resolveSiteUrl(await headers());
  return <main className="resource-page">
    <div className="resource-glow" />
    <header className="resource-header"><Link href="/" aria-label="Return to SpendWise dashboard"><Brand /></Link><Link href="/" className="resource-back"><ArrowLeft size={15} />Back to application</Link></header>
    <section className="resource-hero">
      <div className="resource-copy"><span className="eyebrow">Project supervision resources</span><h1>Present the work.<br /><em>Share the product.</em></h1><p>A professionally structured 17-slide review of SpendWise, plus a direct QR code for instant access to the live website.</p><div className="resource-proof"><span><Check size={14} />Real PDF format</span><span><Check size={14} />High-resolution QR</span><span><Check size={14} />No sign-in required</span></div><div className="resource-actions"><a className="button button-primary" href="/api/presentation" download><Download size={16} />Download PDF presentation</a><a className="button button-secondary" href="/api/qr" download="SpendWise-Website-QR.png"><QrCode size={16} />Download QR code</a></div><small className="resource-file-note">PDF · 17 slides · 16:9 landscape · generated with the current website link</small></div>
      <div className="resource-preview" aria-label="Presentation preview"><div className="deck-sheet deck-sheet-back" /><div className="deck-sheet deck-sheet-mid" /><div className="deck-sheet deck-sheet-front"><div className="deck-mini-brand">SPENDWISE / SUPERVISION</div><Presentation size={28} /><h2>SpendWise</h2><p>Product design · Engineering · Validation</p><div className="deck-mini-chart">{[42, 68, 51, 82, 63, 94, 76].map((height, index) => <i key={index} style={{ height: `${height}%` }} />)}</div><span>Understand your money. Make smarter decisions.</span></div></div>
    </section>
    <section className="resource-access-grid">
      <article className="resource-qr-card"><div className="resource-qr-image"><img src="/api/qr" alt={`QR code linking directly to ${siteUrl}`} width={320} height={320} /></div><div className="resource-qr-copy"><span className="eyebrow">Direct website access</span><h2>Scan with your phone.</h2><p>Open your camera, point it at this code, and tap the detected SpendWise link. No typing or additional app is required on most modern phones.</p><a href={siteUrl} target="_blank" rel="noreferrer" className="resource-url"><Globe2 size={15} /><span>{siteUrl}</span><ArrowUpRight size={15} /></a><div className="resource-scan-steps"><span><Smartphone size={15} />iPhone: use the Camera app</span><span><Smartphone size={15} />Android: use Camera or Google Lens</span></div><a className="button button-primary" href="/api/qr" download="SpendWise-Website-QR.png"><Download size={15} />Save QR as PNG</a></div></article>
      <article className="resource-deck-contents"><span className="eyebrow">Inside the supervision deck</span><h2>A complete project narrative.</h2><p>The presentation explains not only what was built, but how the architecture, calculations, product decisions and limitations hold up under review.</p><ol>{deckSections.map((item, index) => <li key={item}><span>{String(index + 1).padStart(2, "0")}</span>{item}</li>)}</ol><a href="/api/presentation" className="text-link" download><FileText size={15} />Download the complete PDF<Download size={14} /></a></article>
    </section>
    <section className="resource-render-note"><div><span className="eyebrow">Deploying to your own Render URL?</span><h2>Update once. Regenerate both.</h2><p>After your Render deployment is live, add the environment variable below to the Web Service, using your real public URL. Redeploy, then download the PDF and QR code again.</p></div><div className="resource-env"><span>NEXT_PUBLIC_APP_URL</span><strong>https://your-app.onrender.com</strong><small>Replace the example with your actual Render domain. Previously downloaded QR images cannot change their destination.</small></div></section>
    <footer className="resource-footer"><Brand /><span>Professional supervision resources · Generated directly from the SpendWise application</span></footer>
  </main>;
}
