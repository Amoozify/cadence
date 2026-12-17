import React, { useId } from 'react';
import { HubRole } from '../types/voice';

interface BadgeProps {
  size?: 'xs' | 'sm' | 'md';
  tooltipSide?: 'top' | 'bottom';
  className?: string;
}

const SIZE_MAP: Record<NonNullable<BadgeProps['size']>, string> = {
  xs: 'h-5 w-5',
  sm: 'h-7 w-7',
  md: 'h-8 w-8',
};

export const OwnerBadge: React.FC<BadgeProps> = ({
  size = 'sm',
  tooltipSide = 'top',
  className = '',
}) => {
  const iconSize = SIZE_MAP[size];
  const uid = useId().replace(/:/g, '');
  const shieldGradId = `voskchat-shield-${uid}`;
  const crownGradId = `voskchat-crown-${uid}`;

  return (
    <span
      tabIndex={0}
      role="img"
      aria-label="Owner Hub Voskchat"
      title="Owner Hub Voskchat"
      className={`group/owner-badge relative inline-flex shrink-0 cursor-help items-center justify-center align-middle focus:outline-none ${className}`}
    >
      <svg
        viewBox="0 0 24 24"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className={`${iconSize} drop-shadow-[0_1.5px_2px_rgba(17,19,28,0.55)] transition-transform duration-150 group-hover/owner-badge:scale-110`}
      >
        <defs>
          <linearGradient
            id={shieldGradId}
            x1="2"
            y1="1.5"
            x2="22"
            y2="22.5"
            gradientUnits="userSpaceOnUse"
          >
            <stop offset="0%" stopColor="#FEF08A" />
            <stop offset="48%" stopColor="#F59E0B" />
            <stop offset="100%" stopColor="#D97706" />
          </linearGradient>
          <linearGradient
            id={crownGradId}
            x1="6"
            y1="6.5"
            x2="18"
            y2="16.5"
            gradientUnits="userSpaceOnUse"
          >
            <stop offset="0%" stopColor="#FFFFFF" />
            <stop offset="100%" stopColor="#FEF3C7" />
          </linearGradient>
        </defs>

        {/* Shield / Crest Base (full-bleed 24x24) */}
        <path
          d="M12 1.5L21.5 5.15V11.8C21.5 17.25 17.45 21.75 12 23C6.55 21.75 2.5 17.25 2.5 11.8V5.15L12 1.5Z"
          fill={`url(#${shieldGradId})`}
          stroke="#11131C"
          strokeWidth="1.75"
          strokeLinejoin="round"
        />

        {/* Inner Bevel Accent */}
        <path
          d="M12 3.3L19.6 6.25V11.7C19.6 16.05 16.3 19.75 12 20.92C7.7 19.75 4.4 16.05 4.4 11.7V6.25L12 3.3Z"
          stroke="#FFFBEB"
          strokeOpacity="0.7"
          strokeWidth="0.95"
          strokeLinejoin="round"
        />

        {/* Geometric Ownership Crown */}
        <path
          d="M6.4 15.3L5.6 9.3L9.35 11.6L12 7.15L14.65 11.6L18.4 9.3L17.6 15.3H6.4Z"
          fill={`url(#${crownGradId})`}
          stroke="#11131C"
          strokeWidth="1.35"
          strokeLinejoin="round"
        />
        <rect
          x="6.6"
          y="15.8"
          width="10.8"
          height="1.9"
          rx="0.85"
          fill="#11131C"
        />
      </svg>

      {/* Crisp Hover Tooltip */}
      <span
        role="tooltip"
        className={`pointer-events-none absolute left-1/2 z-50 -translate-x-1/2 whitespace-nowrap rounded-lg border-2 border-[#11131C] bg-[#11131C] px-2.5 py-1 font-display text-[11px] font-extrabold tracking-tight text-[#FEF08A] opacity-0 shadow-[2px_2px_0px_#4B55F6] transition-all duration-150 group-hover/owner-badge:opacity-100 group-focus-within/owner-badge:opacity-100 dark:border-[#F59E0B]/70 dark:bg-[#0B0E17] ${
          tooltipSide === 'bottom'
            ? 'top-full mt-1.5 translate-y-0.5 group-hover/owner-badge:translate-y-0'
            : 'bottom-full mb-1.5 -translate-y-0.5 group-hover/owner-badge:translate-y-0'
        }`}
      >
        Owner Hub Voskchat
      </span>
    </span>
  );
};

