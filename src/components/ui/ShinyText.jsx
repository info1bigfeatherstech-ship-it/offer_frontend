import React from "react";

/**
 * ShinyText — from React Bits (https://reactbits.dev/text-animations/shiny-text)
 * High-visibility animated shimmering text reflection.
 */
export const ShinyText = ({
  text,
  children,
  speed = 3,
  className = "",
  style = {},
}) => {
  const content = text || children;

  return (
    <span
      className={`inline-block bg-clip-text text-transparent bg-[length:200%_100%] animate-shine-sweep ${className}`}
      style={{
        backgroundImage:
          "linear-gradient(110deg, #F7A221 15%, #FFFFFF 50%, #F7A221 85%)",
        WebkitBackgroundClip: "text",
        WebkitTextFillColor: "transparent",
        animationDuration: `${speed}s`,
        ...style,
      }}
    >
      {content}
    </span>
  );
};

export default ShinyText;
