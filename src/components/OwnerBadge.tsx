import React, { useId } from 'react';
import { HubRole } from '../types/voice';

interface BadgeProps {
  size?: 'xs' | 'sm' | 'md';
  tooltipSide?: 'top' | 'bottom';
  className?: string;
}

const SIZE_MAP: Record<NonNullable<BadgeProps['size']>, string> = {
  xs: 'h-[18px] w-[18px]',
  sm: 'h-6 w-6',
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

export const VoskPlusIcon: React.FC<{ className?: string }> = ({
  className = 'h-4 w-4',
}) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    aria-hidden="true"
    className={className}
  >
    {/* Faceted Hexagonal Prism */}
    <path
      d="M12 2L20.5 6.9V17.1L12 22L3.5 17.1V6.9L12 2Z"
      stroke="currentColor"
      strokeWidth="2.1"
      strokeLinejoin="round"
    />
    {/* Star-Prism Plus Core */}
    <path
      d="M12 6.8L13.45 10.55L17.2 12L13.45 13.45L12 17.2L10.55 13.45L6.8 12L10.55 10.55L12 6.8Z"
      fill="currentColor"
    />
  </svg>
);

export const VoskPlusBadge: React.FC<
  BadgeProps & { tier?: 'basic' | 'plus' | null }
> = ({
  tier,
  size = 'sm',
  tooltipSide = 'top',
  className = '',
}) => {
  if (!tier) return null;
  const iconSize = SIZE_MAP[size];
  const uid = useId().replace(/:/g, '');
  const hexGradId = `voskplus-hex-${uid}`;
  const innerGradId = `voskplus-inner-${uid}`;
  const label = tier === 'plus' ? 'Vosk+ Studio Pass' : 'Vosk+ Core Pass';

  return (
    <span
      tabIndex={0}
      role="img"
      aria-label={label}
      title={label}
      className={`group/vplus-badge relative inline-flex shrink-0 cursor-help items-center justify-center align-middle focus:outline-none ${className}`}
    >
      <svg
        viewBox="0 0 24 24"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className={`${iconSize} drop-shadow-[0_1.5px_2px_rgba(17,19,28,0.55)] transition-transform duration-150 group-hover/vplus-badge:scale-110`}
      >
        <defs>
          <linearGradient
            id={hexGradId}
            x1="3"
            y1="2"
            x2="21"
            y2="22"
            gradientUnits="userSpaceOnUse"
          >
            <stop
              offset="0%"
              stopColor={tier === 'plus' ? '#E879F9' : '#818CF8'}
            />
            <stop
              offset="52%"
              stopColor={tier === 'plus' ? '#9333EA' : '#4F46E5'}
            />
            <stop
              offset="100%"
              stopColor={tier === 'plus' ? '#6D28D9' : '#38BDF8'}
            />
          </linearGradient>
          <linearGradient
            id={innerGradId}
            x1="7"
            y1="6"
            x2="17"
            y2="18"
            gradientUnits="userSpaceOnUse"
          >
            <stop offset="0%" stopColor="#FFFFFF" />
            <stop
              offset="100%"
              stopColor={tier === 'plus' ? '#F3E8FF' : '#E0F2FE'}
            />
          </linearGradient>
        </defs>
        {/* Outer Tactile Hex Crest */}
        <path
          d="M12 1.8L20.8 6.8V17.2L12 22.2L3.2 17.2V6.8L12 1.8Z"
          fill={`url(#${hexGradId})`}
          stroke="#11131C"
          strokeWidth="1.75"
          strokeLinejoin="round"
        />
        {/* Inner Facet Bevel */}
        <path
          d="M12 4.1L18.8 8V16L12 19.9L5.2 16V8L12 4.1Z"
          stroke="#FFFFFF"
          strokeOpacity="0.45"
          strokeWidth="0.9"
          strokeLinejoin="round"
        />
        {/* Voskchat Star-Plus Spark */}
        <path
          d="M12 6.4L13.55 10.45L17.6 12L13.55 13.55L12 17.6L10.45 13.55L6.4 12L10.45 10.45L12 6.4Z"
          fill={`url(#${innerGradId})`}
          stroke="#11131C"
          strokeWidth="1.15"
          strokeLinejoin="round"
        />
      </svg>

      <span
        role="tooltip"
        className={`pointer-events-none absolute left-1/2 z-50 -translate-x-1/2 whitespace-nowrap rounded-lg border-2 border-[#11131C] bg-[#11131C] px-2.5 py-1 font-display text-[11px] font-extrabold tracking-tight opacity-0 transition-all duration-150 group-hover/vplus-badge:opacity-100 group-focus-within/vplus-badge:opacity-100 dark:bg-[#0B0E17] ${
          tier === 'plus'
            ? 'text-[#D8B4FE] shadow-[2px_2px_0px_#9333EA] dark:border-[#A855F7]/70'
            : 'text-[#93C5FD] shadow-[2px_2px_0px_#4B55F6] dark:border-[#38BDF8]/70'
        } ${
          tooltipSide === 'bottom'
            ? 'top-full mt-1.5 translate-y-0.5 group-hover/vplus-badge:translate-y-0'
            : 'bottom-full mb-1.5 -translate-y-0.5 group-hover/vplus-badge:translate-y-0'
        }`}
      >
        {label}
      </span>
    </span>
  );
};