export const ManagerBadge: React.FC<BadgeProps> = ({
  size = 'sm',
  tooltipSide = 'top',
  className = '',
}) => {
  const iconSize = SIZE_MAP[size];
  const uid = useId().replace(/:/g, '');
  const shieldGradId = `voskchat-mgr-shield-${uid}`;
  const starGradId = `voskchat-mgr-star-${uid}`;

  return (
    <span
      tabIndex={0}
      role="img"
      aria-label="Manager Hub Voskchat"
      title="Manager Hub Voskchat"
      className={`group/manager-badge relative inline-flex shrink-0 cursor-help items-center justify-center align-middle focus:outline-none ${className}`}
    >
      <svg
        viewBox="0 0 24 24"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className={`${iconSize} drop-shadow-[0_1.5px_2px_rgba(17,19,28,0.55)] transition-transform duration-150 group-hover/manager-badge:scale-110`}
      >
        <defs>
          <linearGradient
            id={shieldGradId}
            x1="2"
            y1="1.5"
            x2="22"
            y2="22.5"
            gradientUnits="userSpaceOnUse"
          >
            <stop offset="0%" stopColor="#6EE7B7" />
            <stop offset="50%" stopColor="#10B981" />
            <stop offset="100%" stopColor="#4B55F6" />
          </linearGradient>
          <linearGradient
            id={starGradId}
            x1="7"
            y1="6.5"
            x2="17"
            y2="17"
            gradientUnits="userSpaceOnUse"
          >
            <stop offset="0%" stopColor="#FFFFFF" />
            <stop offset="100%" stopColor="#D1FAE5" />
          </linearGradient>
        </defs>

        {/* Shield / Crest Base (full-bleed 24x24) */}
        <path
          d="M12 1.5L21.5 5.15V11.8C21.5 17.25 17.45 21.75 12 23C6.55 21.75 2.5 17.25 2.5 11.8V5.15L12 1.5Z"
          fill={`url(#${shieldGradId})`}
          stroke="#11131C"
          strokeWidth="1.75"
          strokeLinejoin="round"
        />

        {/* Inner Bevel Accent */}
        <path
          d="M12 3.3L19.6 6.25V11.7C19.6 16.05 16.3 19.75 12 20.92C7.7 19.75 4.4 16.05 4.4 11.7V6.25L12 3.3Z"
          stroke="#ECFDF5"
          strokeOpacity="0.72"
          strokeWidth="0.95"
          strokeLinejoin="round"
        />

        {/* Geometric Manager Star & Chevron Emblem */}
        <path
          d="M12 6.6L13.75 10.15L17.65 10.72L14.82 13.47L15.49 17.35L12 15.52L8.51 17.35L9.18 13.47L6.35 10.72L10.25 10.15L12 6.6Z"
          fill={`url(#${starGradId})`}
          stroke="#11131C"
          strokeWidth="1.35"
          strokeLinejoin="round"
        />
      </svg>

      {/* Crisp Hover Tooltip */}
      <span
        role="tooltip"
        className={`pointer-events-none absolute left-1/2 z-50 -translate-x-1/2 whitespace-nowrap rounded-lg border-2 border-[#11131C] bg-[#11131C] px-2.5 py-1 font-display text-[11px] font-extrabold tracking-tight text-[#6EE7B7] opacity-0 shadow-[2px_2px_0px_#10B981] transition-all duration-150 group-hover/manager-badge:opacity-100 group-focus-within/manager-badge:opacity-100 dark:border-[#10B981]/70 dark:bg-[#0B0E17] ${
          tooltipSide === 'bottom'
            ? 'top-full mt-1.5 translate-y-0.5 group-hover/manager-badge:translate-y-0'
            : 'bottom-full mb-1.5 -translate-y-0.5 group-hover/manager-badge:translate-y-0'
        }`}
      >
        Manager Hub Voskchat
      </span>
    </span>
  );
};

interface HubRoleBadgeProps extends BadgeProps {
  role?: HubRole | null;
  isOwner?: boolean;
}

export const HubRoleBadge: React.FC<HubRoleBadgeProps> = ({
  role,
  isOwner,
  size = 'sm',
  tooltipSide = 'top',
  className = '',
}) => {
  const effectiveRole: HubRole =
    role === 'owner' || role === 'manager'
      ? role
      : isOwner
        ? 'owner'
        : 'member';

  if (effectiveRole === 'owner') {
    return (
      <OwnerBadge size={size} tooltipSide={tooltipSide} className={className} />
    );
  }
  if (effectiveRole === 'manager') {
    return (
      <ManagerBadge
        size={size}
        tooltipSide={tooltipSide}
        className={className}
      />
    );
  }
  return null;
};
