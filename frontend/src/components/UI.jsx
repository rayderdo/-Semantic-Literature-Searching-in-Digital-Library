import Spinner from "./Spinner";

export function MinimizedHeader({ title, hint }) {
  return (
    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", width: "100%", gap: "var(--sp-2)" }}>
      <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-start", gap: "var(--sp-1)", minWidth: 0 }}>
        <h4 style={{ margin: 0 }}>{title}</h4>
        {hint && (
          <span className="text-small" style={{ color: "var(--c-text-soft)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", maxWidth: "100%" }}>
            {hint}
          </span>
        )}
      </div>
      <svg 
        width="24" 
        height="24" 
        viewBox="0 0 24 24" 
        fill="none" 
        stroke="var(--c-text-mute)" 
        strokeWidth="2" 
        strokeLinecap="round" 
        strokeLinejoin="round" 
        style={{ flexShrink: 0 }}
      >
        <path d="M6 9l6 6 6-6" />
      </svg>
    </div>
  );
}

export function SlowMessage({ reranked }) {
  return (
    <p
      className="text-small"
      style={{
        margin: "var(--sp-2) auto 0",
        maxWidth: 520,
        lineHeight: 1.4,
        textAlign: "center",
      }}
    >
      {reranked
        ? "This search is taking longer than usual. Reranked queries can take up to 2–3 minutes — the model is loading and scoring candidates. Thank you for your patience."
        : "This search is taking longer than usual. The embedding model may still be loading — the first queries of a session can take a while. Thank you for your patience."}
    </p>
  );
}

export function LoadingIndicator({ label, showSlowMessage, slowReranked = false }) {
  return (
    <div style={{ textAlign: "center", margin: "var(--sp-5) 0 var(--sp-6)" }}>
      <span
        className="text-normal"
        style={{
          display: "inline-flex",
          alignItems: "center",
          gap: "var(--sp-1)",
          color: "var(--c-text-mute)",
        }}
      >
        <Spinner size={16} />
        <span>{label}</span>
      </span>
      {showSlowMessage && <SlowMessage reranked={slowReranked} />}
    </div>
  );
}