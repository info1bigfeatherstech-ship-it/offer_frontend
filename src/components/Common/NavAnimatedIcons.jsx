import React from "react";

/**
 * Transparent-background animated Lineal-Color SVG icons for the top navbar.
 * Designed to sit cleanly on the warm #FFFBEB navbar without boxy backgrounds.
 */

export const TodaysDealIcon = ({ className = "w-7 h-7" }) => (
  <svg viewBox="0 0 36 36" fill="none" className={className} aria-hidden="true">
    {/* Price / Deal Tag */}
    <g>
      <animateTransform
        attributeName="transform"
        type="rotate"
        values="-4 18 18; 4 18 18; -4 18 18"
        dur="2.8s"
        repeatCount="indefinite"
      />
      <path
        d="M7 17.5V8.5C7 7.67 7.67 7 8.5 7H17.5L28.5 18L18 28.5L7 17.5Z"
        fill="#F7A221"
        stroke="#111827"
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
      <circle cx="12.5" cy="12.5" r="2" fill="#FFFBEB" stroke="#111827" strokeWidth="1.5" />
      {/* Lightning bolt */}
      <path
        d="M19 14.5L16.5 18.5H19.5L17.5 22.5"
        stroke="#111827"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </g>
    {/* Pulsing % badge */}
    <g>
      <animateTransform
        attributeName="transform"
        type="scale"
        values="1;1.12;1"
        additive="sum"
        dur="1.8s"
        repeatCount="indefinite"
      />
      <circle cx="27" cy="9" r="5.5" fill="#EF4444" stroke="#FFFBEB" strokeWidth="1.4" />
      <text
        x="27"
        y="11.5"
        textAnchor="middle"
        fill="#FFFFFF"
        fontSize="7"
        fontWeight="800"
        fontFamily="sans-serif"
      >
        %
      </text>
    </g>
  </svg>
);

export const JustArrivedIcon = ({ className = "w-7 h-7" }) => (
  <svg viewBox="0 0 36 36" fill="none" className={className} aria-hidden="true">
    {/* Floating Sparkle */}
    <path
      d="M18 3L19.4 6.6L23 8L19.4 9.4L18 13L16.6 9.4L13 8L16.6 6.6L18 3Z"
      fill="#F7A221"
      stroke="#111827"
      strokeWidth="1.2"
      strokeLinejoin="round"
    >
      <animateTransform
        attributeName="transform"
        type="translate"
        values="0 1; 0 -2; 0 1"
        dur="2.2s"
        repeatCount="indefinite"
      />
    </path>
    {/* Parcel Box */}
    <path
      d="M7 15.5L18 10.5L29 15.5V26.5L18 31.5L7 26.5V15.5Z"
      fill="#D9A066"
      stroke="#111827"
      strokeWidth="1.8"
      strokeLinejoin="round"
    />
    <path d="M7 15.5L18 20.5L29 15.5" stroke="#111827" strokeWidth="1.8" strokeLinejoin="round" />
    <path d="M18 20.5V31.5" stroke="#111827" strokeWidth="1.8" strokeLinecap="round" />
    <path d="M12.5 13L23.5 18" stroke="#FFFBEB" strokeWidth="2" strokeLinecap="round" />
  </svg>
);

