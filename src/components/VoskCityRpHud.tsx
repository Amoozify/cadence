import React, { useMemo, useState } from 'react';
import {
  Briefcase,
  Car,
  CloudFog,
  Crosshair,
  DollarSign,
  Flag,
  Fuel,
  Gauge,
  Heart,
  Landmark,
  MapPin,
  Moon,
  Paintbrush,
  Shield,
  Siren,
  Smartphone,
  Star,
  Sun,
  Sunrise,
  Sunset,
  Trophy,
  Volume2,
  Wrench,
  X,
  Zap,
} from 'lucide-react';
import {
  RP_CONTRACTS,
  RP_HIGHWAY_COORD,
  RP_LOCATIONS,
  RP_ROAD_COORDS,
  RP_ROLES,
  RpHudState,
  RpLocationDef,
  RpRoleId,
} from '../lib/voskCityRpMode';
import { TIME_OF_DAY_PRESETS, TimeOfDayId } from '../lib/voskWorldEnvironment';

interface VoskCityRpHudProps {
  hud: RpHudState;
  isPhoneOpen: boolean;
  onTogglePhone: () => void;
  onInteract: (alt?: boolean) => void;
  onToggleVehicle: () => void;
  onSelectRole: (role: RpRoleId) => void;
  onStartMission: (contractId: string) => void;
  onSpawnVehicle: (kind: 'sports' | 'muscle' | 'pickup' | 'police' | 'taxi' | 'ems') => void;
  onSetWaypoint: (poiId: RpLocationDef['id'] | null) => void;
  onBribePolice: () => void;
  onBankAction: (action: 'deposit' | 'withdraw', amount: number) => void;
  onVehicleMod: (mod: 'repair' | 'turbo' | 'paint', colorHex?: string) => void;
  onRefuel: () => void;
  onSetTimeOfDay: (tod: TimeOfDayId) => void;
  onToggleFog: () => void;
  onHonk: () => void;
  onToggleSiren: () => void;
  onOpenModes: () => void;
}

const MAP_HALF = 435;
const mapPt = (v: number) => 70 + (v / MAP_HALF) * 64;

const PAINT_SWATCHES: Array<{ name: string; hex: string }> = [
  { name: 'Midnight', hex: '#0f172a' },
  { name: 'Pearl', hex: '#e2e8f0' },
  { name: 'Crimson', hex: '#b91c1c' },
  { name: 'Cobalt', hex: '#1d4ed8' },
  { name: 'Emerald', hex: '#047857' },
  { name: 'Copper', hex: '#c2410c' },
  { name: 'Titanium', hex: '#64748b' },
  { name: 'Gold', hex: '#d97706' },
];

const TOD_ORDER: Array<{ id: TimeOfDayId; label: string; icon: React.ReactNode }> = [
  { id: 'day', label: 'Midday', icon: <Sun className="h-3.5 w-3.5" /> },
  { id: 'golden', label: 'Golden', icon: <Sunrise className="h-3.5 w-3.5" /> },
  { id: 'sunset', label: 'Sunset', icon: <Sunset className="h-3.5 w-3.5" /> },
  { id: 'night', label: 'Night', icon: <Moon className="h-3.5 w-3.5" /> },
];

const COMPASS_POINTS = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'] as const;

