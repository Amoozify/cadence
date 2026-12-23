import React, { useState } from 'react';
import {
  Car,
  Crosshair,
  DollarSign,
  Gauge,
  Heart,
  MapPin,
  Shield,
  Siren,
  Smartphone,
  Star,
  Volume2,
  X,
} from 'lucide-react';
import {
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
  onSpawnVehicle: (kind: 'sports' | 'muscle' | 'pickup' | 'police' | 'taxi' | 'ems') => void;
  onSetWaypoint: (poiId: RpLocationDef['id'] | null) => void;
  onBribePolice: () => void;
  onHonk: () => void;
  onToggleSiren: () => void;
  onOpenModes: () => void;
}

const MAP_HALF = 175;
const mapPt = (v: number) => 66 + (v / MAP_HALF) * 58;

export const VoskCityRpHud: React.FC<VoskCityRpHudProps> = ({
  hud,
  isPhoneOpen,
  onTogglePhone,
  onInteract,
  onToggleVehicle,
  onSelectRole,
  onSpawnVehicle,
  onSetWaypoint,
  onBribePolice,
  onHonk,
  onToggleSiren,
  onOpenModes,
}) => {
  const [phoneTab, setPhoneTab] = useState<'roles' | 'garage' | 'gps' | 'services'>('roles');
  const activeRole = RP_ROLES.find((r) => r.id === hud.role) ?? RP_ROLES[0];

  return (
    <>
      {/* TOP-LEFT: GTA-Style Rounded Radar Minimap + Health / Armor Bars */}
      <div className="pointer-events-auto absolute top-16 left-4 z-30 flex flex-col gap-1.5">
        <div className="relative h-36 w-36 overflow-hidden rounded-2xl border-2 border-[#141923] bg-[#507c38] shadow-[0_4px_0_#141923]">
          <svg viewBox="0 0 132 132" className="h-full w-full">
            {/* Golden Beach & Turquoise Ocean */}
            <rect x="0" y={mapPt(145)} width="132" height="20" fill="#f2cf84" />
            <rect x="0" y={mapPt(165)} width="132" height="60" fill="#169cc4" />
            {/* Sidewalk City Block */}
            <rect x={mapPt(-145)} y={mapPt(-145)} width={mapPt(145) - mapPt(-145)} height={mapPt(145) - mapPt(-145)} fill="#cbd5e1" rx="2" />
            {/* 5×5 Street Grid */}
            {RP_ROAD_COORDS.map((c) => (
              <React.Fragment key={c}>
                <line x1={mapPt(c)} y1={mapPt(-145)} x2={mapPt(c)} y2={mapPt(145)} stroke="#334155" strokeWidth="4.4" />
                <line x1={mapPt(-145)} y1={mapPt(c)} x2={mapPt(145)} y2={mapPt(c)} stroke="#334155" strokeWidth="4.4" />
              </React.Fragment>
            ))}
            {/* Blips: POIs, Traffic, Police, Gold Waypoint, Friends */}
            {hud.blips.map((b, idx) => (
              <circle
                key={idx}
                cx={mapPt(b.x)}
                cy={mapPt(b.z)}
                r={b.kind === 'mission' ? 4.2 : b.kind === 'poi' ? 3.1 : b.kind === 'police' ? 2.6 : 1.7}
                fill={b.color}
                stroke={b.kind === 'mission' || b.kind === 'poi' ? '#0f172a' : 'none'}
                strokeWidth="0.9"
              />
            ))}
            {/* Self Directional Arrow */}
            <g transform={`translate(${mapPt(hud.playerX)}, ${mapPt(hud.playerZ)}) rotate(${(-hud.playerYaw * 180) / Math.PI + 180})`}>
              <polygon points="0,-5.5 4.2,4.5 0,2.2 -4.2,4.5" fill="#ffffff" stroke="#0f172a" strokeWidth="1.2" />
            </g>
          </svg>
        </div>

        {/* Health & Armor Bars */}
        <div className="flex w-36 flex-col gap-1 rounded-xl border-2 border-[#141923] bg-[#0f172a]/92 p-1.5 shadow-[0_3px_0_#141923]">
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
      </div>

      {/* TOP-RIGHT: GTA Cash, Wanted Stars, Role & Phone Button */}
      <div className="pointer-events-auto absolute top-16 right-4 z-30 flex flex-col items-end gap-2">
        <div className="rounded-2xl border-2 border-[#141923] bg-[#0f172a]/92 px-3.5 py-2 text-right text-white shadow-[0_4px_0_#141923]">
          <div className="flex items-center justify-end gap-1 font-display text-xl font-black text-emerald-400 tabular-nums">
            <DollarSign className="h-4 w-4 stroke-[3]" />
            <span>{hud.cash.toLocaleString()}</span>
          </div>
          <div className="font-mono text-[10px] font-bold text-white/65 tabular-nums">
            BANK ${hud.bank.toLocaleString()}
          </div>
        </div>

        {/* Wanted Stars */}
        <div className="flex items-center gap-1 rounded-xl border-2 border-[#141923] bg-[#0f172a]/92 px-2.5 py-1.5 shadow-[0_3px_0_#141923]">
          {[1, 2, 3, 4, 5].map((s) => (
            <Star
              key={s}
              className={`h-4 w-4 ${
                s <= hud.wantedStars
                  ? 'fill-amber-400 text-amber-300'
                  : 'fill-white/10 text-white/20'
              }`}
            />
          ))}
        </div>

        {/* Role + Mission */}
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

        {(hud.missionTitle || hud.waypointLabel) && (
          <div className="max-w-[230px] rounded-xl border-2 border-[#141923] bg-amber-400 px-3 py-1.5 text-right text-[#0f172a] shadow-[0_3px_0_#141923]">
            <div className="flex items-center justify-end gap-1 font-display text-[11px] font-black">
              <MapPin className="h-3.5 w-3.5" />
              <span className="truncate">{hud.missionTitle ?? `GPS: ${hud.waypointLabel}`}</span>
            </div>
            {hud.missionTitle && (
              <div className="font-mono text-[10px] font-extrabold">REWARD +${hud.missionPayout}</div>
            )}
          </div>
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
            <button
              type="button"
              onClick={onHonk}
              title="Horn [H]"
              className="rounded-lg bg-white/12 p-2 hover:bg-white/20"
            >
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

      {/* SLIDE-OUT RP PHONE ([P]) */}
      {isPhoneOpen && (
        <div className="pointer-events-auto absolute right-4 bottom-20 z-40 w-[268px] overflow-hidden rounded-3xl border-4 border-[#141923] bg-[#0f172a] text-white shadow-[0_8px_0_#141923]">
          <div className="flex items-center justify-between border-b border-white/10 bg-[#1e293b] px-4 py-2.5">
            <span className="flex items-center gap-1.5 font-display text-xs font-black tracking-wide text-amber-300">
              <Smartphone className="h-3.5 w-3.5" />
              VOSK PHONE
            </span>
            <button type="button" onClick={onTogglePhone} className="rounded-lg p-1 hover:bg-white/10">
              <X className="h-4 w-4 text-white/75" />
            </button>
          </div>

          <div className="grid grid-cols-4 gap-1 border-b border-white/10 bg-[#152033] p-1.5 text-[10px] font-black">
            {(
              [
                ['roles', 'JOBS'],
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

          <div className="max-h-64 space-y-1.5 overflow-y-auto p-3">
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
                    hud.role === r.id
                      ? 'border-amber-400 bg-amber-400/15'
                      : 'border-white/10 bg-white/6 hover:bg-white/12'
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
                  ['pickup', 'Trail 4x4', '#ef4444'],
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
                      {loc.label}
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
                    onSetWaypoint('hospital');
                    onTogglePhone();
                  }}
                  className="w-full rounded-xl bg-white/10 px-3 py-2 text-center text-xs font-bold text-white"
                >
                  Route to Hospital
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onSetWaypoint('bank');
                    onTogglePhone();
                  }}
                  className="w-full rounded-xl bg-red-500/25 px-3 py-2 text-center text-xs font-bold text-red-200"
                >
                  Route to Bank Heist
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
};