export const FestivalSaleIcon = ({ className = "w-7 h-7" }) => (
  <svg viewBox="0 0 36 36" fill="none" className={className} aria-hidden="true">
    {/* Shopping Bag */}
    <g>
      <animateTransform
        attributeName="transform"
        type="rotate"
        values="-3 18 12; 3 18 12; -3 18 12"
        dur="2.4s"
        repeatCount="indefinite"
      />
      <path
        d="M13 13V10.5C13 7.74 15.24 5.5 18 5.5C20.76 5.5 23 7.74 23 10.5V13"
        stroke="#111827"
        strokeWidth="1.9"
        strokeLinecap="round"
      />
      <path
        d="M8.5 13H27.5L29.5 29.5H6.5L8.5 13Z"
        fill="#E11D48"
        stroke="#111827"
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
      <circle cx="14" cy="17" r="1.2" fill="#FFFBEB" />
      <circle cx="22" cy="17" r="1.2" fill="#FFFBEB" />
      {/* Smile / Ribbon */}
      <path
        d="M14.5 21.5C15.5 23.5 20.5 23.5 21.5 21.5"
        stroke="#FDE047"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
    </g>
    {/* Twinkle */}
    <circle cx="29" cy="8" r="2" fill="#F7A221">
      <animate attributeName="opacity" values="0.3;1;0.3" dur="1.5s" repeatCount="indefinite" />
    </circle>
  </svg>
);

export const BulkIcon = ({ className = "w-7 h-7" }) => (
  <svg viewBox="0 0 36 36" fill="none" className={className} aria-hidden="true">
    {/* Bottom Left Box */}
    <rect
      x="5.5"
      y="19"
      width="11.5"
      height="11"
      rx="2"
      fill="#10B981"
      stroke="#111827"
      strokeWidth="1.7"
    />
    {/* Bottom Right Box */}
    <rect
      x="19"
      y="19"
      width="11.5"
      height="11"
      rx="2"
      fill="#059669"
      stroke="#111827"
      strokeWidth="1.7"
    />
    {/* Top Stacked Box (gentle bounce) */}
    <g>
      <animateTransform
        attributeName="transform"
        type="translate"
        values="0 0; 0 -2; 0 0"
        dur="2s"
        repeatCount="indefinite"
      />
      <rect
        x="12.25"
        y="7.5"
        width="11.5"
        height="10.5"
        rx="2"
        fill="#34D399"
        stroke="#111827"
        strokeWidth="1.7"
      />
      <path d="M16 7.5V11.5H20V7.5" stroke="#111827" strokeWidth="1.5" strokeLinejoin="round" />
    </g>
  </svg>
);

export const CustomizeGiftIcon = ({ className = "w-7 h-7" }) => (
  <svg viewBox="0 0 36 36" fill="none" className={className} aria-hidden="true">
    {/* Gift Box Body */}
    <rect
      x="7"
      y="16"
      width="22"
      height="14"
      rx="2.5"
      fill="#8B5CF6"
      stroke="#111827"
      strokeWidth="1.8"
    />
    {/* Vertical Ribbon */}
    <rect x="16" y="16" width="4" height="14" fill="#FDE047" stroke="#111827" strokeWidth="1.4" />
    {/* Lid + Bow (gentle lift) */}
    <g>
      <animateTransform
        attributeName="transform"
        type="translate"
        values="0 0; 0 -1.5; 0 0"
        dur="2.3s"
        repeatCount="indefinite"
      />
      <rect
        x="5.5"
        y="11.5"
        width="25"
        height="5"
        rx="1.8"
        fill="#A78BFA"
        stroke="#111827"
        strokeWidth="1.8"
      />
      <rect x="16" y="11.5" width="4" height="5" fill="#FDE047" stroke="#111827" strokeWidth="1.4" />
      {/* Bow loops */}
      <path
        d="M18 11.5C15 11.5 11.5 9 13 6.8C14.3 5 17 7.5 18 11.5Z"
        fill="#FDE047"
        stroke="#111827"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
      <path
        d="M18 11.5C21 11.5 24.5 9 23 6.8C21.7 5 19 7.5 18 11.5Z"
        fill="#FDE047"
        stroke="#111827"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
    </g>
    {/* Sparkle */}
    <path d="M29 6L29.8 8L31.8 8.8L29.8 9.6L29 11.6L28.2 9.6L26.2 8.8L28.2 8L29 6Z" fill="#F7A221">
      <animate attributeName="opacity" values="0.3;1;0.3" dur="1.7s" repeatCount="indefinite" />
    </path>
  </svg>
);
