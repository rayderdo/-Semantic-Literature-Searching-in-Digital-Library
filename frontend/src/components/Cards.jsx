import { useState } from "react";

function formatNumber(n) {
  if (n === null || n === undefined) return "0";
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
        className="clickable-title"
      >
        {author.name}
      </a>
    );
  }
  return <span>{author.name}</span>;
}

const layout = {
  card: {
    width: "100%",
    background: "var(--c-surface-raised)",
    border: "1px solid var(--c-border)",
    borderRadius: 8,
    padding: "var(--sp-4)",
    marginBottom: "var(--sp-4)",
    display: "flex",
    flexDirection: "column",
    gap: "var(--sp-2)",
    textAlign: "left",
  },
  header: {
    display: "flex",
    alignItems: "flex-start",
    justifyContent: "space-between",
    gap: "var(--sp-2)",
  },
  titleWrap: {
    flex: 1,
    minWidth: 0,
  },
  rankBadge: {
    color: "var(--c-accent)",
    flexShrink: 0,
  },
  meta: {
    display: "flex",
    flexWrap: "wrap",
    alignItems: "center",
    gap: "var(--sp-2)",
    rowGap: "var(--sp-1)",
  },
  metaItem: {
    display: "inline-flex",
    alignItems: "center",
    gap: "var(--sp-1)",
  },
  metaLink: {
    color: "var(--c-accent)",
    textDecoration: "none",
  },
  sep: { color: "var(--c-text-faint)", margin: "0 var(--sp-1)" },
  abstractClamp: {
    display: "-webkit-box",
    WebkitLineClamp: 4,
    WebkitBoxOrient: "vertical",
    overflow: "hidden",
    textOverflow: "ellipsis",
  },
};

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

  const titleNode = (
    <div style={layout.titleWrap}>
      <h3 className="text-card-header" style={{ margin: 0 }}>
        {isFull || !paper.work_id ? (
          title
        ) : (
          <a
            href={buildPaperHref(paper.work_id)}
            target="_blank"
            rel="noopener noreferrer"
            className="clickable-title"
          >
            {title}
          </a>
        )}
      </h3>
    </div>
  );

  let authorsNode = null;
  if (isFull && sortedAuthors.length > 0) {
    authorsNode = (
      <p className="text-normal-soft" style={{ margin: 0 }}>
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
      <p className="text-normal-soft" style={{ margin: 0 }}>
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
        style={layout.metaLink}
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
        style={layout.metaLink}
      >
        PDF
      </a>,
    );
  }

  const metaNode =
    metaItems.length > 0 ? (
      <div className="text-normal-soft" style={layout.meta}>
        {metaItems.map((item, i) => (
          <span key={i} style={layout.metaItem}>
            {item}
            {i < metaItems.length - 1 && <span style={layout.sep}>·</span>}
          </span>
        ))}
      </div>
    ) : null;

  let abstractNode = null;
  if (hasAbstract) {
    abstractNode = (
      <div>
        {isFull && <p className="abstract-heading">Abstract</p>}
        <p
          className="abstract-text"
          style={!isFull && !expanded ? layout.abstractClamp : undefined}
        >
          {abstractText}
        </p>
        {!isFull && (
          <button
            type="button"
            onClick={() => setExpanded((v) => !v)}
            className="show-more-btn"
          >
            {expanded ? "Show less" : "Show more"}
          </button>
        )}
      </div>
    );
  }

  return (
    <div style={layout.card}>
      <div style={layout.header}>
        {titleNode}
        {hasRank && (
          <span className="text-card-header" style={layout.rankBadge}>
            [#{paper.rank}]
          </span>
        )}
      </div>
      {authorsNode}
      {metaNode}
      {abstractNode}
    </div>
  );
}

export function AuthorCard({ author, clickable = true }) {
  if (!author) return null;

  const affiliation = (author.affiliation ?? "").trim();
  const name = author.name || "(unnamed author)";

  const titleNode = (
    <h3 className="text-card-header" style={{ margin: 0 }}>
      {clickable && author.author_id ? (
        <a
          href={buildAuthorHref(author.author_id)}
          target="_blank"
          rel="noopener noreferrer"
          className="clickable-title"
        >
          {name}
        </a>
      ) : (
        name
      )}
    </h3>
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
      <div className="text-normal-soft" style={layout.meta}>
        {metaItems.map((item, i) => (
          <span key={i} style={layout.metaItem}>
            {item}
            {i < metaItems.length - 1 && <span style={layout.sep}>·</span>}
          </span>
        ))}
      </div>
    ) : null;

  return (
    <div style={layout.card}>
      {titleNode}
      {affiliation && (
        <p className="text-normal-soft" style={{ margin: 0 }}>
          from {affiliation}
        </p>
      )}
      {metaNode}
    </div>
  );
}