import Link from "next/link";

export default function NotFound() {
  return (
    <section className="section-band">
      <div className="container" style={{ maxWidth: 640 }}>
        <h1 className="section-title">Page not found</h1>
        <p className="lead-copy" style={{ marginTop: 10 }}>
          The page you are looking for does not exist or has moved.
        </p>
        <p style={{ marginTop: 20, display: "flex", gap: 12, flexWrap: "wrap" }}>
          <Link href="/" className="btn btn-primary btn-sm">
            Home
          </Link>
          <Link href="/templates" className="btn btn-secondary btn-sm">
            Templates
          </Link>
        </p>
      </div>
    </section>
  );
}
