"use client";

const EMERGENCY_PHONE = "+2348139640640";
const EMERGENCY_PHONE_HREF = "tel:+2348139640640";

/**
 * Replaces the root layout when rendering fails. Styles are inline and the
 * emergency phone is static so it renders even if fonts or CSS did not load.
 */
export default function GlobalError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <html lang="en">
      <body
        style={{
          margin: 0,
          minHeight: "100vh",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: "#ffffff",
          color: "#1f1a17",
          fontFamily:
            'Inter, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
          padding: "24px",
        }}
      >
        <main style={{ maxWidth: "560px", textAlign: "center" }}>
          <p
            style={{
              margin: "0 0 12px",
              fontSize: "13px",
              fontWeight: 600,
              letterSpacing: "0.06em",
              textTransform: "uppercase",
              color: "#9b111e",
            }}
          >
            Ruby Veterinary Clinic
          </p>
          <h1
            style={{
              margin: "0 0 12px",
              fontSize: "30px",
              lineHeight: 1.2,
              fontWeight: 600,
            }}
          >
            Something went wrong
          </h1>
          <p style={{ margin: "0 0 24px", fontSize: "16px", color: "#5c534c" }}>
            We could not load this page. If your pet needs urgent help, call
            the clinic now.
          </p>
          <div
            style={{
              display: "flex",
              flexWrap: "wrap",
              justifyContent: "center",
              gap: "12px",
            }}
          >
            <a
              href={EMERGENCY_PHONE_HREF}
              style={{
                display: "inline-flex",
                alignItems: "center",
                minHeight: "48px",
                padding: "0 24px",
                borderRadius: "8px",
                background: "#9b111e",
                color: "#ffffff",
                fontWeight: 600,
                textDecoration: "none",
              }}
            >
              Call now · {EMERGENCY_PHONE}
            </a>
            <button
              type="button"
              onClick={reset}
              style={{
                minHeight: "48px",
                padding: "0 24px",
                borderRadius: "8px",
                border: "1px solid #d4c8be",
                background: "#ffffff",
                color: "#1f1a17",
                fontSize: "15px",
                fontWeight: 500,
                cursor: "pointer",
              }}
            >
              Try again
            </button>
          </div>
        </main>
      </body>
    </html>
  );
}
