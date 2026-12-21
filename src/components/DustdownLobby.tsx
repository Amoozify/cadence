import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import {
  Bot,
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  Play,
  Send,
  UserPlus,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import {
  DUSTDOWN_CHARACTERS,
  DustdownCharacterId,
  DustdownLobbyMember,
  getDustdownCharacter,
  normalizeDustdownRoomCode,
} from '../lib/dustdownConfig';
import {
  addWesternLighting,
  applyStudioEnvironment,
  buildCowboyCharacter,
  buildDesertPerimeter,
  buildFrontierBuilding,
  buildSaloonBuilding,
  buildStagecoach,
  buildTumbleweed,
  CowboyRig,
  createDustGroundTexture,
  createDustHazePoints,
  createSurfaceBumpTexture,
  createWesternRenderer,
  createWesternSky,
  detectSoftwareGl,
} from '../lib/dustdownScene';
import { dustdownAudio } from '../lib/dustdownAudio';

interface DustdownLobbyProps {
  roomCode: string;
  selfUid: string;
  members: DustdownLobbyMember[];
  selectedCharacter: DustdownCharacterId;
  isReady: boolean;
  isHost: boolean;
  botsEnabled: boolean;
  connectionStatus: 'connecting' | 'connected' | 'offline';
  soundEnabled: boolean;
  onSelectCharacter: (id: DustdownCharacterId) => void;
  onToggleReady: () => void;
  onToggleBots: () => void;
  onStartMatch: () => void;
  onJoinRoom: (code: string) => void;
  onOpenInvite: () => void;
  onToggleSound: () => void;
  onClose: () => void;
}

interface ProjectedTag {
  uid: string;
  displayName: string;
  avatar: string;
  characterName: string;
  ready: boolean;
  isSelf: boolean;
  accentHex: string;
  x: number;
  y: number;
  visible: boolean;
}

// Pre-allocated math helpers (zero GC inside animation loop)
const _headWorld = new THREE.Vector3();

// Exact hero framing inspired by the user's reference screenshot:
// Leader stands right-of-center in front of the red SALOON with stagecoach down the road behind
const LOBBY_SLOTS: Array<{ x: number; z: number; yaw: number }> = [
  { x: 1.8, z: 3.1, yaw: -0.18 },
  { x: -1.1, z: 1.4, yaw: 0.14 },
  { x: 4.5, z: 1.0, yaw: -0.35 },
  { x: -3.8, z: 2.3, yaw: 0.25 },
];

export const DustdownLobby: React.FC<DustdownLobbyProps> = ({
  roomCode,
  selfUid,
  members,
  selectedCharacter,
  isReady,
  isHost,
  botsEnabled,
  connectionStatus,
  soundEnabled,
  onSelectCharacter,
  onToggleReady,
  onToggleBots,
  onStartMatch,
  onJoinRoom,
  onOpenInvite,
  onToggleSound,
  onClose,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const membersRef = useRef<DustdownLobbyMember[]>(members);
  const selfUidRef = useRef(selfUid);
  const tagElsRef = useRef<Map<string, HTMLDivElement>>(new Map());
  const [tags, setTags] = useState<ProjectedTag[]>([]);
  const [copiedCode, setCopiedCode] = useState(false);
  const [joinInput, setJoinInput] = useState('');
  const [dockCollapsed, setDockCollapsed] = useState(false);

  const orbitYawRef = useRef(0);
  const dragRef = useRef<{ active: boolean; lastX: number }>({
    active: false,
    lastX: 0,
  });

  useEffect(() => {
    membersRef.current = members;
  }, [members]);

  useEffect(() => {
    selfUidRef.current = selfUid;
  }, [selfUid]);

  // Synchronize React tag overlay structure when membership or class changes
  useEffect(() => {
    setTags(
      members.slice(0, 4).map((m) => {
        const spec = getDustdownCharacter(m.characterId);
        return {
          uid: m.uid,
          displayName: m.displayName,
          avatar: m.avatar,
          characterName: spec.name,
          ready: m.ready,
          isSelf: m.uid === selfUid,
          accentHex: spec.accentHex,
          x: 0,
          y: 0,
          visible: false,
        };
      })
    );
  }, [members, selfUid]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = detectSoftwareGl();
    const renderer = createWesternRenderer(container, isSoftwareGl);
    const maxAniso = renderer.capabilities.getMaxAnisotropy();

    const scene = new THREE.Scene();
    const envTex = applyStudioEnvironment(renderer, scene);
    const sky = createWesternSky(scene);
    addWesternLighting(scene, isSoftwareGl, 32);

    const camera = new THREE.PerspectiveCamera(
      44,
      Math.max(1, container.clientWidth) / Math.max(1, container.clientHeight),
      0.1,
      260
    );

    // Extended dusty frontier ground with procedural bump map
    const groundTex = createDustGroundTexture(maxAniso);
    const groundBump = createSurfaceBumpTexture('dirt', maxAniso);
    const ground = new THREE.Mesh(
      new THREE.PlaneGeometry(240, 240),
      new THREE.MeshStandardMaterial({
        map: groundTex,
        bumpMap: groundBump,
        bumpScale: 0.08,
        roughness: 0.95,
        metalness: 0,
      })
    );
    ground.rotation.x = -Math.PI * 0.5;
    ground.receiveShadow = true;
    scene.add(ground);

    const dustHaze = createDustHazePoints(scene);
    const tumbleweed = buildTumbleweed();
    tumbleweed.position.set(-14, 0.44, -4.5);
    scene.add(tumbleweed);

    buildDesertPerimeter(scene);

    // Hero SALOON framed behind left side exactly like the reference screenshot
    const saloon = buildSaloonBuilding(maxAniso);
    saloon.position.set(-5.6, 0, -6.2);
    saloon.rotation.y = 0.42;
    scene.add(saloon);

    // Opposite street building peeking right behind stagecoach
    const bank = buildFrontierBuilding('BANK', '#8c694a', '#523b26', 10, 5.8, 7.5, maxAniso);
    bank.position.set(17.5, 0, -14);
    bank.rotation.y = -Math.PI * 0.5 - 0.12;
    scene.add(bank);

    // Stagecoach parked down the dusty street on the right background
    const coach = buildStagecoach(maxAniso);
    coach.position.set(7.2, 0, -8.8);
    coach.rotation.y = 0.18;
    scene.add(coach);

    // 4 Reusable Low-Poly Gunslinger Rigs placed on the lobby street
    const slotRigs: Array<{
      rig: CowboyRig;
      currentChar: DustdownCharacterId | null;
      uid: string | null;
    }> = LOBBY_SLOTS.map((slot) => {
      const rig = buildCowboyCharacter('lobo', maxAniso);
      rig.group.position.set(slot.x, 0, slot.z);
      rig.group.rotation.y = slot.yaw;
      rig.group.visible = false;
      scene.add(rig.group);
      return { rig, currentChar: null, uid: null };
    });

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    const onResize = () => {
      if (!container) return;
      const w = Math.max(1, container.clientWidth);
      const h = Math.max(1, container.clientHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    const ro = new ResizeObserver(onResize);
    ro.observe(container);

    let disposed = false;
    let frameId = 0;
    let lastTs = performance.now();
    let elapsed = 0;
    let currentYaw = 0;

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) {
          if (sync) gl.deleteSync(sync);
          return;
        }
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    }

    const tick = () => {
      if (disposed) return;
      const now = performance.now();
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTs) / 1000));
      lastTs = now;
      elapsed += dt;

      // Gentle drifting clouds across desert sky
      sky.clouds.forEach((c, idx) => {
        c.position.x += dt * (0.28 + (idx % 3) * 0.08);
        if (c.position.x > 110) c.position.x = -110;
      });

      // Rolling tumbleweed across dusty saloon street & ambient dust drift
      tumbleweed.position.x += dt * 1.45;
      tumbleweed.rotation.z -= dt * 2.8;
      tumbleweed.position.y = 0.44 + Math.abs(Math.sin(elapsed * 3.1)) * 0.14;
      if (tumbleweed.position.x > 18) tumbleweed.position.x = -18;
      dustHaze.position.x = Math.sin(elapsed * 0.12) * 2.5;
      dustHaze.position.y = Math.cos(elapsed * 0.18) * 0.3;

      // Smooth orbit camera around squad in front of the Saloon
      const targetYaw = orbitYawRef.current + Math.sin(elapsed * 0.25) * 0.05;
      currentYaw = THREE.MathUtils.damp(currentYaw, targetYaw, 5.5, dt);
      const lookX = 0.2;
      const lookY = 1.65;
      const lookZ = -0.8;
      const camDist = 11.4;
      camera.position.set(
        lookX + Math.sin(currentYaw) * camDist,
        2.35 + Math.sin(elapsed * 0.35) * 0.06,
        lookZ + Math.cos(currentYaw) * camDist
      );
      camera.lookAt(lookX, lookY, lookZ);

      // Update visible squad cowboys (self prioritized in hero Slot 0)
      const list = membersRef.current.slice(0, 4);
      const ordered = [...list].sort((a, b) =>
        a.uid === selfUidRef.current
          ? -1
          : b.uid === selfUidRef.current
          ? 1
          : a.joinedAt - b.joinedAt
      );

      for (let i = 0; i < slotRigs.length; i += 1) {
        const entry = slotRigs[i];
        const m = ordered[i];
        if (!m) {
          entry.rig.group.visible = false;
          entry.uid = null;
          continue;
        }
        entry.rig.group.visible = true;
        entry.uid = m.uid;
        if (entry.currentChar !== m.characterId) {
          entry.currentChar = m.characterId;
          entry.rig.setCharacter(m.characterId);
        }
        entry.rig.updateAnimation(elapsed + i * 0.7, false, 0, 0);
      }

      renderer.render(scene, camera);

      // Project floating Voskchat avatar/nameplates above each cowboy hat directly via DOM transform
      const w = container.clientWidth;
      const h = container.clientHeight;
      for (const entry of slotRigs) {
        if (!entry.uid || !entry.rig.group.visible) continue;
        const el = tagElsRef.current.get(entry.uid);
        if (!el) continue;
        _headWorld.set(
          entry.rig.group.position.x,
          entry.rig.headHeight + 0.35,
          entry.rig.group.position.z
        );
        _headWorld.project(camera);
        if (_headWorld.z >= 1 || _headWorld.z <= -1) {
          el.style.opacity = '0';
          continue;
        }
        const sx = (_headWorld.x * 0.5 + 0.5) * w;
        const sy = (-_headWorld.y * 0.5 + 0.5) * h;
        el.style.opacity = '1';
        el.style.transform = `translate3d(${sx.toFixed(1)}px, ${sy.toFixed(1)}px, 0) translate(-50%, -100%)`;
      }

      if (isSoftwareGl) afterDraw(tick);
      else frameId = window.requestAnimationFrame(tick);
    };

    tick();

    return () => {
      disposed = true;
      window.cancelAnimationFrame(frameId);
      window.clearTimeout(frameId);
      ro.disconnect();
      sky.dispose();
      groundTex.dispose();
      groundBump.dispose();
      envTex.dispose();
      scene.traverse((obj) => {
        if (obj instanceof THREE.Mesh) {
          obj.geometry?.dispose();
          if (Array.isArray(obj.material)) {
            obj.material.forEach((m) => m.dispose());
          } else {
            obj.material?.dispose();
          }
        }
      });
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  const handleCopyCode = () => {
    const text = `Join my Dustdown 3D Saloon duel! Room Code: ${roomCode}`;
    if (navigator.clipboard?.writeText) {
      void navigator.clipboard.writeText(text).catch(() => {});
    }
    setCopiedCode(true);
    window.setTimeout(() => setCopiedCode(false), 1800);
  };

  return (
    <div
      className="relative h-full w-full overflow-hidden bg-[#2b5d74] select-none"
      onPointerDown={(e) => {
        if ((e.target as HTMLElement).closest('button,input,form')) return;
        dragRef.current = { active: true, lastX: e.clientX };
      }}
      onPointerMove={(e) => {
        if (!dragRef.current.active) return;
        const dx = e.clientX - dragRef.current.lastX;
        dragRef.current.lastX = e.clientX;
        orbitYawRef.current = THREE.MathUtils.clamp(
          orbitYawRef.current - dx * 0.0055,
          -0.65,
          0.65
        );
      }}
      onPointerUp={() => {
        dragRef.current.active = false;
      }}
      onPointerLeave={() => {
        dragRef.current.active = false;
      }}
    >
      {/* Dedicated Isolated WebGL Mount Container */}
      <div ref={mountRef} className="absolute inset-0 h-full w-full cursor-grab active:cursor-grabbing" />

      {/* Projected Floating Voskchat Avatar + Nameplates Directly Above Each Cowboy */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        {tags.map((t) => (
          <div
            key={t.uid}
            ref={(el) => {
              if (el) tagElsRef.current.set(t.uid, el);
              else tagElsRef.current.delete(t.uid);
            }}
            style={{ opacity: 0, willChange: 'transform' }}
            className="absolute top-0 left-0 flex flex-col items-center gap-1"
          >
            <div className="flex items-center gap-2 rounded-2xl border-2 border-[#1c140e] bg-[#241912]/90 px-2.5 py-1.5 shadow-[0_6px_16px_rgba(0,0,0,0.45)]">
              <div className="relative h-8 w-8 shrink-0 overflow-hidden rounded-full border-2 border-[#e5c17d] bg-[#3e2a1e]">
                {t.avatar ? (
                  <img
                    src={t.avatar}
                    alt={t.displayName}
                    referrerPolicy="no-referrer"
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <div className="flex h-full w-full items-center justify-center font-display text-xs font-black text-[#f5deb3]">
                    {t.displayName.slice(0, 1).toUpperCase()}
                  </div>
                )}
              </div>
              <div className="min-w-0 pr-1">
                <div className="flex items-center gap-1.5">
                  <span className="max-w-[110px] truncate font-display text-xs font-black text-[#fff6e5]">
                    {t.displayName}
                  </span>
                  {t.ready && (
                    <span className="rounded bg-[#48E58B] px-1 py-0.5 text-[9px] font-black uppercase text-[#11131C]">
                      Ready
                    </span>
                  )}
                </div>
                <p
                  className="text-[10px] font-extrabold uppercase tracking-wider"
                  style={{ color: t.accentHex }}
                >
                  {t.characterName}
                </p>
              </div>
            </div>
            <div className="h-2 w-2 -mt-1.5 rotate-45 border-r-2 border-b-2 border-[#1c140e] bg-[#241912]/90" />
          </div>
        ))}
      </div>

      {/* Minimal Top Bar (No side-panel clutter, solid rgba surfaces over WebGL) */}
      <div className="relative z-20 flex flex-wrap items-center justify-between gap-2 p-3 sm:p-4">
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-2 rounded-xl border-2 border-[#1c140e] bg-[#241912]/90 px-3 py-1.5 text-[#fff4dc] shadow-[2px_2px_0_#1c140e]">
            <span className="font-display text-sm font-black uppercase tracking-wide text-[#f5c76e]">
              Dustdown 3D
            </span>
            <span className="text-[#8a6f52]">·</span>
            <span className="font-mono text-xs font-black tracking-wider">
              {roomCode}
            </span>
            <span className="rounded bg-[#3b2b1e] px-1.5 py-0.5 font-mono text-[10px] font-bold uppercase text-[#d8c4a4]">
              {connectionStatus === 'connected' ? 'Live' : connectionStatus === 'connecting' ? 'Sync' : 'Local'}
            </span>
          </div>

          <button
            type="button"
            onClick={handleCopyCode}
            className="inline-flex items-center gap-1.5 rounded-xl border-2 border-[#1c140e] bg-[#f5e6c8] px-3 py-1.5 font-display text-xs font-black text-[#1c140e] shadow-[2px_2px_0_#1c140e] hover:bg-[#ffe7a8]"
          >
            {copiedCode ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
            <span>{copiedCode ? 'Copied' : 'Copy Code'}</span>
          </button>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              const norm = normalizeDustdownRoomCode(joinInput);
              if (!norm) return;
              setJoinInput('');
              onJoinRoom(norm);
            }}
            className="hidden items-center gap-1.5 sm:flex"
          >
            <input
              type="text"
              value={joinInput}
              onChange={(e) => setJoinInput(e.target.value)}
              placeholder="Join DD-..."
              maxLength={8}
              className="h-8 w-24 rounded-xl border-2 border-[#1c140e] bg-[#241912]/90 px-2.5 font-mono text-xs font-black uppercase text-[#fff4dc] placeholder:text-[#a89074] focus:border-[#f5c76e] focus:outline-none"
            />
            <button
              type="submit"
              className="h-8 rounded-xl border-2 border-[#1c140e] bg-[#d9a441] px-2.5 font-display text-xs font-black text-[#1c140e] shadow-[2px_2px_0_#1c140e] hover:bg-[#ecc060]"
            >
              Join
            </button>
          </form>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onToggleBots}
            className={`inline-flex items-center gap-1.5 rounded-xl border-2 border-[#1c140e] px-3 py-1.5 font-display text-xs font-black shadow-[2px_2px_0_#1c140e] ${
              botsEnabled
                ? 'bg-[#48E58B] text-[#11131C]'
                : 'bg-[#241912]/90 text-[#e6d5b8]'
            }`}
          >
            <Bot className="h-3.5 w-3.5" />
            <span>Bots {botsEnabled ? 'ON' : 'OFF'}</span>
          </button>

          <button
            type="button"
            onClick={onOpenInvite}
            className="inline-flex items-center gap-1.5 rounded-xl border-2 border-[#1c140e] bg-[#38BDF8] px-3 py-1.5 font-display text-xs font-black text-[#11131C] shadow-[2px_2px_0_#1c140e] hover:bg-[#7DD3FC]"
          >
            <UserPlus className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Invite Friends</span>
            <Send className="h-3 w-3 sm:hidden" />
          </button>

          <button
            type="button"
            onClick={onToggleSound}
            aria-label={soundEnabled ? 'Mute sound' : 'Unmute sound'}
            className="flex h-8 w-8 items-center justify-center rounded-xl border-2 border-[#1c140e] bg-[#241912]/90 text-[#fff4dc] shadow-[2px_2px_0_#1c140e] hover:bg-[#3a2a1e]"
          >
            {soundEnabled ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
          </button>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close Dustdown 3D"
            className="flex h-8 w-8 items-center justify-center rounded-xl border-2 border-[#1c140e] bg-[#b8422a] text-white shadow-[2px_2px_0_#1c140e] hover:bg-[#d15238]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Unified Collapsible Bottom Control Dock (Per Three.js UX Guidelines) */}
      <div
        className={`pointer-events-auto absolute bottom-4 left-1/2 z-20 flex w-[min(920px,94vw)] -translate-x-1/2 flex-col items-center transition-transform duration-200 ${
          dockCollapsed ? 'translate-y-[calc(100%-34px)]' : 'translate-y-0'
        }`}
      >
        <button
          type="button"
          onClick={() => setDockCollapsed((v) => !v)}
          className="inline-flex items-center gap-1 rounded-t-xl border-x-2 border-t-2 border-[#1c140e] bg-[#241912]/95 px-3 py-1 font-mono text-[10px] font-black uppercase tracking-wider text-[#f5c76e]"
        >
          {dockCollapsed ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
          <span>{dockCollapsed ? 'Show Controls' : 'Hide Controls'}</span>
        </button>

        <div className="flex w-full flex-col gap-3 rounded-2xl border-2 border-[#1c140e] bg-[#241912]/95 p-3 shadow-[0_10px_28px_rgba(0,0,0,0.45)] sm:flex-row sm:items-center sm:justify-between">
          {/* 4 Selectable Outlaw Classes */}
          <div className="grid flex-1 grid-cols-2 gap-2 sm:grid-cols-4">
            {DUSTDOWN_CHARACTERS.map((char) => {
              const active = selectedCharacter === char.id;
              return (
                <button
                  key={char.id}
                  type="button"
                  onClick={() => {
                    dustdownAudio.playSelect();
                    onSelectCharacter(char.id);
                  }}
                  className={`flex flex-col items-start rounded-xl border-2 px-2.5 py-2 text-left transition-all ${
                    active
                      ? 'border-[#f5c76e] bg-[#3d291c] text-white shadow-[2px_2px_0_#000]'
                      : 'border-[#3d2c20] bg-[#1a120d] text-[#d8c4a4] hover:border-[#8a6f52]'
                  }`}
                >
                  <div className="flex w-full items-center justify-between gap-1">
                    <span className="truncate font-display text-xs font-black">
                      {char.name}
                    </span>
                    <span
                      className="h-2.5 w-2.5 shrink-0 rounded-full border border-black/40"
                      style={{ backgroundColor: char.ponchoPrimary }}
                    />
                  </div>
                  <span className="mt-0.5 text-[10px] font-bold text-[#c2a882]">
                    {char.weaponName} · {char.maxHp} HP
                  </span>
                </button>
              );
            })}
          </div>

          {/* Ready & Start Match Actions */}
          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={onToggleReady}
              className={`inline-flex h-11 items-center justify-center gap-1.5 rounded-xl border-2 border-[#1c140e] px-4 font-display text-xs font-black shadow-[2px_2px_0_#000] ${
                isReady
                  ? 'bg-[#48E58B] text-[#11131C]'
                  : 'bg-[#e6d5b8] text-[#1c140e] hover:bg-[#fff0cc]'
              }`}
            >
              <Check className="h-4 w-4 stroke-[3]" />
              <span>{isReady ? 'Ready' : 'Ready Up'}</span>
            </button>

            <button
              type="button"
              onClick={onStartMatch}
              disabled={!isHost && members.length > 1 && !isReady}
              className="inline-flex h-11 items-center justify-center gap-2 rounded-xl border-2 border-[#1c140e] bg-[#f5c76e] px-5 font-display text-sm font-black text-[#1c140e] shadow-[2px_2px_0_#000] hover:bg-[#ffe094] disabled:opacity-60"
            >
              <Play className="h-4 w-4 fill-current" />
              <span>Start Duel</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
