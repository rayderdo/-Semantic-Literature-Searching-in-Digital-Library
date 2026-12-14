import { useState, useEffect, useRef } from "react";

export default function Header({ mode, onModeChange }) {
  const [isSticky, setIsSticky] = useState(false);
  const sentinelRef = useRef(null);

  useEffect(() => {
    const observer = new IntersectionObserver(
      ([entry]) => setIsSticky(!entry.isIntersecting),
      { rootMargin: "-2px 0px 0px 0px" }
    );
    if (sentinelRef.current) observer.observe(sentinelRef.current);
    return () => {
      if (sentinelRef.current) observer.unobserve(sentinelRef.current);
    };
  }, []);

  const handleTabClick = (nextMode) => {
    onModeChange(nextMode);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const renderTabs = () => (
    <div className="tabs-container">
      <button
        className={`tab-btn${mode === "explore" ? " active" : ""}`}
        onClick={() => handleTabClick("explore")}
      >
        Explore
      </button>
      <button
        className={`tab-btn${mode === "searchSpecific" ? " active" : ""}`}
        onClick={() => handleTabClick("searchSpecific")}
      >
        Search <span className="hide-mobile">specific</span>
      </button>
    </div>
  );

  return (
    <>
      {/* Sticky Header */}
      <div className={`sticky-header ${isSticky ? "visible" : ""}`}>
        <div className="sticky-content">
          {renderTabs()}
          <h1 className="sticky-title">Academic Papers: Semantic Search</h1>
        </div>
      </div>

      {/* Normal Header Flow */}
      <div>
        <h1>Academic Papers: Semantic Search</h1>
        {renderTabs()}
      </div>

      {/* Sentinel for IntersectionObserver */}
      <div ref={sentinelRef} style={{ height: 0 }}></div>
    </>
  );
}