const { execFile } = require('child_process');
const fs = require('fs');
const path = require('path');

// Curated popular PC games matched by executable filename (lowercase, without path)
const KNOWN_GAMES = {
  // Shooters & Competitive
  'valorant-win64-shipping.exe': 'VALORANT',
  'valorant.exe': 'VALORANT',
  'cs2.exe': 'Counter-Strike 2',
  'csgo.exe': 'Counter-Strike: Global Offensive',
  'fortniteclient-win64-shipping.exe': 'Fortnite',
  'r5apex.exe': 'Apex Legends',
  'overwatch.exe': 'Overwatch 2',
  'rainbowsix.exe': 'Rainbow Six Siege',
  'rainbowsix_vulkan.exe': 'Rainbow Six Siege',
  'tslgame.exe': 'PUBG: BATTLEGROUNDS',
  'cod.exe': 'Call of Duty',
  'modernwarfare.exe': 'Call of Duty: Modern Warfare',
  'blackops6.exe': 'Call of Duty: Black Ops 6',
  'destiny2.exe': 'Destiny 2',
  'helldivers2.exe': 'HELLDIVERS 2',
  'escapefromtarkov.exe': 'Escape from Tarkov',
  'arcraiders.exe': 'ARC Raiders',
  'pioneergame.exe': 'ARC Raiders',
  'discovery.exe': 'THE FINALS',
  'marvel-win64-shipping.exe': 'Marvel Rivals',
  'deadlock.exe': 'Deadlock',

  // MOBA & Strategy
  'league of legends.exe': 'League of Legends',
  'leagueclientux.exe': 'League of Legends',
  'dota2.exe': 'Dota 2',
  'wow.exe': 'World of Warcraft',
  'wowclassic.exe': 'World of Warcraft Classic',
  'civilizationvi.exe': 'Civilization VI',
  'hoi4.exe': 'Hearts of Iron IV',
  'aoe2de_s.exe': 'Age of Empires II: DE',
  'sc2_x64.exe': 'StarCraft II',

  // Open World / Action / RPG
  'gta5.exe': 'Grand Theft Auto V',
  'gta5_enhanced.exe': 'Grand Theft Auto V',
  'fivem.exe': 'FiveM',
  'fivem_b2699_gtaprocess.exe': 'FiveM',
  'fivem_gtaprocess.exe': 'FiveM',
  'rdr2.exe': 'Red Dead Redemption 2',
  'cyberpunk2077.exe': 'Cyberpunk 2077',
  'eldenring.exe': 'ELDEN RING',
  'witcher3.exe': 'The Witcher 3: Wild Hunt',
  'bg3.exe': "Baldur's Gate 3",
  'bg3_dx11.exe': "Baldur's Gate 3",
  'genshinimpact.exe': 'Genshin Impact',
  'starrail.exe': 'Honkai: Star Rail',
  'zenlesszonezero.exe': 'Zenless Zone Zero',
  'palworld-win64-shipping.exe': 'Palworld',
  'sekiro.exe': 'Sekiro: Shadows Die Twice',
  'darksoulsiii.exe': 'Dark Souls III',
  'hogwartslegacy.exe': 'Hogwarts Legacy',
  'starfield.exe': 'Starfield',
  'skyrimse.exe': 'Skyrim Special Edition',
  'fallout4.exe': 'Fallout 4',
  'monsterhunterworld.exe': 'Monster Hunter: World',
  'monsterhunterwilds.exe': 'Monster Hunter Wilds',

  // Sandbox / Survival / Indie / Co-op
  'javaw.exe': 'Minecraft',
  'minecraft.windows.exe': 'Minecraft',
  'robloxplayerbeta.exe': 'Roblox',
  'rustclient.exe': 'Rust',
  'terraria.exe': 'Terraria',
  'stardew valley.exe': 'Stardew Valley',
  'hollow_knight.exe': 'Hollow Knight',
  'among us.exe': 'Among Us',
  'lethal company.exe': 'Lethal Company',
  'phasmophobia.exe': 'Phasmophobia',
  'deadbydaylight-win64-shipping.exe': 'Dead by Daylight',
  'factorio.exe': 'Factorio',
  'factorygame-win64-shipping.exe': 'Satisfactory',
  'valheim.exe': 'Valheim',
  'subnautica.exe': 'Subnautica',
  'projectzomboid64.exe': 'Project Zomboid',
  'content warning.exe': 'Content Warning',
  'repo.exe': 'R.E.P.O.',
  'peak.exe': 'PEAK',
  'sons of the forest.exe': 'Sons of the Forest',
  'theforest.exe': 'The Forest',
  'left4dead2.exe': 'Left 4 Dead 2',
  'garrysmod.exe': "Garry's Mod",
  'hl2.exe': 'Half-Life 2',

  // Sports / Racing / Sim
  'rocketleague.exe': 'Rocket League',
  'fc24.exe': 'EA SPORTS FC 24',
  'fc25.exe': 'EA SPORTS FC 25',
  'fc26.exe': 'EA SPORTS FC 26',
  'fifa23.exe': 'FIFA 23',
  'forzahorizon5.exe': 'Forza Horizon 5',
  'eurotrucks2.exe': 'Euro Truck Simulator 2',
  'amtrucks.exe': 'American Truck Simulator',
  'acs.exe': 'Assetto Corsa',
  'nba2k25.exe': 'NBA 2K25',

  // macOS/Linux friendly binary names for testing
  'dota_osx': 'Dota 2',
  'cs2': 'Counter-Strike 2',
  'terraria': 'Terraria',
  'factorio': 'Factorio',
};

