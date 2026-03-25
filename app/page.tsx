"use client";

import {
  useState,
  useRef,
  useEffect,
  useCallback,
  type MouseEvent,
} from "react";

interface ShortenResult {
  shortUrl: string;
  slug: string;
  originalUrl: string;
  clicks: number;
  createdAt: string;
  expiresAt?: string;
}

const STORAGE_KEY = "snip:recentLinks";
const MAX_SAVED_LINKS = 50;

function loadSavedLinks(): ShortenResult[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed) ? (parsed as ShortenResult[]) : [];
  } catch {
    return [];
  }
}

function persistLinks(links: ShortenResult[]) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(links));
}

/**
 * Primary left-click on same-origin short links would otherwise go through the
 * App Router client transition, which can surface the destination as a cancelled
 * fetch (e.g. Google Drive downloads). Modifiers / middle-click keep default
 * full navigation via href.
 */
function openShortUrlInNewTab(e: MouseEvent<HTMLAnchorElement>, url: string) {
  if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
  e.preventDefault();
  window.open(url, "_blank", "noopener,noreferrer");
}

export default function HomePage() {
  const [url, setUrl] = useState("");
  const [shortCode, setShortCode] = useState("");
  const [expiresIn, setExpiresIn] = useState<string>("");
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<ShortenResult | null>(null);
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);
  const [copiedSlug, setCopiedSlug] = useState<string | null>(null);
  const [statsSlug, setStatsSlug] = useState("");
  const [stats, setStats] = useState<ShortenResult | null>(null);
  const [statsError, setStatsError] = useState("");
  const [statsLoading, setStatsLoading] = useState(false);
  const [myLinks, setMyLinks] = useState<ShortenResult[]>([]);
  const [originPrefix, setOriginPrefix] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setMyLinks(loadSavedLinks());
    setOriginPrefix(
      (process.env.NEXT_PUBLIC_BASE_URL || window.location.origin).replace(
        /\/$/,
        ""
      )
    );
  }, []);

  const pushSavedLink = useCallback((item: ShortenResult) => {
    setMyLinks((prev) => {
      const next = [item, ...prev.filter((x) => x.slug !== item.slug)].slice(
        0,
        MAX_SAVED_LINKS
      );
      persistLinks(next);
      return next;
    });
  }, []);

  const handleShorten = async () => {
    setError("");
    setResult(null);
    if (!url.trim()) {
      setError("Please enter a URL.");
      inputRef.current?.focus();
      return;
    }
    setLoading(true);
    try {
      const res = await fetch("/api/shorten", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          url: url.trim(),
          customCode: shortCode.trim() || undefined,
          expiresIn: expiresIn ? parseInt(expiresIn, 10) : undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Something went wrong.");
      setResult(data);
      pushSavedLink(data);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleCopy = () => {
    if (!result) return;
    navigator.clipboard.writeText(result.shortUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const lookupStats = async (rawInput: string) => {
    const slug = rawInput.trim().replace(/^.*\//, "");
    if (!slug) return;
    setStatsError("");
    setStats(null);
    setStatsSlug(slug);
    setStatsLoading(true);
    try {
      const res = await fetch(`/api/stats/${encodeURIComponent(slug)}`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Not found.");
      setStats(data);
    } catch (err: unknown) {
      setStatsError(err instanceof Error ? err.message : "Not found.");
    } finally {
      setStatsLoading(false);
    }
  };

  const handleStats = () => lookupStats(statsSlug);

  const copyShortUrl = (shortUrl: string, slug: string) => {
    navigator.clipboard.writeText(shortUrl);
    setCopiedSlug(slug);
    setTimeout(() => setCopiedSlug(null), 2000);
  };

  const removeSavedLink = (slug: string) => {
    setMyLinks((prev) => {
      const next = prev.filter((x) => x.slug !== slug);
      persistLinks(next);
      return next;
    });
  };

  const clearSavedLinks = () => {
    setMyLinks([]);
    localStorage.removeItem(STORAGE_KEY);
  };

  const reset = () => {
    setResult(null);
    setUrl("");
    setShortCode("");
    setExpiresIn("");
    setError("");
    setTimeout(() => inputRef.current?.focus(), 50);
  };

  return (
    <div className="page">
      {/* Background grid */}
      <div className="grid-bg" aria-hidden />

      {/* Header */}
      <header className="header">
        <div className="logo">
          <span className="logo-mark">✂</span>
          <span className="logo-text">snip</span>
        </div>
        <span className="tagline">Fast URL shortener · Powered by MongoDB</span>
      </header>

      <main className="main">
        {/* Hero */}
        <section className="hero">
          <h1 className="hero-title">
            Shorten any URL<br />
            <span className="accent">instantly.</span>
          </h1>
          <p className="hero-sub">
            No sign-up. No nonsense. Just paste, snip, share.
          </p>
        </section>

        {/* Shortener card */}
        <div className="card">
          {!result ? (
            <>
              <div className="input-row">
                <input
                  ref={inputRef}
                  className="url-input"
                  type="url"
                  placeholder="https://your-very-long-url.com/goes/here"
                  value={url}
                  onChange={(e) => setUrl(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && handleShorten()}
                  autoFocus
                />
                <button
                  className="btn-primary"
                  onClick={handleShorten}
                  disabled={loading}
                >
                  {loading ? <span className="spinner" /> : "Snip it →"}
                </button>
              </div>

              <div className="field code-field">
                <label className="label" htmlFor="short-code">
                  Short code <span className="label-optional">(optional)</span>
                </label>
                <div className="alias-row">
                  <span className="alias-prefix" title={originPrefix}>
                    {originPrefix ? `${originPrefix}/` : "…/"}
                  </span>
                  <input
                    id="short-code"
                    className="alias-input"
                    type="text"
                    placeholder="random if empty"
                    value={shortCode}
                    onChange={(e) => setShortCode(e.target.value)}
                    maxLength={30}
                    autoComplete="off"
                    spellCheck={false}
                  />
                </div>
                <span className="hint">
                  3–30 characters: letters, numbers, hyphens, underscores. Leave
                  blank for a random code.
                </span>
              </div>

              <button
                type="button"
                className="advanced-toggle"
                onClick={() => setShowAdvanced(!showAdvanced)}
              >
                {showAdvanced ? "▲" : "▼"} Advanced options
              </button>

              {showAdvanced && (
                <div className="advanced-grid advanced-only-expiry">
                  <div className="field">
                    <label className="label" htmlFor="expires-in">
                      Expires after
                    </label>
                    <select
                      id="expires-in"
                      className="select"
                      value={expiresIn}
                      onChange={(e) => setExpiresIn(e.target.value)}
                    >
                      <option value="">Never</option>
                      <option value="1">1 day</option>
                      <option value="7">7 days</option>
                      <option value="30">30 days</option>
                      <option value="90">90 days</option>
                    </select>
                  </div>
                </div>
              )}

              {error && <div className="error-msg">⚠ {error}</div>}
            </>
          ) : (
            <div className="result">
              <div className="result-label">Your short link is ready</div>
              <div className="result-link-row">
                <a
                  className="result-link"
                  href={result.shortUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={(e) => openShortUrlInNewTab(e, result.shortUrl)}
                >
                  {result.shortUrl}
                </a>
                <button className="btn-copy" onClick={handleCopy}>
                  {copied ? "✓ Copied!" : "Copy"}
                </button>
              </div>
              <div className="result-meta">
                <span>↪ {result.originalUrl.length > 55 ? result.originalUrl.slice(0, 52) + "…" : result.originalUrl}</span>
                {result.expiresAt && (
                  <span>⏱ Expires {new Date(result.expiresAt).toLocaleDateString()}</span>
                )}
              </div>
              <button className="btn-ghost" onClick={reset}>
                Shorten another →
              </button>
            </div>
          )}
        </div>

        {/* Links created in this browser */}
        <div className="my-links-section">
          <div className="my-links-header">
            <h2 className="section-title">Your links</h2>
            {myLinks.length > 0 && (
              <button
                type="button"
                className="btn-clear-list"
                onClick={clearSavedLinks}
              >
                Clear list
              </button>
            )}
          </div>
          <p className="my-links-note">
            Links you create are listed here on this device only (saved in your
            browser).
          </p>
          {myLinks.length === 0 ? (
            <div className="my-links-empty">
              No saved links yet. Snip a URL above to see it here.
            </div>
          ) : (
            <ul className="my-links-list">
              {myLinks.map((item) => (
                <li key={item.slug} className="my-link-row">
                  <div className="my-link-main">
                    <a
                      className="my-link-short"
                      href={item.shortUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={(e) => openShortUrlInNewTab(e, item.shortUrl)}
                    >
                      {item.shortUrl}
                    </a>
                    <span className="my-link-dest" title={item.originalUrl}>
                      {item.originalUrl.length > 48
                        ? `${item.originalUrl.slice(0, 45)}…`
                        : item.originalUrl}
                    </span>
                  </div>
                  <div className="my-link-actions">
                    <button
                      type="button"
                      className="btn-row"
                      onClick={() => copyShortUrl(item.shortUrl, item.slug)}
                    >
                      {copiedSlug === item.slug ? "Copied" : "Copy"}
                    </button>
                    <button
                      type="button"
                      className="btn-row"
                      onClick={() => lookupStats(item.slug)}
                    >
                      Stats
                    </button>
                    <button
                      type="button"
                      className="btn-row btn-row-danger"
                      onClick={() => removeSavedLink(item.slug)}
                      aria-label={`Remove ${item.slug} from list`}
                    >
                      Remove
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>

        {/* Stats lookup */}
        <div className="stats-section">
          <h2 className="section-title">Check link stats</h2>
          <div className="stats-input-row">
            <input
              className="stats-input"
              type="text"
              placeholder="Paste your short URL or slug (e.g. abc123)"
              value={statsSlug}
              onChange={(e) => setStatsSlug(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && handleStats()}
            />
            <button
              className="btn-secondary"
              onClick={handleStats}
              disabled={statsLoading}
            >
              {statsLoading ? <span className="spinner" /> : "Lookup"}
            </button>
          </div>
          {statsError && <div className="error-msg">⚠ {statsError}</div>}
          {stats && (
            <div className="stats-card">
              <div className="stats-row">
                <div className="stat-block">
                  <span className="stat-value">{stats.clicks.toLocaleString()}</span>
                  <span className="stat-label">Total clicks</span>
                </div>
                <div className="stat-block">
                  <span className="stat-value">{new Date(stats.createdAt).toLocaleDateString()}</span>
                  <span className="stat-label">Created</span>
                </div>
                <div className="stat-block">
                  <span className="stat-value">{stats.expiresAt ? new Date(stats.expiresAt).toLocaleDateString() : "∞"}</span>
                  <span className="stat-label">Expires</span>
                </div>
              </div>
              <div className="stats-url">
                <span className="stats-url-label">Original URL</span>
                <a className="stats-url-link" href={stats.originalUrl} target="_blank" rel="noopener noreferrer">
                  {stats.originalUrl}
                </a>
              </div>
            </div>
          )}
        </div>
      </main>

      <footer className="footer">
        Built with Next.js + MongoDB · Open source · No tracking
      </footer>

      <style>{`
        .page {
          min-height: 100vh;
          display: flex;
          flex-direction: column;
          align-items: center;
          position: relative;
          overflow-x: hidden;
          padding: 0 1rem;
        }

        .grid-bg {
          position: fixed;
          inset: 0;
          background-image:
            linear-gradient(rgba(255,62,62,0.03) 1px, transparent 1px),
            linear-gradient(90deg, rgba(255,62,62,0.03) 1px, transparent 1px);
          background-size: 40px 40px;
          pointer-events: none;
          z-index: 0;
        }

        .header {
          width: 100%;
          max-width: 720px;
          display: flex;
          align-items: center;
          justify-content: space-between;
          padding: 2rem 0 1rem;
          position: relative;
          z-index: 1;
        }

        .logo {
          display: flex;
          align-items: center;
          gap: 0.5rem;
        }

        .logo-mark {
          font-size: 1.5rem;
          color: var(--accent);
        }

        .logo-text {
          font-family: var(--sans);
          font-weight: 800;
          font-size: 1.4rem;
          letter-spacing: -0.03em;
          color: var(--text);
        }

        .tagline {
          font-family: var(--mono);
          font-size: 0.7rem;
          color: var(--muted);
          letter-spacing: 0.04em;
        }

        .main {
          width: 100%;
          max-width: 720px;
          flex: 1;
          display: flex;
          flex-direction: column;
          gap: 2.5rem;
          position: relative;
          z-index: 1;
          padding-bottom: 4rem;
        }

        .hero {
          padding-top: 3rem;
          text-align: center;
        }

        .hero-title {
          font-size: clamp(2.5rem, 6vw, 4rem);
          font-weight: 800;
          line-height: 1.1;
          letter-spacing: -0.04em;
          color: var(--text);
        }

        .accent {
          color: var(--accent);
          position: relative;
        }

        .hero-sub {
          margin-top: 1rem;
          font-size: 1rem;
          color: var(--muted);
          font-family: var(--mono);
          letter-spacing: 0.02em;
        }

        .card {
          background: var(--surface);
          border: 1px solid var(--border);
          border-radius: 16px;
          padding: 1.75rem;
          display: flex;
          flex-direction: column;
          gap: 1rem;
          box-shadow: 0 0 60px rgba(255,62,62,0.04);
        }

        .input-row {
          display: flex;
          gap: 0.75rem;
        }

        .url-input {
          flex: 1;
          background: var(--surface2);
          border: 1px solid var(--border);
          border-radius: 10px;
          padding: 0.85rem 1.1rem;
          font-family: var(--mono);
          font-size: 0.85rem;
          color: var(--text);
          outline: none;
          transition: border-color 0.2s;
        }

        .url-input::placeholder { color: var(--muted); }

        .url-input:focus {
          border-color: rgba(255,62,62,0.4);
          box-shadow: 0 0 0 3px rgba(255,62,62,0.06);
        }

        .btn-primary {
          background: var(--accent);
          color: white;
          border: none;
          border-radius: 10px;
          padding: 0 1.4rem;
          font-family: var(--sans);
          font-weight: 700;
          font-size: 0.9rem;
          cursor: pointer;
          white-space: nowrap;
          transition: background 0.2s, transform 0.1s;
          display: flex;
          align-items: center;
          justify-content: center;
          min-width: 110px;
        }

        .btn-primary:hover:not(:disabled) {
          background: #ff5555;
          transform: translateY(-1px);
        }

        .btn-primary:disabled { opacity: 0.6; cursor: not-allowed; }

        .advanced-toggle {
          background: none;
          border: none;
          color: var(--muted);
          font-family: var(--mono);
          font-size: 0.72rem;
          cursor: pointer;
          letter-spacing: 0.04em;
          text-align: left;
          padding: 0;
          transition: color 0.2s;
        }

        .advanced-toggle:hover { color: var(--text); }

        .advanced-grid {
          display: grid;
          grid-template-columns: 1fr 1fr;
          gap: 1rem;
          padding-top: 0.25rem;
        }

        .advanced-only-expiry {
          grid-template-columns: 1fr;
          max-width: 280px;
        }

        .code-field {
          padding-top: 0.25rem;
        }

        .label-optional {
          text-transform: none;
          letter-spacing: 0.02em;
          font-weight: 500;
          color: var(--muted);
        }

        @media (max-width: 500px) {
          .advanced-grid { grid-template-columns: 1fr; }
          .input-row { flex-direction: column; }
          .btn-primary { padding: 0.85rem; }
        }

        .field {
          display: flex;
          flex-direction: column;
          gap: 0.4rem;
        }

        .label {
          font-size: 0.72rem;
          font-family: var(--mono);
          color: var(--muted);
          letter-spacing: 0.08em;
          text-transform: uppercase;
        }

        .alias-row {
          display: flex;
          align-items: center;
          background: var(--surface2);
          border: 1px solid var(--border);
          border-radius: 8px;
          overflow: hidden;
        }

        .alias-prefix {
          padding: 0.7rem 0.6rem 0.7rem 0.8rem;
          font-family: var(--mono);
          font-size: 0.78rem;
          color: var(--muted);
          border-right: 1px solid var(--border);
          white-space: nowrap;
        }

        .alias-input {
          flex: 1;
          background: transparent;
          border: none;
          padding: 0.7rem 0.8rem;
          font-family: var(--mono);
          font-size: 0.82rem;
          color: var(--text);
          outline: none;
          min-width: 0;
        }

        .alias-input::placeholder { color: var(--muted); }

        .select {
          background: var(--surface2);
          border: 1px solid var(--border);
          border-radius: 8px;
          padding: 0.7rem 0.8rem;
          font-family: var(--mono);
          font-size: 0.82rem;
          color: var(--text);
          outline: none;
          cursor: pointer;
          appearance: none;
          -webkit-appearance: none;
          background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='12' viewBox='0 0 24 24' fill='none' stroke='rgba(240,240,245,0.4)' stroke-width='2'%3E%3Cpath d='M6 9l6 6 6-6'/%3E%3C/svg%3E");
          background-repeat: no-repeat;
          background-position: right 0.75rem center;
          padding-right: 2rem;
        }

        .hint {
          font-size: 0.65rem;
          font-family: var(--mono);
          color: var(--muted);
        }

        .error-msg {
          font-family: var(--mono);
          font-size: 0.8rem;
          color: #ff7b7b;
          background: rgba(255,62,62,0.08);
          border: 1px solid rgba(255,62,62,0.15);
          border-radius: 8px;
          padding: 0.6rem 0.9rem;
        }

        /* Result */
        .result {
          display: flex;
          flex-direction: column;
          gap: 0.85rem;
        }

        .result-label {
          font-size: 0.72rem;
          font-family: var(--mono);
          color: var(--muted);
          text-transform: uppercase;
          letter-spacing: 0.1em;
        }

        .result-link-row {
          display: flex;
          align-items: center;
          gap: 0.75rem;
          background: var(--surface2);
          border: 1px solid rgba(255,62,62,0.25);
          border-radius: 10px;
          padding: 0.5rem 0.5rem 0.5rem 1rem;
        }

        .result-link {
          flex: 1;
          font-family: var(--mono);
          font-weight: 700;
          font-size: 1.05rem;
          color: var(--accent);
          text-decoration: none;
          word-break: break-all;
        }

        .result-link:hover { text-decoration: underline; }

        .btn-copy {
          background: var(--accent);
          color: white;
          border: none;
          border-radius: 8px;
          padding: 0.6rem 1.1rem;
          font-family: var(--sans);
          font-weight: 700;
          font-size: 0.85rem;
          cursor: pointer;
          white-space: nowrap;
          transition: background 0.2s;
        }

        .btn-copy:hover { background: #ff5555; }

        .result-meta {
          display: flex;
          flex-direction: column;
          gap: 0.2rem;
          font-family: var(--mono);
          font-size: 0.72rem;
          color: var(--muted);
        }

        .btn-ghost {
          background: none;
          border: 1px solid var(--border);
          border-radius: 8px;
          color: var(--muted);
          font-family: var(--sans);
          font-weight: 600;
          font-size: 0.85rem;
          padding: 0.6rem 1rem;
          cursor: pointer;
          transition: color 0.2s, border-color 0.2s;
          align-self: flex-start;
        }

        .btn-ghost:hover {
          color: var(--text);
          border-color: rgba(255,255,255,0.2);
        }

        /* Your links (localStorage) */
        .my-links-section {
          display: flex;
          flex-direction: column;
          gap: 0.75rem;
        }

        .my-links-header {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 1rem;
        }

        .btn-clear-list {
          background: none;
          border: none;
          font-family: var(--mono);
          font-size: 0.7rem;
          color: var(--muted);
          cursor: pointer;
          letter-spacing: 0.04em;
          text-decoration: underline;
          text-underline-offset: 3px;
        }

        .btn-clear-list:hover {
          color: var(--text);
        }

        .my-links-note {
          font-family: var(--mono);
          font-size: 0.72rem;
          color: var(--muted);
          line-height: 1.45;
        }

        .my-links-empty {
          font-family: var(--mono);
          font-size: 0.8rem;
          color: var(--muted);
          background: var(--surface);
          border: 1px dashed var(--border);
          border-radius: 12px;
          padding: 1.25rem 1rem;
          text-align: center;
        }

        .my-links-list {
          list-style: none;
          display: flex;
          flex-direction: column;
          gap: 0.65rem;
        }

        .my-link-row {
          background: var(--surface);
          border: 1px solid var(--border);
          border-radius: 12px;
          padding: 0.85rem 1rem;
          display: flex;
          flex-direction: column;
          gap: 0.65rem;
        }

        @media (min-width: 560px) {
          .my-link-row {
            flex-direction: row;
            align-items: center;
            justify-content: space-between;
          }
        }

        .my-link-main {
          display: flex;
          flex-direction: column;
          gap: 0.25rem;
          min-width: 0;
        }

        .my-link-short {
          font-family: var(--mono);
          font-weight: 700;
          font-size: 0.88rem;
          color: var(--accent);
          text-decoration: none;
          word-break: break-all;
        }

        .my-link-short:hover {
          text-decoration: underline;
        }

        .my-link-dest {
          font-family: var(--mono);
          font-size: 0.68rem;
          color: var(--muted);
          word-break: break-all;
        }

        .my-link-actions {
          display: flex;
          flex-wrap: wrap;
          gap: 0.4rem;
          flex-shrink: 0;
        }

        .btn-row {
          background: var(--surface2);
          color: var(--text);
          border: 1px solid var(--border);
          border-radius: 8px;
          padding: 0.35rem 0.65rem;
          font-family: var(--sans);
          font-weight: 600;
          font-size: 0.72rem;
          cursor: pointer;
          transition: background 0.15s;
        }

        .btn-row:hover {
          background: #23232f;
        }

        .btn-row-danger {
          color: #ff9a9a;
          border-color: rgba(255, 62, 62, 0.25);
        }

        .btn-row-danger:hover {
          background: rgba(255, 62, 62, 0.12);
        }

        /* Stats */
        .stats-section {
          display: flex;
          flex-direction: column;
          gap: 1rem;
        }

        .section-title {
          font-size: 1rem;
          font-weight: 700;
          letter-spacing: -0.02em;
          color: var(--text);
        }

        .stats-input-row {
          display: flex;
          gap: 0.75rem;
        }

        .stats-input {
          flex: 1;
          background: var(--surface);
          border: 1px solid var(--border);
          border-radius: 10px;
          padding: 0.75rem 1rem;
          font-family: var(--mono);
          font-size: 0.82rem;
          color: var(--text);
          outline: none;
          transition: border-color 0.2s;
        }

        .stats-input::placeholder { color: var(--muted); }

        .stats-input:focus {
          border-color: rgba(255,62,62,0.3);
        }

        .btn-secondary {
          background: var(--surface2);
          color: var(--text);
          border: 1px solid var(--border);
          border-radius: 10px;
          padding: 0 1.2rem;
          font-family: var(--sans);
          font-weight: 700;
          font-size: 0.85rem;
          cursor: pointer;
          white-space: nowrap;
          transition: background 0.2s;
          min-width: 90px;
          display: flex;
          align-items: center;
          justify-content: center;
        }

        .btn-secondary:hover:not(:disabled) { background: #23232f; }
        .btn-secondary:disabled { opacity: 0.5; cursor: not-allowed; }

        .stats-card {
          background: var(--surface);
          border: 1px solid var(--border);
          border-radius: 12px;
          padding: 1.25rem;
          display: flex;
          flex-direction: column;
          gap: 1rem;
        }

        .stats-row {
          display: flex;
          gap: 1.5rem;
        }

        .stat-block {
          display: flex;
          flex-direction: column;
          gap: 0.2rem;
        }

        .stat-value {
          font-size: 1.5rem;
          font-weight: 800;
          letter-spacing: -0.03em;
          color: var(--accent);
          font-family: var(--sans);
        }

        .stat-label {
          font-size: 0.65rem;
          font-family: var(--mono);
          color: var(--muted);
          text-transform: uppercase;
          letter-spacing: 0.08em;
        }

        .stats-url {
          display: flex;
          flex-direction: column;
          gap: 0.3rem;
          border-top: 1px solid var(--border);
          padding-top: 0.85rem;
        }

        .stats-url-label {
          font-size: 0.65rem;
          font-family: var(--mono);
          color: var(--muted);
          text-transform: uppercase;
          letter-spacing: 0.08em;
        }

        .stats-url-link {
          font-family: var(--mono);
          font-size: 0.78rem;
          color: var(--text);
          text-decoration: none;
          word-break: break-all;
          opacity: 0.7;
        }

        .stats-url-link:hover { opacity: 1; text-decoration: underline; }

        /* Spinner */
        .spinner {
          width: 16px;
          height: 16px;
          border: 2px solid rgba(255,255,255,0.3);
          border-top-color: white;
          border-radius: 50%;
          animation: spin 0.6s linear infinite;
          display: inline-block;
        }

        @keyframes spin {
          to { transform: rotate(360deg); }
        }

        .footer {
          font-family: var(--mono);
          font-size: 0.68rem;
          color: var(--muted);
          text-align: center;
          padding: 1.5rem 0;
          letter-spacing: 0.04em;
          position: relative;
          z-index: 1;
        }
      `}</style>
    </div>
  );
}
