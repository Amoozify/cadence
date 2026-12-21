import React from 'react';

interface YouTubeIconProps {
  className?: string;
}

export const YouTubeIcon: React.FC<YouTubeIconProps> = ({
  className = 'h-5 w-5',
}) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={className}
    aria-hidden="true"
  >
    <rect
      x="2.5"
      y="5.2"
      width="19"
      height="13.6"
      rx="4.2"
      stroke="currentColor"
      strokeWidth="2.15"
    />
    <path
      d="M10.1 9.2L15.4 12L10.1 14.8V9.2Z"
      fill="currentColor"
      stroke="currentColor"
      strokeWidth="0.6"
      strokeLinejoin="round"
    />
  </svg>
);
