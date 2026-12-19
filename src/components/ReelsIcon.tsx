import React from 'react';

interface ReelsIconProps {
  className?: string;
}

export const ReelsIcon: React.FC<ReelsIconProps> = ({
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
      x="3"
      y="3.5"
      width="18"
      height="17"
      rx="5"
      stroke="currentColor"
      strokeWidth="2.3"
    />
    <path
      d="M3.5 9H20.5"
      stroke="currentColor"
      strokeWidth="2.1"
      strokeLinecap="round"
    />
    <path
      d="M8.7 3.8L11.2 9M14.2 3.8L16.7 9"
      stroke="currentColor"
      strokeWidth="2.1"
      strokeLinecap="round"
    />
    <path
      d="M10.4 12.1L15.4 14.85L10.4 17.6V12.1Z"
      fill="currentColor"
      stroke="currentColor"
      strokeWidth="0.9"
      strokeLinejoin="round"
    />
  </svg>
);
