import { useState } from "react";

// ============================================================
// SHARED CARD STYLES
// Edit these once to restyle every card format consistently.
// ============================================================
export const cardStyles = {
  base: {
    background: "#fff",
    border: "1px solid #ddd",
    borderRadius: 6,
    padding: "14px 16px",
    marginBottom: 12,
    display: "flex",
    flexDirection: "column",
    gap: 6,
    textAlign: "left",
  },
  header: {
    display: "flex",
    alignItems: "flex-start",
    justifyContent: "space-between",
    gap: 8,
  },
  rankBadge: {
    fontSize: 12,
    fontWeight: 700,
    color: "#646cff",
    flexShrink: 0,
  },
  title: {
    flex: 1,
    minWidth: 0,
    fontSize: 16,
    fontWeight: 600,
    lineHeight: 1.35,
    margin: 0,
    color: "#1a1a1a",
  },
    titleLink: {
    color: "#1a1a1a",
    textDecoration: "none",
    borderBottom: "1px dotted #aaa",
  },
  authors: {
    fontSize: 13,
    color: "#444",
    margin: 0,
    lineHeight: 1.45,
  },
  authorsFull: {
    fontSize: 13,
    color: "#444",
    margin: 0,
    lineHeight: 1.6,
  },
  authorLink: {
    color: "inherit",
    textDecoration: "none",
    borderBottom: "1px dotted #aaa",
  },
  meta: {
    fontSize: 13,
    color: "#666",
    display: "flex",
    flexWrap: "wrap",
    alignItems: "center",
    gap: 4,
    rowGap: 2,
  },
  metaItem: {
    display: "inline-flex",
    alignItems: "center",
    gap: 4,
  },
  metaLink: {
    color: "#646cff",
    textDecoration: "none",
  },
  sep: {
    color: "#999",
    margin: "0 2px",
  },
  abstract: {
    fontSize: 13,
    color: "#333",
    lineHeight: 1.5,
    margin: 0,
    textAlign: "justify",
  },
  abstractClamp: {
    display: "-webkit-box",
    WebkitLineClamp: 4,
    WebkitBoxOrient: "vertical",
    overflow: "hidden",
    textOverflow: "ellipsis",
  },
  abstractHeading: {
    fontSize: 11,
    fontWeight: 600,
    color: "#888",
    margin: "4px 0 2px",
    textTransform: "uppercase",
    letterSpacing: 0.5,
  },
  showMoreBtn: {
    background: "none",
    border: "none",
    color: "#646cff",
    cursor: "pointer",
    fontSize: 12,
    fontWeight: 600,
    padding: 0,
    margin: "2px 0 0",
    alignSelf: "flex-start",
  },
};

// ============================================================
// HELPERS
// ============================================================
function formatNumber(n) {
  if (n === null || n === undefined) return "0";
  // Force en-US locale so thousands separator is a comma, not a space
  // (some default locales render 1999 as "1 999").
  return Number(n).toLocaleString("en-US");
}

function buildPaperHref(workId) {
  return `?view=paper&id=${encodeURIComponent(workId)}`;
}

function buildAuthorHref(authorId) {
  return `?view=author&id=${encodeURIComponent(authorId)}`;
}

function renderAuthorLink(author) {
  if (author.id) {
    return (
      <a
        href={buildAuthorHref(author.id)}
        target="_blank"
        rel="noopener noreferrer"
        style={cardStyles.authorLink}
      >
        {author.name}
      </a>
    );
  }
  return <span>{author.name}</span>;
}