export const VerifiedBadge: React.FC<
  BadgeProps & { label?: string }
> = ({
  size = 'sm',
  tooltipSide = 'top',
  label = 'Verified on Pulse',
  className = '',
}) => {
  const iconSize = SIZE_MAP[size];
  const uid = useId().replace(/:/g, '');
  const gradId = `verified-blue-${uid}`;

  return (
    <span
      tabIndex={0}
      role="img"
      aria-label={label}
      title={label}
      className={`group/verified-badge relative inline-flex shrink-0 cursor-help items-center justify-center align-middle focus:outline-none ${className}`}
    >
      <svg
        viewBox="0 0 24 24"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className={`${iconSize} drop-shadow-[0_1.5px_2px_rgba(17,19,28,0.5)] transition-transform duration-150 group-hover/verified-badge:scale-110`}
      >
        <defs>
          <linearGradient
            id={gradId}
            x1="2"
            y1="2"
            x2="22"
            y2="22"
            gradientUnits="userSpaceOnUse"
          >
            <stop offset="0%" stopColor="#38BDF8" />
            <stop offset="55%" stopColor="#1D9BF0" />
            <stop offset="100%" stopColor="#2563EB" />
          </linearGradient>
        </defs>
        <path
          d="M12 1.8l2.25 1.88 2.93-.35.98 2.78 2.78.98-.35 2.93L22.2 12l-1.61 1.98.35 2.93-2.78.98-.98 2.78-2.93-.35L12 22.2l-2.25-1.88-2.93.35-.98-2.78-2.78-.98.35-2.93L1.8 12l1.61-1.98-.35-2.93 2.78-.98.98-2.78 2.93.35L12 1.8z"
          fill={`url(#${gradId})`}
          stroke="#11131C"
          strokeWidth="1.25"
          strokeLinejoin="round"
        />
        <path
          d="M8.5 12.2l2.35 2.35 4.9-5.2"
          stroke="#FFFFFF"
          strokeWidth="2.3"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>

      <span
        role="tooltip"
        className={`pointer-events-none absolute left-1/2 z-50 -translate-x-1/2 whitespace-nowrap rounded-lg border-2 border-[#11131C] bg-[#11131C] px-2.5 py-1 font-display text-[11px] font-extrabold tracking-tight text-[#38BDF8] opacity-0 shadow-[2px_2px_0px_#1D9BF0] transition-all duration-150 group-hover/verified-badge:opacity-100 group-focus-within/verified-badge:opacity-100 dark:border-[#38BDF8]/70 dark:bg-[#0B0E17] ${
          tooltipSide === 'bottom'
            ? 'top-full mt-1.5 translate-y-0.5 group-hover/verified-badge:translate-y-0'
            : 'bottom-full mb-1.5 -translate-y-0.5 group-hover/verified-badge:translate-y-0'
        }`}
      >
        {label}
      </span>
    </span>
  );
};

interface ProfileBadgeTrayProps {
  role?: HubRole | null;
  isOwner?: boolean;
  voskPlusTier?: 'basic' | 'plus' | null;
  verified?: boolean;
  verifiedLabel?: string;
  size?: 'xs' | 'sm' | 'md';
  tooltipSide?: 'top' | 'bottom';
  className?: string;
}

export const ProfileBadgeTray: React.FC<ProfileBadgeTrayProps> = ({
  role,
  isOwner,
  voskPlusTier,
  verified = false,
  verifiedLabel,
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
  const hasRoleBadge = effectiveRole === 'owner' || effectiveRole === 'manager';
  const hasPlusBadge = Boolean(voskPlusTier);

  if (!hasRoleBadge && !hasPlusBadge && !verified) return null;

  return (
    <span
      className={`inline-flex shrink-0 items-center gap-1 rounded-lg border border-[#11131C]/15 bg-[#11131C]/[0.07] px-1.5 py-0.5 align-middle backdrop-blur-sm dark:border-white/10 dark:bg-white/[0.08] ${className}`}
    >
      {verified && (
        <VerifiedBadge size={size} tooltipSide={tooltipSide} label={verifiedLabel} />
      )}
      {hasRoleBadge && (
        <HubRoleBadge
          role={effectiveRole}
          isOwner={isOwner}
          size={size}
          tooltipSide={tooltipSide}
        />
      )}
      {hasPlusBadge && (
        <VoskPlusBadge
          tier={voskPlusTier}
          size={size}
          tooltipSide={tooltipSide}
        />
      )}
    </span>
  );
};

