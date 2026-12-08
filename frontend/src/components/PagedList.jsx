import { useState, useEffect } from "react";

export const PAGE_SIZE = 20;
export const FETCH_LIMIT = 100;

const navBtnStyle = { padding: "4px 10px", cursor: "pointer" };
const capNoteStyle = { color: "#888", fontSize: 12, marginLeft: 6 };

export default function PagedList({ items, renderItem, emptyMessage }) {
  const [page, setPage] = useState(0);

  // Reset to page 0 whenever the underlying list changes (new search)
  useEffect(() => { setPage(0); }, [items]);

  if (!items || items.length === 0) {
    return emptyMessage ? <p>{emptyMessage}</p> : null;
  }

  const total = items.length;
  const capped = total >= FETCH_LIMIT;
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const start = page * PAGE_SIZE;
  const end = Math.min(start + PAGE_SIZE, total);
  const visible = items.slice(start, end);

  return (
    <div>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12, flexWrap: "wrap", gap: 8 }}>
        <span>
          <b>{start + 1}–{end}</b> out of <b>{total}{capped ? "+" : ""}</b> results
          {capped && <span style={capNoteStyle}>(top {FETCH_LIMIT} matches)</span>}
        </span>
        <div>
          <button style={navBtnStyle} disabled={page === 0} onClick={() => setPage((p) => p - 1)}>← Prev</button>
          <span style={{ margin: "0 12px" }}>Page {page + 1} of {totalPages}</span>
          <button style={navBtnStyle} disabled={page >= totalPages - 1} onClick={() => setPage((p) => p + 1)}>Next →</button>
        </div>
      </div>
      {visible.map((item, i) => renderItem(item, start + i))}
    </div>
  );
}