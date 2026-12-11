import React, { useState } from "react";

/**
 * Marquee — Infinite ticker animation from React Bits
 * Smooth continuous horizontal scrolling ribbon with uniform spacing.
 */
export const Marquee = ({
  items,
  speed = 22,
  pauseOnHover = true,
  className = "",
  gap = "gap-6",
}) => {
  const [isHovered, setIsHovered] = useState(false);

  // Multiply items to ensure the track is always dense, filled, and seamless
  const displayItems = items.length < 6 ? [...items, ...items] : items;

  const trackStyle = {
    animationDuration: `${speed}s`,
    animationPlayState: pauseOnHover && isHovered ? "paused" : "running",
  };

  return (
    <div
      onMouseEnter={() => pauseOnHover && setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      className={`group relative flex overflow-hidden select-text w-full ${className}`}
      style={{
        maskImage:
          "linear-gradient(to right, transparent 0%, black 3%, black 97%, transparent 100%)",
        WebkitMaskImage:
          "linear-gradient(to right, transparent 0%, black 3%, black 97%, transparent 100%)",
      }}
    >
      <div
        className={`flex shrink-0 items-center ${gap} pr-6 animate-marquee-loop`}
        style={trackStyle}
      >
        {displayItems.map((item, idx) => (
          <React.Fragment key={`item-${idx}`}>
            <div className="flex items-center shrink-0 select-text cursor-text">
              {item}
            </div>
            <span className="text-zinc-500 font-normal shrink-0 select-none">★</span>
          </React.Fragment>
        ))}
      </div>

      <div
        aria-hidden="true"
        className={`flex shrink-0 items-center ${gap} pr-6 animate-marquee-loop`}
        style={trackStyle}
      >
        {displayItems.map((item, idx) => (
          <React.Fragment key={`dup-${idx}`}>
            <div className="flex items-center shrink-0 select-text cursor-text">
              {item}
            </div>
            <span className="text-zinc-500 font-normal shrink-0 select-none">★</span>
          </React.Fragment>
        ))}
      </div>
    </div>
  );
};

export default Marquee;
