import { ArrowUpRight, ScanSearch } from "lucide-react";
import Link from "next/link";

export default function BrandPanel() {
  return (
    <section className="brand-panel" aria-label="Refound campus lost and found">
      <Link className="portal-logo brand-logo" href="/" aria-label="Refound home">
        <ScanSearch size={28} strokeWidth={1.4} />
        refound.
      </Link>

      <div className="brand-copy">
        <p className="hero-label">UOL lost &amp; found network</p>
        <h1 className="editorial cinematic-heading">
          Lost isn’t the end
          <br />
          of the <em>story.</em>
        </h1>
        <p className="hero-description">
          A smarter, faster way for students to recover the things that matter on campus.
        </p>
        <div className="brand-note">
          <span className="brand-note-icon"><ScanSearch size={19} /></span>
          <span><strong>Made for campus</strong><small>One place to report, search and reconnect.</small></span>
          <ArrowUpRight size={18} />
        </div>
      </div>

      <p className="brand-footer">The University of Lahore · Student community</p>
    </section>
  );
}
