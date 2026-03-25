import Link from "next/link";

export default function NotFound() {
  return (
    <div className="nf">
      <h1 className="nf-title">404</h1>
      <p className="nf-desc">This short link doesn&apos;t exist or has expired.</p>
      <Link href="/" className="nf-link">
        ← Back home
      </Link>
      <style>{`
        .nf {
          min-height: 100vh;
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          gap: 1rem;
          padding: 2rem;
          text-align: center;
        }
        .nf-title {
          font-size: clamp(3rem, 10vw, 5rem);
          font-weight: 800;
          letter-spacing: -0.05em;
          color: var(--accent);
        }
        .nf-desc {
          font-family: var(--mono);
          font-size: 0.9rem;
          color: var(--muted);
          max-width: 320px;
        }
        .nf-link {
          margin-top: 0.5rem;
          font-family: var(--sans);
          font-weight: 600;
          color: var(--text);
          text-decoration: none;
          border-bottom: 1px solid var(--border);
          padding-bottom: 2px;
        }
        .nf-link:hover {
          color: var(--accent);
          border-color: var(--accent);
        }
      `}</style>
    </div>
  );
}
