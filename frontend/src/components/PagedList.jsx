import { useState, useEffect } from "react";

export const PAGE_SIZE = 20;
export const FETCH_LIMIT = 100;

const capNoteStyle = { marginLeft: "var(--sp-2)" };

export default function PagedList({ items, renderItem, emptyMessage }) {
  const [page, setPage] = useState(0);

  useEffect(() => { setPage(0); }, [items]);

  if (!items || items.length === 0) {
    return emptyMessage ? <p className="text-normal  text-center">{emptyMessage}</p> : null;
  }

  const total = items.length;
  const capped = total >= FETCH_LIMIT;
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const start = page * PAGE_SIZE;
  const end = Math.min(start + PAGE_SIZE, total);
  const visible = items.slice(start, end);

  return (
    <div className="text-normal">
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          marginBottom: "var(--sp-4)",
          flexWrap: "wrap",
          gap: "var(--sp-2)",
        }}
      >
        <span>
          <b>{start + 1}–{end}</b> out of <b>{total}{capped ? "+" : ""}</b> results
          {capped && (
            <span className="text-small" style={capNoteStyle}>(top {FETCH_LIMIT} matches)</span>
          )}
        </span>
        <div style={{ display: "flex", alignItems: "center", gap: "var(--sp-2)" }}>
          <button className="btn-sm" disabled={page === 0} onClick={() => setPage((p) => p - 1)}>
            ← Prev
          </button>
          <span>Page {page + 1} of {totalPages}</span>
          <button className="btn-sm" disabled={page >= totalPages - 1} onClick={() => setPage((p) => p + 1)}>
            Next →
          </button>
        </div>
      </div>
      {visible.map((item, i) => renderItem(item, start + i))}
    </div>
  );
}