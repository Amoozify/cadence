import React from 'react';

interface GamesIconProps {
  className?: string;
}

export const GamesIcon: React.FC<GamesIconProps> = ({
  className = 'h-5 w-5',
}) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={className}
    aria-hidden="true"
  >
    <path
      d="M7.2 6.5H16.8C19.3 6.5 21 8.45 21.35 11.1L21.9 15.2C22.15 17.05 20.65 18.6 18.85 18.35C17.7 18.2 16.75 17.45 16.15 16.45L15.45 15.3C15.15 14.8 14.6 14.5 14.02 14.5H9.98C9.4 14.5 8.85 14.8 8.55 15.3L7.85 16.45C7.25 17.45 6.3 18.2 5.15 18.35C3.35 18.6 1.85 17.05 2.1 15.2L2.65 11.1C3 8.45 4.7 6.5 7.2 6.5Z"
      stroke="currentColor"
      strokeWidth="2.25"
      strokeLinejoin="round"
    />
    <path
      d="M7.8 9.4V12.6M6.2 11H9.4"
      stroke="currentColor"
      strokeWidth="2.15"
      strokeLinecap="round"
    />
    <circle cx="16.8" cy="10.1" r="1.15" fill="currentColor" />
    <circle cx="14.7" cy="12" r="1.15" fill="currentColor" />
  </svg>
);