function normalizeExeKey(exeName) {
  return String(exeName || '')
    .trim()
    .replace(/^.*[/\\]/, '')
    .toLowerCase();
}

function listRunningProcessNames() {
  return new Promise((resolve) => {
    if (process.platform === 'win32') {
      execFile(
        'tasklist',
        ['/FO', 'CSV', '/NH'],
        { windowsHide: true, maxBuffer: 4 * 1024 * 1024, timeout: 5000 },
        (err, stdout) => {
          if (err || !stdout) {
            resolve([]);
            return;
          }
          const names = [];
          const lines = stdout.split(/\r?\n/);
          for (const line of lines) {
            if (!line.startsWith('"')) continue;
            const endIdx = line.indexOf('"', 1);
            if (endIdx > 1) {
              names.push(line.slice(1, endIdx));
            }
          }
          resolve(names);
        }
      );
      return;
    }

    execFile(
      'ps',
      ['-ax', '-o', 'comm='],
      { maxBuffer: 4 * 1024 * 1024, timeout: 5000 },
      (err, stdout) => {
        if (err || !stdout) {
          resolve([]);
          return;
        }
        const names = stdout
          .split(/\r?\n/)
          .map((line) => line.trim())
          .filter(Boolean);
        resolve(names);
      }
    );
  });
}

function createGameDetector({ userDataDir, onChange, intervalMs = 8000 }) {
  const settingsPath = path.join(userDataDir, 'game-activity-settings.json');
  let timer = null;
  let scanning = false;
  let currentActivity = null;
  let enabled = true;
  let customGames = {};

  function loadSettings() {
    try {
      if (!fs.existsSync(settingsPath)) return;
      const parsed = JSON.parse(fs.readFileSync(settingsPath, 'utf8'));
      if (typeof parsed.enabled === 'boolean') {
        enabled = parsed.enabled;
      }
      if (parsed.customGames && typeof parsed.customGames === 'object') {
        const next = {};
        for (const [k, v] of Object.entries(parsed.customGames)) {
          const cleanKey = normalizeExeKey(k);
          const cleanName = typeof v === 'string' ? v.trim().slice(0, 64) : '';
          if (cleanKey && cleanName) {
            next[cleanKey] = cleanName;
          }
        }
        customGames = next;
      }
    } catch {
      // Ignore malformed settings
    }
  }

  function saveSettings() {
    try {
      fs.writeFileSync(
        settingsPath,
        JSON.stringify({ enabled, customGames }, null, 2),
        'utf8'
      );
    } catch {
      // Ignore disk errors
    }
  }

  function emit(activity) {
    currentActivity = activity;
    try {
      onChange?.(activity);
    } catch {
      // Ignore listener errors
    }
  }

  async function scanOnce() {
    if (scanning) return currentActivity;
    if (!enabled) {
      if (currentActivity !== null) emit(null);
      return null;
    }

    scanning = true;
    try {
      const running = await listRunningProcessNames();
      const runningKeys = new Set(running.map(normalizeExeKey).filter(Boolean));

      let matchedExe = null;
      let matchedName = null;

      // Prefer user-added custom games first
      for (const [exeKey, title] of Object.entries(customGames)) {
        if (runningKeys.has(exeKey)) {
          matchedExe = exeKey;
          matchedName = title;
          break;
        }
      }

      if (!matchedExe) {
        for (const [exeKey, title] of Object.entries(KNOWN_GAMES)) {
          if (runningKeys.has(exeKey)) {
            matchedExe = exeKey;
            matchedName = title;
            break;
          }
        }
      }

      if (!matchedExe || !matchedName) {
        if (currentActivity !== null) {
          emit(null);
        }
        return null;
      }

      if (
        currentActivity &&
        currentActivity.exeName === matchedExe &&
        currentActivity.name === matchedName
      ) {
        return currentActivity;
      }

      const nextActivity = {
        name: matchedName,
        exeName: matchedExe,
        startedAtMs: Date.now(),
        platform: process.platform,
        source: 'desktop',
      };
      emit(nextActivity);
      return nextActivity;
    } finally {
      scanning = false;
    }
  }

  function start() {
    loadSettings();
    if (timer) return;
    void scanOnce();
    timer = setInterval(() => {
      void scanOnce();
    }, intervalMs);
  }

  function stop() {
    if (timer) {
      clearInterval(timer);
      timer = null;
    }
  }

  return {
    start,
    stop,
    scanOnce,
    getActivity: () => currentActivity,
    isEnabled: () => enabled,
    setEnabled: (nextEnabled) => {
      enabled = Boolean(nextEnabled);
      saveSettings();
      if (!enabled) {
        emit(null);
      } else {
        void scanOnce();
      }
      return enabled;
    },
    getCustomGames: () => ({ ...customGames }),
    addCustomGame: (exeName, title) => {
      const cleanKey = normalizeExeKey(exeName);
      const cleanName = String(title || '').trim().slice(0, 64);
      if (!cleanKey || !cleanName) {
        return { ok: false, error: 'Executable filename and game name are required.' };
      }
      customGames[cleanKey] = cleanName;
      saveSettings();
      void scanOnce();
      return { ok: true, customGames: { ...customGames } };
    },
    removeCustomGame: (exeName) => {
      const cleanKey = normalizeExeKey(exeName);
      if (cleanKey && customGames[cleanKey]) {
        delete customGames[cleanKey];
        saveSettings();
        void scanOnce();
      }
      return { ok: true, customGames: { ...customGames } };
    },
  };
}

module.exports = { createGameDetector };