export const VoskCityRpHud: React.FC<VoskCityRpHudProps> = ({
  hud,
  isPhoneOpen,
  onTogglePhone,
  onInteract,
  onToggleVehicle,
  onSelectRole,
  onStartMission,
  onSpawnVehicle,
  onSetWaypoint,
  onBribePolice,
  onBankAction,
  onVehicleMod,
  onRefuel,
  onSetTimeOfDay,
  onToggleFog,
  onHonk,
  onToggleSiren,
  onOpenModes,
}) => {
  const [phoneTab, setPhoneTab] = useState<'missions' | 'roles' | 'garage' | 'bank' | 'gps' | 'world'>('missions');
  const activeRole = RP_ROLES.find((r) => r.id === hud.role) ?? RP_ROLES[0];

  const headingInfo = useMemo(() => {
    const rawDeg = ((-hud.playerYaw * 180) / Math.PI + 180) % 360;
    const deg = (rawDeg + 360) % 360;
    const idx = Math.round(deg / 45) % 8;
    const prevIdx = (idx + 7) % 8;
    const nextIdx = (idx + 1) % 8;
    return {
      deg: Math.round(deg),
      cardinal: COMPASS_POINTS[idx],
      left: COMPASS_POINTS[prevIdx],
      right: COMPASS_POINTS[nextIdx],
    };
  }, [hud.playerYaw]);

  const gearLabel = hud.speedKmh <= 1 ? 'N' : hud.gear < 0 ? 'R' : String(hud.gear);
  const fuelPct = Math.max(0, Math.min(100, Math.round(hud.fuel)));
  const xpPct = Math.max(4, Math.min(100, Math.round(((hud.xp % 1000) / Math.max(1, hud.xpToNext + (hud.xp % 1000))) * 100)));

  return (
    <>
      {/* TOP-CENTER: Sleek Compass Bearing & District Strip */}
      <div className="pointer-events-none absolute top-16 left-1/2 z-30 flex -translate-x-1/2 items-center gap-3 rounded-lg border border-white/12 bg-[#0b0f17]/84 px-4 py-1 text-white shadow-lg">
        <span className="font-mono text-[10px] font-semibold text-white/40">{headingInfo.left}</span>
        <div className="flex flex-col items-center">
          <div className="flex items-baseline gap-1.5 leading-none">
            <span className="font-mono text-[11px] font-bold text-amber-300 tabular-nums">{headingInfo.deg}°</span>
            <span className="font-display text-xs font-extrabold tracking-widest text-white">{headingInfo.cardinal}</span>
          </div>
          <span className="mt-0.5 text-[9px] font-semibold tracking-[0.16em] text-white/60 uppercase">
            {hud.district}
          </span>
        </div>
        <span className="font-mono text-[10px] font-semibold text-white/40">{headingInfo.right}</span>
      </div>

      {/* TOP-LEFT: Tactical Los Vosk Radar Minimap + Vitals */}
      <div className="pointer-events-auto absolute top-16 left-4 z-30 flex flex-col gap-1.5">
        <div className="relative h-44 w-44 overflow-hidden rounded-xl border border-white/15 bg-[#1b2420] shadow-2xl">
          <svg viewBox="0 0 140 140" className="h-full w-full">
            {/* Base coastal hills & valley land */}
            <rect x="0" y="0" width="140" height="140" fill="#2d3b2e" />
            {/* Vespucci beach & coastline */}
            <rect x="0" y={mapPt(255)} width="140" height={Math.max(2, mapPt(333) - mapPt(255))} fill="#c2a878" />
            <rect x="0" y={mapPt(330)} width="140" height="45" fill="#174a66" />
            <rect x={mapPt(360)} y="0" width="45" height="140" fill="#174a66" />
            {/* LVIA Airport tarmac & runway */}
            <rect
              x={mapPt(-410)}
              y={mapPt(-190)}
              width={Math.max(2, mapPt(-262) - mapPt(-410))}
              height={Math.max(2, mapPt(190) - mapPt(-190))}
              fill="#2b313a"
              rx="1"
            />
            <line
              x1={mapPt(-348)}
              y1={mapPt(-176)}
              x2={mapPt(-348)}
              y2={mapPt(176)}
              stroke="#cbd5e1"
              strokeWidth="1.8"
              strokeDasharray="2.5 2"
            />
            {/* Sandy Docks industrial yard */}
            <rect
              x={mapPt(258)}
              y={mapPt(-140)}
              width={Math.max(2, mapPt(362) - mapPt(258))}
              height={Math.max(2, mapPt(180) - mapPt(-140))}
              fill="#3d434a"
              rx="1"
            />
            {/* Urban grid block */}
            <rect
              x={mapPt(-215)}
              y={mapPt(-215)}
              width={mapPt(215) - mapPt(-215)}
              height={mapPt(215) - mapPt(-215)}
              fill="#454d59"
              rx="1.5"
            />
            {/* Outer beltway highway */}
            <rect
              x={mapPt(-RP_HIGHWAY_COORD)}
              y={mapPt(-RP_HIGHWAY_COORD)}
              width={mapPt(RP_HIGHWAY_COORD) - mapPt(-RP_HIGHWAY_COORD)}
              height={mapPt(RP_HIGHWAY_COORD) - mapPt(-RP_HIGHWAY_COORD)}
              fill="none"
              stroke="#11161f"
              strokeWidth="3.2"
            />
            {/* Del Perro Pier */}
            <rect
              x={mapPt(-11)}
              y={mapPt(267)}
              width={Math.max(2.6, mapPt(11) - mapPt(-11))}
              height={mapPt(405) - mapPt(267)}
              fill="#8b6b4a"
            />
            {/* 7x7 Road grid */}
            {RP_ROAD_COORDS.map((c) => (
              <React.Fragment key={c}>
                <line x1={mapPt(c)} y1={mapPt(-215)} x2={mapPt(c)} y2={mapPt(215)} stroke="#1e2430" strokeWidth="1.9" />
                <line x1={mapPt(-215)} y1={mapPt(c)} x2={mapPt(215)} y2={mapPt(c)} stroke="#1e2430" strokeWidth="1.9" />
              </React.Fragment>
            ))}
            {/* Map blips */}
            {hud.blips.map((b, idx) => (
              <circle
                key={idx}
                cx={mapPt(b.x)}
                cy={mapPt(b.z)}
                r={b.kind === 'mission' ? 4.0 : b.kind === 'poi' ? 2.6 : b.kind === 'police' ? 2.2 : b.kind === 'stash' ? 1.8 : 1.25}
                fill={b.color}
                stroke={b.kind === 'mission' || b.kind === 'poi' ? '#090d14' : 'none'}
                strokeWidth="0.7"
              />
            ))}
            {/* Player heading chevron */}
            <g transform={`translate(${mapPt(hud.playerX)}, ${mapPt(hud.playerZ)}) rotate(${(-hud.playerYaw * 180) / Math.PI + 180})`}>
              <polygon points="0,-5.4 3.8,4.2 0,2 -3.8,4.2" fill="#f8fafc" stroke="#0b0f17" strokeWidth="1" />
            </g>
          </svg>
          <div className="pointer-events-none absolute inset-x-0 bottom-0 flex items-center justify-between bg-[#090d14]/88 px-2.5 py-1 text-[9px] font-bold tracking-wider uppercase">
            <span className="truncate text-white/90">{hud.district}</span>
            <span className="font-mono text-amber-300">{TIME_OF_DAY_PRESETS[hud.timeOfDay].label}</span>
          </div>
        </div>

        {/* Health & Armor Bars */}
        <div className="flex w-44 flex-col gap-1 rounded-lg border border-white/12 bg-[#0b0f17]/84 p-1.5 shadow-lg">
          <div className="flex items-center gap-1.5">
            <Heart className="h-3 w-3 shrink-0 text-emerald-400" />
            <div className="h-1.5 flex-1 overflow-hidden rounded-sm bg-white/10">
              <div className="h-full bg-emerald-400 transition-[width] duration-150" style={{ width: `${Math.max(0, Math.min(100, hud.health))}%` }} />
            </div>
            <span className="w-6 text-right font-mono text-[9px] text-white/60 tabular-nums">{Math.round(hud.health)}</span>
          </div>
          <div className="flex items-center gap-1.5">
            <Shield className="h-3 w-3 shrink-0 text-sky-400" />
            <div className="h-1.5 flex-1 overflow-hidden rounded-sm bg-white/10">
              <div className="h-full bg-sky-400 transition-[width] duration-150" style={{ width: `${Math.max(0, Math.min(100, hud.armor))}%` }} />
            </div>
            <span className="w-6 text-right font-mono text-[9px] text-white/60 tabular-nums">{Math.round(hud.armor)}</span>
          </div>
        </div>

        {/* Collectibles & Progress Strip */}
        <div className="flex w-44 items-center justify-between rounded-lg border border-white/12 bg-[#0b0f17]/84 px-2.5 py-1 font-mono text-[10px] font-semibold text-white/90 shadow-lg tabular-nums">
          <span className="flex items-center gap-1 text-emerald-300" title="Stashes">
            <Briefcase className="h-3 w-3" /> {hud.stashesFound}/{hud.totalStashes}
          </span>
          <span className="flex items-center gap-1 text-amber-300" title="Stunt Jumps">
            <Flag className="h-3 w-3" /> {hud.stuntsDone}/{hud.totalStunts}
          </span>
          <span className="flex items-center gap-1 text-sky-300" title="Contracts Done">
            <Trophy className="h-3 w-3" /> {hud.missionsCompleted}
          </span>
        </div>
      </div>

      {/* TOP-RIGHT: Economy, Rank, Wanted Stars, Mission Tracker & Phone */}
      <div className="pointer-events-auto absolute top-16 right-4 z-30 flex flex-col items-end gap-1.5">
        <div className="min-w-[196px] rounded-xl border border-white/12 bg-[#0b0f17]/84 px-3.5 py-2 text-right text-white shadow-xl">
          <div className="flex items-center justify-end gap-1 font-display text-xl font-bold text-emerald-400 tabular-nums">
            <DollarSign className="h-4 w-4 stroke-[2.5]" />
            <span>{hud.cash.toLocaleString()}</span>
          </div>
          <div className="font-mono text-[10px] text-white/60 tabular-nums">
            BANK ${hud.bank.toLocaleString()} · LVL {hud.level}
          </div>
          <div className="mt-1 flex items-center justify-end gap-2">
            <span className="text-[10px] font-semibold tracking-wide text-amber-300">{hud.rankTitle}</span>
            <div className="h-1 w-14 overflow-hidden rounded-sm bg-white/12">
              <div className="h-full bg-amber-400" style={{ width: `${xpPct}%` }} />
            </div>
          </div>
        </div>

        {/* Wanted Rating */}
        <div className="flex items-center gap-1 rounded-lg border border-white/12 bg-[#0b0f17]/84 px-2.5 py-1 shadow-lg">
          {[1, 2, 3, 4, 5].map((s) => (
            <Star
              key={s}
              className={`h-3.5 w-3.5 ${s <= hud.wantedStars ? 'fill-amber-400 text-amber-300' : 'fill-white/8 text-white/18'}`}
            />
          ))}
        </div>

        {/* Active Role & Phone Button */}
        <div className="flex items-center gap-1.5">
          <span
            className="rounded-lg border border-white/15 bg-[#0b0f17]/84 px-2.5 py-1 text-[10px] font-bold tracking-wider uppercase shadow-lg"
            style={{ color: activeRole.color }}
          >
            {activeRole.label}
          </span>
          <button
            type="button"
            onClick={onTogglePhone}
            className="flex items-center gap-1.5 rounded-lg border border-white/15 bg-white/95 px-2.5 py-1 text-[10px] font-bold tracking-wide text-[#0b0f17] shadow-lg transition-colors hover:bg-amber-300"
          >
            <Smartphone className="h-3.5 w-3.5" />
            <span>PHONE</span>
            <span className="rounded bg-[#0b0f17]/15 px-1 font-mono text-[9px]">P</span>
          </button>
        </div>

        {/* Active Mission / GPS Waypoint */}
        {hud.missionTitle || hud.waypointLabel ? (
          <div className="w-[232px] rounded-xl border border-amber-400/40 bg-[#0b0f17]/88 px-3 py-2 text-right text-white shadow-xl">
            <div className="flex items-center justify-between font-mono text-[9px] font-semibold tracking-wider text-amber-300">
              <span>{hud.missionProgress ? `STEP ${hud.missionProgress}` : 'GPS ROUTE'}</span>
              <span className="tabular-nums">{hud.missionTitle ? `${hud.missionDistM}m` : `${hud.waypointDistM}m`}</span>
            </div>
            <div className="mt-0.5 flex items-center justify-end gap-1.5 text-xs font-bold text-white">
              <MapPin className="h-3.5 w-3.5 shrink-0 text-amber-400" />
              <span className="truncate">{hud.missionTitle ?? hud.waypointLabel}</span>
            </div>
            {hud.missionStepLabel && (
              <div className="truncate text-[10px] text-white/70">{hud.missionStepLabel}</div>
            )}
            {hud.missionTitle && (
              <div className="mt-0.5 font-mono text-[10px] font-semibold text-emerald-400 tabular-nums">
                +${hud.missionPayout.toLocaleString()}
              </div>
            )}
          </div>
        ) : (
          <button
            type="button"
            onClick={() => {
              setPhoneTab('missions');
              if (!isPhoneOpen) onTogglePhone();
            }}
            className="rounded-lg border border-amber-400/40 bg-[#0b0f17]/84 px-3 py-1.5 text-[10px] font-bold tracking-wider text-amber-300 shadow-lg transition-colors hover:bg-amber-400/15"
          >
            CONTRACTS ({RP_CONTRACTS.length})
          </button>
        )}
      </div>

      {/* Status Notification Toast */}
      {hud.statusBanner && (
        <div
          key={hud.statusBanner.id}
          className="pointer-events-none absolute top-30 left-1/2 z-40 -translate-x-1/2 rounded-lg border border-white/15 bg-[#0b0f17]/92 px-4 py-1.5 text-xs font-semibold tracking-wide shadow-2xl"
          style={{ color: hud.statusBanner.color }}
        >
          {hud.statusBanner.text}
        </div>
      )}

      {/* BUSTED Screen */}
      {hud.bustedTimer > 0 && (
        <div className="pointer-events-none absolute inset-0 z-40 flex items-center justify-center bg-black/55">
          <div className="rounded-2xl border border-red-400/40 bg-[#140a0d]/92 px-10 py-6 text-center shadow-2xl">
            <p className="font-display text-5xl font-black tracking-[0.2em] text-red-400">BUSTED</p>
            <p className="mt-1.5 font-mono text-xs text-white/70">Booking at LSPD Headquarters</p>
          </div>
        </div>
      )}

      {/* Bottom-Center Context Prompts */}
      {(hud.nearestPoi || hud.nearestCarName) && !hud.inVehicle && (
        <div className="pointer-events-auto absolute bottom-20 left-1/2 z-30 flex -translate-x-1/2 flex-wrap justify-center gap-2">
          {hud.nearestCarName && (
            <button
              type="button"
              onClick={onToggleVehicle}
              className="flex items-center gap-2 rounded-lg border border-white/15 bg-[#0b0f17]/88 px-3.5 py-2 text-xs font-semibold text-white shadow-xl hover:bg-[#162033]"
            >
              <span className="rounded bg-white px-1.5 py-0.5 font-mono text-[10px] font-bold text-[#0b0f17]">F</span>
              <Car className="h-3.5 w-3.5 text-sky-400" />
              Enter {hud.nearestCarName}
            </button>
          )}
          {hud.nearestPoi && (
            <button
              type="button"
              onClick={() => onInteract(false)}
              className="flex items-center gap-2 rounded-lg border border-white/15 bg-[#0b0f17]/88 px-3.5 py-2 text-xs font-semibold text-white shadow-xl hover:bg-[#162033]"
            >
              <span
                className="rounded px-1.5 py-0.5 font-mono text-[10px] font-bold text-[#0b0f17]"
                style={{ backgroundColor: hud.nearestPoi.accent }}
              >
                E
              </span>
              {hud.nearestPoi.label}: {hud.nearestPoi.actionHint}
            </button>
          )}
          {hud.nearestPoi?.secondaryHint && (
            <button
              type="button"
              onClick={() => onInteract(true)}
              className="flex items-center gap-2 rounded-lg border border-red-400/35 bg-[#1b0e12]/90 px-3.5 py-2 text-xs font-semibold text-red-200 shadow-xl hover:bg-red-950"
            >
              <span className="rounded bg-red-500 px-1.5 py-0.5 font-mono text-[10px] font-bold text-white">R</span>
              {hud.nearestPoi.secondaryHint}
            </button>
          )}
        </div>
      )}

      {/* Bottom-Left Vehicle Instrument Cluster / Foot Hints */}
      <div className="pointer-events-auto absolute bottom-4 left-4 z-30 flex items-center gap-2">
        {hud.inVehicle ? (
          <div className="flex items-center gap-3 rounded-xl border border-white/15 bg-[#0b0f17]/88 px-3.5 py-2 text-white shadow-2xl">
            <div className="flex items-center gap-2">
              <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-white/12 bg-white/6 font-mono text-sm font-black text-amber-300">
                {gearLabel}
              </div>
              <div>
                <div className="flex items-baseline gap-1 leading-none">
                  <span className="font-display text-2xl font-bold tabular-nums">{hud.speedKmh}</span>
                  <span className="font-mono text-[9px] text-white/50">KM/H</span>
                </div>
                <div className="mt-1 flex items-center gap-2">
                  <div className="flex items-center gap-1" title="Nitro Boost">
                    <Zap className="h-2.5 w-2.5 text-amber-400" />
                    <div className="h-1 w-14 overflow-hidden rounded-sm bg-white/12">
                      <div className="h-full bg-amber-400" style={{ width: `${Math.max(0, Math.min(100, hud.boostCharge))}%` }} />
                    </div>
                  </div>
                  <div className="flex items-center gap-1" title="Fuel">
                    <Fuel className={`h-2.5 w-2.5 ${fuelPct < 20 ? 'text-red-400' : 'text-sky-400'}`} />
                    <div className="h-1 w-14 overflow-hidden rounded-sm bg-white/12">
                      <div
                        className={`h-full ${fuelPct < 20 ? 'bg-red-400' : 'bg-sky-400'}`}
                        style={{ width: `${fuelPct}%` }}
                      />
                    </div>
                  </div>
                </div>
              </div>
            </div>
            {hud.turboLevel > 0 && (
              <span className="rounded border border-amber-400/35 bg-amber-400/12 px-1.5 py-0.5 font-mono text-[9px] font-bold text-amber-300">
                T{hud.turboLevel}
              </span>
            )}
            <button
              type="button"
              onClick={onHonk}
              title="Horn [H]"
              className="rounded-lg border border-white/10 bg-white/6 p-2 text-white/80 hover:bg-white/15"
            >
              <Volume2 className="h-3.5 w-3.5" />
            </button>
            {(hud.vehicleKind === 'police' || hud.vehicleKind === 'ems') && (
              <button
                type="button"
                onClick={onToggleSiren}
                title="Siren [L]"
                className={`rounded-lg border p-2 ${
                  hud.sirenOn ? 'border-blue-400/60 bg-blue-500/80 text-white' : 'border-white/10 bg-white/6 text-white/70'
                }`}
              >
                <Siren className="h-3.5 w-3.5" />
              </button>
            )}
            <button
              type="button"
              onClick={onToggleVehicle}
              className="rounded-lg border border-red-400/35 bg-red-500/20 px-2.5 py-1.5 font-mono text-[10px] font-bold text-red-200 hover:bg-red-500/35"
            >
              EXIT [F]
            </button>
          </div>
        ) : (
          <div className="flex items-center gap-2 rounded-lg border border-white/12 bg-[#0b0f17]/84 px-3 py-2 font-mono text-[10px] text-white/75 shadow-lg">
            <span>WASD Move</span>
            <span className="text-white/25">·</span>
            <span>F Vehicle</span>
            <span className="text-white/25">·</span>
            <span>E Interact</span>
            <span className="text-white/25">·</span>
            <span>P Phone</span>
            <span className="hidden text-white/25 sm:inline">·</span>
            <span className="hidden text-white/55 sm:inline">{hud.pedestrianCount} NPCs · {hud.trafficCount} Traffic</span>
          </div>
        )}
        <button
          type="button"
          onClick={onOpenModes}
          className="rounded-lg border border-white/15 bg-[#0b0f17]/88 px-3 py-2 text-[10px] font-bold tracking-wider text-white shadow-lg transition-colors hover:bg-white/15"
        >
          MODES
        </button>
      </div>

      {/* SLIDE-OUT VOSK PHONE ([P]) — 6 Tabs: JOBS | ROLE | GARAGE | BANK | GPS | WORLD */}
      {isPhoneOpen && (
        <div className="pointer-events-auto absolute right-4 bottom-20 z-40 w-[312px] overflow-hidden rounded-2xl border border-white/15 bg-[#0b0f17]/95 text-white shadow-2xl">
          <div className="flex items-center justify-between border-b border-white/10 bg-[#111827] px-4 py-2.5">
            <span className="flex items-center gap-2 text-xs font-bold tracking-wider text-white">
              <Smartphone className="h-3.5 w-3.5 text-amber-400" />
              VOSK OS
            </span>
            <button type="button" onClick={onTogglePhone} className="rounded-md p-1 text-white/60 hover:bg-white/10 hover:text-white">
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="grid grid-cols-6 gap-0.5 border-b border-white/10 bg-[#0e1420] p-1 text-[9px] font-bold tracking-wide">
            {(
              [
                ['missions', 'JOBS'],
                ['roles', 'ROLE'],
                ['garage', 'MOD'],
                ['bank', 'BANK'],
                ['gps', 'GPS'],
                ['world', 'TIME'],
              ] as const
            ).map(([id, lbl]) => (
              <button
                key={id}
                type="button"
                onClick={() => setPhoneTab(id)}
                className={`rounded-md py-1.5 transition-colors ${
                  phoneTab === id ? 'bg-white text-[#0b0f17]' : 'text-white/60 hover:bg-white/8 hover:text-white'
                }`}
              >
                {lbl}
              </button>
            ))}
          </div>

          <div className="max-h-80 space-y-1.5 overflow-y-auto p-3">
            {phoneTab === 'missions' &&
              RP_CONTRACTS.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => {
                    onStartMission(c.id);
                    onTogglePhone();
                  }}
                  className="flex w-full flex-col gap-0.5 rounded-lg border border-white/10 bg-white/[0.04] px-3 py-2 text-left transition-colors hover:border-white/25 hover:bg-white/[0.08]"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold" style={{ color: c.color }}>
                      {c.title}
                    </span>
                    <span className="font-mono text-[10px] font-semibold text-emerald-400 tabular-nums">
                      +${c.payout.toLocaleString()}
                    </span>
                  </div>
                  <p className="text-[10px] leading-snug text-white/65">{c.summary}</p>
                  <div className="flex items-center justify-between font-mono text-[9px] text-white/45">
                    <span>{c.category} · {c.steps.length} stops · +{c.xp} XP</span>
                    {c.wantedOnStart > 0 && <span className="text-red-400">★{c.wantedOnStart}</span>}
                  </div>
                </button>
              ))}

            {phoneTab === 'roles' &&
              RP_ROLES.map((r) => (
                <button
                  key={r.id}
                  type="button"
                  onClick={() => {
                    onSelectRole(r.id);
                    onTogglePhone();
                  }}
                  className={`flex w-full items-center justify-between rounded-lg border px-3 py-2 text-left transition-colors ${
                    hud.role === r.id ? 'border-amber-400/50 bg-amber-400/10' : 'border-white/10 bg-white/[0.04] hover:bg-white/[0.08]'
                  }`}
                >
                  <div>
                    <p className="text-xs font-bold" style={{ color: r.color }}>
                      {r.label}
                    </p>
                    <p className="text-[10px] text-white/60">{r.perk}</p>
                  </div>
                  {hud.role === r.id && <span className="font-mono text-[9px] font-bold text-amber-300">ACTIVE</span>}
                </button>
              ))}

            {phoneTab === 'garage' && (
              <div className="space-y-2.5">
                <div className="grid grid-cols-3 gap-1.5">
                  <button
                    type="button"
                    onClick={() => onVehicleMod('repair')}
                    className="flex flex-col items-center gap-1 rounded-lg border border-white/10 bg-white/[0.05] px-2 py-2 text-[9px] font-bold text-white hover:bg-white/12"
                  >
                    <Wrench className="h-3.5 w-3.5 text-emerald-400" />
                    <span>Repair</span>
                    <span className="font-mono text-white/50">$150</span>
                  </button>
                  <button
                    type="button"
                    onClick={onRefuel}
                    className="flex flex-col items-center gap-1 rounded-lg border border-white/10 bg-white/[0.05] px-2 py-2 text-[9px] font-bold text-white hover:bg-white/12"
                  >
                    <Fuel className="h-3.5 w-3.5 text-sky-400" />
                    <span>Refuel</span>
                    <span className="font-mono text-white/50">$40</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onVehicleMod('turbo')}
                    className="flex flex-col items-center gap-1 rounded-lg border border-amber-400/25 bg-amber-400/10 px-2 py-2 text-[9px] font-bold text-amber-200 hover:bg-amber-400/20"
                  >
                    <Gauge className="h-3.5 w-3.5 text-amber-400" />
                    <span>Turbo T{Math.min(3, hud.turboLevel + 1)}</span>
                    <span className="font-mono text-amber-300/75">{hud.turboLevel >= 3 ? 'MAX' : `$${(hud.turboLevel + 1) * 1200}`}</span>
                  </button>
                </div>

                <div>
                  <p className="mb-1.5 flex items-center gap-1 text-[10px] font-semibold tracking-wider text-white/50 uppercase">
                    <Paintbrush className="h-3 w-3" /> Respray ($120)
                  </p>
                  <div className="grid grid-cols-4 gap-1.5">
                    {PAINT_SWATCHES.map((sw) => (
                      <button
                        key={sw.hex}
                        type="button"
                        onClick={() => onVehicleMod('paint', sw.hex)}
                        title={sw.name}
                        className="flex items-center gap-1.5 rounded-md border border-white/12 bg-white/[0.04] px-1.5 py-1 text-[9px] text-white/75 hover:bg-white/12"
                      >
                        <span className="h-2.5 w-2.5 shrink-0 rounded-sm border border-white/25" style={{ backgroundColor: sw.hex }} />
                        <span className="truncate">{sw.name}</span>
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-1">
                  <p className="text-[10px] font-semibold tracking-wider text-white/50 uppercase">Fleet Delivery</p>
                  {(
                    [
                      ['sports', 'Vosk GT Coupe', '#ea580c'],
                      ['muscle', 'Widebody V8', '#94a3b8'],
                      ['pickup', 'Baja 4x4 Truck', '#ef4444'],
                      ['police', 'LSPD Cruiser', '#3b82f6'],
                      ['taxi', 'Vosk Cab', '#facc15'],
                      ['ems', 'EMS Rescue', '#10b981'],
                    ] as const
                  ).map(([kind, label, color]) => (
                    <button
                      key={kind}
                      type="button"
                      onClick={() => {
                        onSpawnVehicle(kind);
                        onTogglePhone();
                      }}
                      className="flex w-full items-center justify-between rounded-lg border border-white/10 bg-white/[0.04] px-3 py-1.5 text-left hover:bg-white/[0.09]"
                    >
                      <span className="flex items-center gap-2 text-xs font-semibold">
                        <span className="h-2 w-2 rounded-sm" style={{ backgroundColor: color }} />
                        {label}
                      </span>
                      <span className="font-mono text-[9px] text-sky-400">CALL</span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {phoneTab === 'bank' && (
              <div className="space-y-2.5">
                <div className="rounded-xl border border-white/10 bg-white/[0.04] p-3">
                  <div className="flex items-center gap-1.5 text-[10px] font-semibold tracking-wider text-white/55 uppercase">
                    <Landmark className="h-3.5 w-3.5 text-emerald-400" />
                    Maze Bank Balance
                  </div>
                  <p className="mt-1 font-display text-2xl font-bold text-white tabular-nums">${hud.bank.toLocaleString()}</p>
                  <p className="font-mono text-[10px] text-emerald-400 tabular-nums">Wallet cash: ${hud.cash.toLocaleString()}</p>
                </div>

                <div>
                  <p className="mb-1 text-[10px] font-semibold tracking-wider text-white/50 uppercase">Deposit Cash</p>
                  <div className="grid grid-cols-3 gap-1.5">
                    <button type="button" onClick={() => onBankAction('deposit', 500)} className="rounded-lg border border-emerald-400/25 bg-emerald-500/12 py-1.5 font-mono text-[10px] font-bold text-emerald-300 hover:bg-emerald-500/22">+$500</button>
                    <button type="button" onClick={() => onBankAction('deposit', 1000)} className="rounded-lg border border-emerald-400/25 bg-emerald-500/12 py-1.5 font-mono text-[10px] font-bold text-emerald-300 hover:bg-emerald-500/22">+$1,000</button>
                    <button type="button" onClick={() => onBankAction('deposit', Math.max(0, hud.cash))} className="rounded-lg border border-emerald-400/25 bg-emerald-500/12 py-1.5 font-mono text-[10px] font-bold text-emerald-300 hover:bg-emerald-500/22">ALL</button>
                  </div>
                </div>

                <div>
                  <p className="mb-1 text-[10px] font-semibold tracking-wider text-white/50 uppercase">Withdraw to Wallet</p>
                  <div className="grid grid-cols-3 gap-1.5">
                    <button type="button" onClick={() => onBankAction('withdraw', 500)} className="rounded-lg border border-white/15 bg-white/[0.06] py-1.5 font-mono text-[10px] font-bold text-white hover:bg-white/14">-$500</button>
                    <button type="button" onClick={() => onBankAction('withdraw', 1000)} className="rounded-lg border border-white/15 bg-white/[0.06] py-1.5 font-mono text-[10px] font-bold text-white hover:bg-white/14">-$1,000</button>
                    <button type="button" onClick={() => onBankAction('withdraw', Math.max(0, hud.bank))} className="rounded-lg border border-white/15 bg-white/[0.06] py-1.5 font-mono text-[10px] font-bold text-white hover:bg-white/14">ALL</button>
                  </div>
                </div>
              </div>
            )}

            {phoneTab === 'gps' && (
              <>
                {RP_LOCATIONS.map((loc) => (
                  <button
                    key={loc.id}
                    type="button"
                    onClick={() => {
                      onSetWaypoint(loc.id);
                      onTogglePhone();
                    }}
                    className="flex w-full items-center justify-between rounded-lg border border-white/10 bg-white/[0.04] px-3 py-1.5 text-left hover:bg-white/[0.09]"
                  >
                    <span className="flex items-center gap-2 text-xs font-semibold">
                      <Crosshair className="h-3.5 w-3.5" style={{ color: loc.accent }} />
                      <span>{loc.label}</span>
                      <span className="font-mono text-[9px] text-white/40">{loc.district}</span>
                    </span>
                    <span className="font-mono text-[9px] text-amber-300">SET</span>
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => {
                    onSetWaypoint(null);
                    onTogglePhone();
                  }}
                  className="w-full rounded-lg bg-white/8 py-1.5 font-mono text-[10px] font-semibold text-white/70 hover:bg-white/14"
                >
                  Clear GPS Route
                </button>
              </>
            )}

            {phoneTab === 'world' && (
              <div className="space-y-2.5">
                <div>
                  <p className="mb-1.5 text-[10px] font-semibold tracking-wider text-white/50 uppercase">Time of Day</p>
                  <div className="grid grid-cols-2 gap-1.5">
                    {TOD_ORDER.map((t) => (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => onSetTimeOfDay(t.id)}
                        className={`flex items-center justify-center gap-1.5 rounded-lg border px-2.5 py-2 text-xs font-semibold transition-colors ${
                          hud.timeOfDay === t.id
                            ? 'border-amber-400/60 bg-amber-400/18 text-amber-200'
                            : 'border-white/10 bg-white/[0.04] text-white/75 hover:bg-white/10'
                        }`}
                      >
                        {t.icon}
                        <span>{t.label}</span>
                      </button>
                    ))}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={onToggleFog}
                  className="flex w-full items-center justify-between rounded-lg border border-white/12 bg-white/[0.05] px-3 py-2 text-xs font-semibold text-white hover:bg-white/10"
                >
                  <span className="flex items-center gap-2">
                    <CloudFog className="h-4 w-4 text-sky-300" />
                    Toggle Coastal Haze
                  </span>
                  <span className="font-mono text-[9px] text-white/55">SWITCH</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    onBribePolice();
                    onTogglePhone();
                  }}
                  className="w-full rounded-lg border border-emerald-400/35 bg-emerald-500/15 px-3 py-2 text-center text-xs font-bold text-emerald-300 hover:bg-emerald-500/25"
                >
                  Call Off Police (-$500)
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
};
