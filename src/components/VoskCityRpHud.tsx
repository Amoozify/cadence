import React, { useState } from 'react';
import {
  Briefcase,
  Car,
  Crosshair,
  DollarSign,
  Flag,
  Gauge,
  Heart,
  MapPin,
  Shield,
  Siren,
  Smartphone,
  Star,
  Trophy,
  Volume2,
  X,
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
  onHonk: () => void;
  onToggleSiren: () => void;
  onOpenModes: () => void;
}

const MAP_HALF = 370;
const mapPt = (v: number) => 70 + (v / MAP_HALF) * 63;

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
  onHonk,
  onToggleSiren,
  onOpenModes,
}) => {
  const [phoneTab, setPhoneTab] = useState<'missions' | 'roles' | 'garage' | 'gps' | 'services'>('missions');
  const activeRole = RP_ROLES.find((r) => r.id === hud.role) ?? RP_ROLES[0];

  return (
    <>
      {/* TOP-LEFT: Huge Multi-District GTA Radar Minimap + District + Health/Armor */}
      <div className="pointer-events-auto absolute top-16 left-4 z-30 flex flex-col gap-1.5">
        <div className="relative h-40 w-40 overflow-hidden rounded-2xl border-2 border-[#141923] bg-[#4c7d36] shadow-[0_4px_0_#141923]">
          <svg viewBox="0 0 140 140" className="h-full w-full">
            {/* Golden Beach, South Ocean & East Harbor Bay */}
            <rect x="0" y={mapPt(242)} width="140" height={mapPt(310) - mapPt(242)} fill="#f2cf84" />
            <rect x="0" y={mapPt(308)} width="140" height="45" fill="#169cc4" />
            <rect x={mapPt(325)} y="0" width="45" height="140" fill="#169cc4" />
            {/* Western LVIA Airport Runway & Eastern Sandy Docks */}
            <rect x={mapPt(-358)} y={mapPt(-160)} width={mapPt(-248) - mapPt(-358)} height={mapPt(160) - mapPt(-160)} fill="#475569" rx="1" />
            <line x1={mapPt(-322)} y1={mapPt(-140)} x2={mapPt(-322)} y2={mapPt(140)} stroke="#f8fafc" strokeWidth="2.5" strokeDasharray="3 2" />
            <rect x={mapPt(248)} y={mapPt(-120)} width={mapPt(365) - mapPt(248)} height={mapPt(160) - mapPt(-120)} fill="#64748b" rx="1" />
            {/* Concrete City Block */}
            <rect
              x={mapPt(-215)}
              y={mapPt(-215)}
              width={mapPt(215) - mapPt(-215)}
              height={mapPt(215) - mapPt(-215)}
              fill="#cbd5e1"
              rx="2"
            />
            {/* Outer Ring Highway */}
            <rect
              x={mapPt(-RP_HIGHWAY_COORD)}
              y={mapPt(-RP_HIGHWAY_COORD)}
              width={mapPt(RP_HIGHWAY_COORD) - mapPt(-RP_HIGHWAY_COORD)}
              height={mapPt(RP_HIGHWAY_COORD) - mapPt(-RP_HIGHWAY_COORD)}
              fill="none"
              stroke="#1e293b"
              strokeWidth="3.2"
            />
            {/* Del Perro Pier */}
            <rect x={mapPt(-10)} y={mapPt(255)} width={Math.max(3, mapPt(10) - mapPt(-10))} height={mapPt(355) - mapPt(255)} fill="#9a6840" />
            {/* 7×7 Street Grid */}
            {RP_ROAD_COORDS.map((c) => (
              <React.Fragment key={c}>
                <line x1={mapPt(c)} y1={mapPt(-215)} x2={mapPt(c)} y2={mapPt(215)} stroke="#334155" strokeWidth="2.2" />
                <line x1={mapPt(-215)} y1={mapPt(c)} x2={mapPt(215)} y2={mapPt(c)} stroke="#334155" strokeWidth="2.2" />
              </React.Fragment>
            ))}
            {/* Blips */}
            {hud.blips.map((b, idx) => (
              <circle
                key={idx}
                cx={mapPt(b.x)}
                cy={mapPt(b.z)}
                r={b.kind === 'mission' ? 4.4 : b.kind === 'poi' ? 2.8 : b.kind === 'police' ? 2.4 : b.kind === 'stash' ? 2.0 : 1.4}
                fill={b.color}
                stroke={b.kind === 'mission' || b.kind === 'poi' ? '#0f172a' : 'none'}
                strokeWidth="0.8"
              />
            ))}
            {/* Self Directional Arrow */}
            <g transform={`translate(${mapPt(hud.playerX)}, ${mapPt(hud.playerZ)}) rotate(${(-hud.playerYaw * 180) / Math.PI + 180})`}>
              <polygon points="0,-5.5 4.2,4.5 0,2.2 -4.2,4.5" fill="#ffffff" stroke="#0f172a" strokeWidth="1.2" />
            </g>
          </svg>
          <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-[#0f172a]/85 px-2 py-0.5 text-center font-display text-[9px] font-black tracking-wider text-amber-300 uppercase">
            {hud.district}
          </div>
        </div>

        {/* Health & Armor Bars */}
        <div className="flex w-40 flex-col gap-1 rounded-xl border-2 border-[#141923] bg-[#0f172a]/92 p-1.5 shadow-[0_3px_0_#141923]">
          <div className="flex items-center gap-1.5">
            <Heart className="h-3 w-3 shrink-0 fill-emerald-400 text-emerald-400" />
            <div className="h-2 flex-1 overflow-hidden rounded-full bg-white/15">
              <div className="h-full bg-emerald-400" style={{ width: `${Math.max(0, Math.min(100, hud.health))}%` }} />
            </div>
          </div>
          <div className="flex items-center gap-1.5">
            <Shield className="h-3 w-3 shrink-0 fill-sky-400 text-sky-400" />
            <div className="h-2 flex-1 overflow-hidden rounded-full bg-white/15">
              <div className="h-full bg-sky-400" style={{ width: `${Math.max(0, Math.min(100, hud.armor))}%` }} />
            </div>
          </div>
        </div>

        {/* World Collectibles & Stunts Pill */}
        <div className="flex w-40 items-center justify-between rounded-xl border-2 border-[#141923] bg-[#0f172a]/92 px-2.5 py-1 font-mono text-[10px] font-extrabold text-white shadow-[0_3px_0_#141923]">
          <span className="flex items-center gap-1 text-emerald-300">
            <Briefcase className="h-3 w-3" /> {hud.stashesFound}/{hud.totalStashes}
          </span>
          <span className="flex items-center gap-1 text-amber-300">
            <Flag className="h-3 w-3" /> {hud.stuntsDone}/{hud.totalStunts}
          </span>
          <span className="flex items-center gap-1 text-sky-300">
            <Trophy className="h-3 w-3" /> {hud.missionsCompleted}
          </span>
        </div>
      </div>

      {/* TOP-RIGHT: Cash, Rank, Wanted Stars, Mission Tracker & Phone Button */}
      <div className="pointer-events-auto absolute top-16 right-4 z-30 flex flex-col items-end gap-1.5">
        <div className="rounded-2xl border-2 border-[#141923] bg-[#0f172a]/92 px-3.5 py-2 text-right text-white shadow-[0_4px_0_#141923]">
          <div className="flex items-center justify-end gap-1 font-display text-xl font-black text-emerald-400 tabular-nums">
            <DollarSign className="h-4 w-4 stroke-[3]" />
            <span>{hud.cash.toLocaleString()}</span>
          </div>
          <div className="font-mono text-[10px] font-bold text-white/65 tabular-nums">
            BANK ${hud.bank.toLocaleString()} · LVL {hud.level}
          </div>
          <div className="font-display text-[10px] font-bold text-amber-300">{hud.rankTitle}</div>
        </div>

        {/* Wanted Stars */}
        <div className="flex items-center gap-1 rounded-xl border-2 border-[#141923] bg-[#0f172a]/92 px-2.5 py-1.5 shadow-[0_3px_0_#141923]">
          {[1, 2, 3, 4, 5].map((s) => (
            <Star
              key={s}
              className={`h-4 w-4 ${s <= hud.wantedStars ? 'fill-amber-400 text-amber-300' : 'fill-white/10 text-white/20'}`}
            />
          ))}
        </div>

        {/* Role + Phone */}
        <div className="flex items-center gap-1.5">
          <span
            className="rounded-xl border-2 border-[#141923] px-2.5 py-1 font-display text-[11px] font-black tracking-wide text-[#0f172a] shadow-[0_3px_0_#141923]"
            style={{ backgroundColor: activeRole.color }}
          >
            {activeRole.label.toUpperCase()}
          </span>
          <button
            type="button"
            onClick={onTogglePhone}
            className="flex items-center gap-1.5 rounded-xl border-2 border-[#141923] bg-[#f8fafc] px-2.5 py-1 font-display text-[11px] font-black text-[#0f172a] shadow-[0_3px_0_#141923] hover:bg-amber-300"
          >
            <Smartphone className="h-3.5 w-3.5" />
            <span>[P] PHONE</span>
          </button>
        </div>

        {/* Active Multi-Step Mission or GPS Tracker */}
        {(hud.missionTitle || hud.waypointLabel) ? (
          <div className="w-[235px] rounded-xl border-2 border-[#141923] bg-amber-400 px-3 py-2 text-right text-[#0f172a] shadow-[0_3px_0_#141923]">
            <div className="flex items-center justify-between font-mono text-[9px] font-black">
              <span>{hud.missionProgress ? `STEP ${hud.missionProgress}` : 'GPS PIN'}</span>
              <span>{hud.missionTitle ? `${hud.missionDistM}m` : `${hud.waypointDistM}m`}</span>
            </div>
            <div className="mt-0.5 flex items-center justify-end gap-1 font-display text-xs font-black">
              <MapPin className="h-3.5 w-3.5 shrink-0" />
              <span className="truncate">{hud.missionTitle ?? hud.waypointLabel}</span>
            </div>
            {hud.missionStepLabel && (
              <div className="truncate text-[10px] font-bold text-[#0f172a]/85">{hud.missionStepLabel}</div>
            )}
            {hud.missionTitle && (
              <div className="mt-0.5 font-mono text-[10px] font-black">REWARD +${hud.missionPayout.toLocaleString()}</div>
            )}
          </div>
        ) : (
          <button
            type="button"
            onClick={() => {
              setPhoneTab('missions');
              if (!isPhoneOpen) onTogglePhone();
            }}
            className="rounded-xl border-2 border-[#141923] bg-amber-400 px-3 py-1.5 font-display text-[11px] font-black text-[#0f172a] shadow-[0_3px_0_#141923] hover:bg-amber-300"
          >
            + PICK A MISSION ({RP_CONTRACTS.length})
          </button>
        )}
      </div>

      {/* Status Banner Toast */}
      {hud.statusBanner && (
        <div
          key={hud.statusBanner.id}
          className="pointer-events-none absolute top-18 left-1/2 z-40 -translate-x-1/2 rounded-2xl border-2 border-[#141923] bg-[#0f172a]/95 px-4 py-2 font-display text-xs font-black tracking-wide shadow-[0_4px_0_#141923]"
          style={{ color: hud.statusBanner.color }}
        >
          {hud.statusBanner.text}
        </div>
      )}

      {/* BUSTED Overlay */}
      {hud.bustedTimer > 0 && (
        <div className="pointer-events-none absolute inset-0 z-40 flex items-center justify-center bg-black/50">
          <div className="rounded-3xl border-4 border-[#141923] bg-red-600 px-10 py-5 text-center shadow-[0_8px_0_#141923]">
            <p className="font-display text-5xl font-black tracking-widest text-white">BUSTED!</p>
            <p className="mt-1 font-mono text-xs font-bold text-white/90">Releasing at LSPD HQ...</p>
          </div>
        </div>
      )}

      {/* Bottom-Center Proximity Prompts */}
      {(hud.nearestPoi || hud.nearestCarName) && !hud.inVehicle && (
        <div className="pointer-events-auto absolute bottom-20 left-1/2 z-30 flex -translate-x-1/2 flex-wrap justify-center gap-2">
          {hud.nearestCarName && (
            <button
              type="button"
              onClick={onToggleVehicle}
              className="flex items-center gap-2 rounded-2xl border-2 border-[#141923] bg-sky-400 px-4 py-2 font-display text-xs font-black text-[#0f172a] shadow-[0_4px_0_#141923] hover:bg-sky-300"
            >
              <span className="rounded bg-[#0f172a] px-1.5 py-0.5 font-mono text-[10px] text-white">F</span>
              <Car className="h-4 w-4" />
              Enter / Hijack {hud.nearestCarName}
            </button>
          )}
          {hud.nearestPoi && (
            <button
              type="button"
              onClick={() => onInteract(false)}
              style={{ backgroundColor: hud.nearestPoi.accent }}
              className="flex items-center gap-2 rounded-2xl border-2 border-[#141923] px-4 py-2 font-display text-xs font-black text-[#0f172a] shadow-[0_4px_0_#141923]"
            >
              <span className="rounded bg-[#0f172a] px-1.5 py-0.5 font-mono text-[10px] text-white">E</span>
              {hud.nearestPoi.label}: {hud.nearestPoi.actionHint}
            </button>
          )}
          {hud.nearestPoi?.secondaryHint && (
            <button
              type="button"
              onClick={() => onInteract(true)}
              className="flex items-center gap-2 rounded-2xl border-2 border-[#141923] bg-red-500 px-4 py-2 font-display text-xs font-black text-white shadow-[0_4px_0_#141923]"
            >
              <span className="rounded bg-[#0f172a] px-1.5 py-0.5 font-mono text-[10px] text-white">R</span>
              {hud.nearestPoi.secondaryHint}
            </button>
          )}
        </div>
      )}

      {/* Bottom-Left Controls / Vehicle Speedometer */}
      <div className="pointer-events-auto absolute bottom-4 left-4 z-30 flex items-center gap-2">
        {hud.inVehicle ? (
          <div className="flex items-center gap-3 rounded-2xl border-2 border-[#141923] bg-[#0f172a]/94 px-3.5 py-2 text-white shadow-[0_4px_0_#141923]">
            <Gauge className="h-5 w-5 text-amber-400" />
            <div>
              <div className="flex items-baseline gap-1 leading-none">
                <span className="font-display text-2xl font-black tabular-nums">{hud.speedKmh}</span>
                <span className="font-mono text-[10px] text-white/60">KM/H</span>
              </div>
              <div className="mt-1 h-1.5 w-24 overflow-hidden rounded-full bg-white/15">
                <div className="h-full bg-amber-400" style={{ width: `${hud.boostCharge}%` }} />
              </div>
            </div>
            <button type="button" onClick={onHonk} title="Horn [H]" className="rounded-lg bg-white/12 p-2 hover:bg-white/20">
              <Volume2 className="h-4 w-4" />
            </button>
            {(hud.vehicleKind === 'police' || hud.vehicleKind === 'ems') && (
              <button
                type="button"
                onClick={onToggleSiren}
                title="Siren [L]"
                className={`rounded-lg p-2 ${hud.sirenOn ? 'bg-blue-500 text-white' : 'bg-white/12 text-white/75'}`}
              >
                <Siren className="h-4 w-4" />
              </button>
            )}
            <button
              type="button"
              onClick={onToggleVehicle}
              className="rounded-lg bg-red-500 px-2.5 py-1.5 font-mono text-[10px] font-black text-white"
            >
              [F] EXIT
            </button>
          </div>
        ) : (
          <div className="rounded-xl border-2 border-[#141923] bg-[#0f172a]/92 px-3 py-2 font-mono text-[10px] font-bold text-white/85 shadow-[0_3px_0_#141923]">
            WASD · F Hijack · E Action · P Phone · {hud.pedestrianCount} NPCs · {hud.trafficCount} Cars
          </div>
        )}
        <button
          type="button"
          onClick={onOpenModes}
          className="rounded-xl border-2 border-[#141923] bg-amber-400 px-3 py-2 font-display text-[11px] font-black text-[#0f172a] shadow-[0_3px_0_#141923] hover:bg-amber-300"
        >
          MODES
        </button>
      </div>

      {/* SLIDE-OUT VOSK PHONE WITH MISSION BOARD ([P]) */}
      {isPhoneOpen && (
        <div className="pointer-events-auto absolute right-4 bottom-20 z-40 w-[292px] overflow-hidden rounded-3xl border-4 border-[#141923] bg-[#0f172a] text-white shadow-[0_8px_0_#141923]">
          <div className="flex items-center justify-between border-b border-white/10 bg-[#1e293b] px-4 py-2.5">
            <span className="flex items-center gap-1.5 font-display text-xs font-black tracking-wide text-amber-300">
              <Smartphone className="h-3.5 w-3.5" />
              VOSK PHONE
            </span>
            <button type="button" onClick={onTogglePhone} className="rounded-lg p-1 hover:bg-white/10">
              <X className="h-4 w-4 text-white/75" />
            </button>
          </div>

          <div className="grid grid-cols-5 gap-1 border-b border-white/10 bg-[#152033] p-1.5 text-[9px] font-black">
            {(
              [
                ['missions', 'JOBS'],
                ['roles', 'ROLE'],
                ['garage', 'CARS'],
                ['gps', 'GPS'],
                ['services', '911'],
              ] as const
            ).map(([id, lbl]) => (
              <button
                key={id}
                type="button"
                onClick={() => setPhoneTab(id)}
                className={`rounded-lg py-1.5 ${
                  phoneTab === id ? 'bg-amber-400 text-[#0f172a]' : 'text-white/70 hover:bg-white/10'
                }`}
              >
                {lbl}
              </button>
            ))}
          </div>

          <div className="max-h-72 space-y-1.5 overflow-y-auto p-3">
            {phoneTab === 'missions' &&
              RP_CONTRACTS.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => {
                    onStartMission(c.id);
                    onTogglePhone();
                  }}
                  className="flex w-full flex-col gap-0.5 rounded-xl border border-white/10 bg-white/6 px-3 py-2 text-left transition-colors hover:border-amber-400/60 hover:bg-white/12"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-display text-xs font-black" style={{ color: c.color }}>
                      {c.title}
                    </span>
                    <span className="font-mono text-[9px] font-black text-emerald-300">
                      +${c.payout.toLocaleString()}
                    </span>
                  </div>
                  <p className="text-[10px] leading-snug text-white/70">{c.summary}</p>
                  <div className="flex items-center justify-between font-mono text-[9px] font-bold text-white/50">
                    <span>{c.category} · {c.steps.length} STOPS · +{c.xp} XP</span>
                    {c.wantedOnStart > 0 && <span className="text-red-300">★{c.wantedOnStart}</span>}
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
                  className={`flex w-full items-center justify-between rounded-xl border px-3 py-2 text-left transition-colors ${
                    hud.role === r.id ? 'border-amber-400 bg-amber-400/15' : 'border-white/10 bg-white/6 hover:bg-white/12'
                  }`}
                >
                  <div>
                    <p className="font-display text-xs font-black" style={{ color: r.color }}>
                      {r.label}
                    </p>
                    <p className="text-[10px] text-white/65">{r.perk}</p>
                  </div>
                  {hud.role === r.id && <span className="font-mono text-[9px] font-bold text-amber-300">ACTIVE</span>}
                </button>
              ))}

            {phoneTab === 'garage' &&
              (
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
                  className="flex w-full items-center justify-between rounded-xl border border-white/10 bg-white/6 px-3 py-2 text-left hover:bg-white/12"
                >
                  <span className="flex items-center gap-2 font-display text-xs font-black">
                    <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: color }} />
                    {label}
                  </span>
                  <span className="font-mono text-[10px] text-sky-300">SPAWN</span>
                </button>
              ))}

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
                    className="flex w-full items-center justify-between rounded-xl border border-white/10 bg-white/6 px-3 py-2 text-left hover:bg-white/12"
                  >
                    <span className="flex items-center gap-2 text-xs font-bold">
                      <Crosshair className="h-3.5 w-3.5" style={{ color: loc.accent }} />
                      <span>{loc.label}</span>
                      <span className="font-mono text-[9px] text-white/45">{loc.district}</span>
                    </span>
                    <span className="font-mono text-[10px] text-amber-300">PIN</span>
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => {
                    onSetWaypoint(null);
                    onTogglePhone();
                  }}
                  className="w-full rounded-xl bg-white/10 py-1.5 font-mono text-[10px] font-bold text-white/75"
                >
                  Clear GPS
                </button>
              </>
            )}

            {phoneTab === 'services' && (
              <div className="space-y-2">
                <button
                  type="button"
                  onClick={() => {
                    onBribePolice();
                    onTogglePhone();
                  }}
                  className="w-full rounded-xl border-2 border-[#141923] bg-emerald-400 px-3 py-2.5 text-center font-display text-xs font-black text-[#0f172a]"
                >
                  Call Off Police (-$500)
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onSetWaypoint('airport');
                    onTogglePhone();
                  }}
                  className="w-full rounded-xl bg-white/10 px-3 py-2 text-center text-xs font-bold text-white"
                >
                  Route to LVIA Airport
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onSetWaypoint('pier');
                    onTogglePhone();
                  }}
                  className="w-full rounded-xl bg-white/10 px-3 py-2 text-center text-xs font-bold text-white"
                >
                  Route to Del Perro Pier
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onStartMission('vault-heist');
                    onTogglePhone();
                  }}
                  className="w-full rounded-xl bg-red-500/25 px-3 py-2 text-center text-xs font-bold text-red-200"
                >
                  Start Union Vault Heist (+$4,500)
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
};