// ============================================================
// PAPER CARD
// variants: "regular" | "coauthor" | "full"
// ============================================================
export function PaperCard({ paper, variant = "regular", searchedAuthorId }) {
  const [expanded, setExpanded] = useState(false);

  if (!paper) return null;

  const isCoauthor = variant === "coauthor";
  const isFull = variant === "full";

  const sortedAuthors = [...(paper.authors ?? [])].sort(
    (a, b) => (a.position ?? 0) - (b.position ?? 0),
  );
  const displayAuthors = isCoauthor
    ? sortedAuthors.filter((a) => a.id !== searchedAuthorId)
    : sortedAuthors;

  const title = paper.title || "(untitled)";
  const abstractText = (paper.abstract ?? "").trim();
  const hasAbstract = abstractText.length > 0;
  const hasRank = paper.rank !== undefined && paper.rank !== null;

  // ----- Title (clickable except for the "full" self-view) -----
  const titleNode =
    isFull || !paper.work_id ? (
      <h3 style={cardStyles.title}>{title}</h3>
    ) : (
      <h3 style={cardStyles.title}>
        <a
          href={buildPaperHref(paper.work_id)}
          target="_blank"
          rel="noopener noreferrer"
          style={cardStyles.titleLink}
        >
          {title}
        </a>
      </h3>
    );

  // ----- Authors -----
  let authorsNode = null;
  if (isFull && sortedAuthors.length > 0) {
    authorsNode = (
      <p style={cardStyles.authorsFull}>
        by{" "}
        {sortedAuthors.map((a, i) => (
          <span key={a.id ?? i}>
            {renderAuthorLink(a)}
            {i < sortedAuthors.length - 1 ? ", " : ""}
          </span>
        ))}
      </p>
    );
  } else if (!isFull && displayAuthors.length > 0) {
    const shown = displayAuthors.slice(0, 3);
    const rest = displayAuthors.length - shown.length;
    const prefix = isCoauthor ? "co-authored by " : "by ";
    authorsNode = (
      <p style={cardStyles.authors}>
        {prefix}
        {shown.map((a, i) => (
          <span key={a.id ?? i}>
            {renderAuthorLink(a)}
            {i < shown.length - 1 ? ", " : ""}
          </span>
        ))}
        {rest > 0 ? ` and ${rest} more` : null}
      </p>
    );
  }

  // ----- Meta row -----
  const metaItems = [];
  if (paper.publication_year) {
    metaItems.push(<span key="year">{paper.publication_year}</span>);
  }
  if (paper.cited_by_count !== null && paper.cited_by_count !== undefined) {
    metaItems.push(
      <span key="cites">Cited {formatNumber(paper.cited_by_count)} times</span>,
    );
  }
  if (paper.landing_page_url) {
    metaItems.push(
      <a
        key="doi"
        href={paper.landing_page_url}
        target="_blank"
        rel="noopener noreferrer"
        style={cardStyles.metaLink}
      >
        DOI-link
      </a>,
    );
  }
  if (paper.pdf_url) {
    metaItems.push(
      <a
        key="pdf"
        href={paper.pdf_url}
        target="_blank"
        rel="noopener noreferrer"
        style={cardStyles.metaLink}
      >
        PDF-link
      </a>,
    );
  }

  const metaNode =
    metaItems.length > 0 ? (
      <div style={cardStyles.meta}>
        {metaItems.map((item, i) => (
          <span key={i} style={cardStyles.metaItem}>
            {item}
            {i < metaItems.length - 1 && <span style={cardStyles.sep}>·</span>}
          </span>
        ))}
      </div>
    ) : null;

  // ----- Abstract -----
  let abstractNode = null;
  if (hasAbstract) {
    abstractNode = (
      <div>
        {isFull && <p style={cardStyles.abstractHeading}>Abstract</p>}
        <p
          style={{
            ...cardStyles.abstract,
            ...(!isFull && !expanded ? cardStyles.abstractClamp : {}),
          }}
        >
          {abstractText}
        </p>
        {!isFull && (
          <button
            type="button"
            onClick={() => setExpanded((v) => !v)}
            style={cardStyles.showMoreBtn}
          >
            {expanded ? "Show less" : "Show more"}
          </button>
        )}
      </div>
    );
  }

  return (
    <div style={cardStyles.base}>
      <div style={cardStyles.header}>
        {titleNode}
        {hasRank && <span style={cardStyles.rankBadge}>[#{paper.rank}]</span>}
      </div>
      {authorsNode}
      {metaNode}
      {abstractNode}
    </div>
  );
}

// ============================================================
// AUTHOR CARD
// ============================================================
export function AuthorCard({ author, clickable = true }) {
  if (!author) return null;

  const affiliation = (author.affiliation ?? "").trim();
  const name = author.name || "(unnamed author)";

  const titleNode =
    clickable && author.author_id ? (
      <h3 style={cardStyles.title}>
        <a
          href={buildAuthorHref(author.author_id)}
          target="_blank"
          rel="noopener noreferrer"
          style={cardStyles.titleLink}
        >
          {name}
        </a>
      </h3>
    ) : (
      <h3 style={cardStyles.title}>{name}</h3>
    );

  const metaItems = [];
  if (author.works_count !== null && author.works_count !== undefined) {
    metaItems.push(
      <span key="works">
        {formatNumber(author.works_count)} published papers
      </span>,
    );
  }
  if (author.cited_by_count !== null && author.cited_by_count !== undefined) {
    metaItems.push(
      <span key="cites">cited {formatNumber(author.cited_by_count)} times</span>,
    );
  }

  const metaNode =
    metaItems.length > 0 ? (
      <div style={cardStyles.meta}>
        {metaItems.map((item, i) => (
          <span key={i} style={cardStyles.metaItem}>
            {item}
            {i < metaItems.length - 1 && <span style={cardStyles.sep}>·</span>}
          </span>
        ))}
      </div>
    ) : null;

  return (
    <div style={cardStyles.base}>
      {titleNode}
      {affiliation && <p style={cardStyles.authors}>from {affiliation}</p>}
      {metaNode}
    </div>
  );
}