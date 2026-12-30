# Voskchat PC Desktop App & Windows Installer

This folder builds the native **Voskchat** desktop application for Windows using **Electron** and **electron-builder (NSIS)** with a classic **Next → Next → Install → Finish** wizard, connected directly to the live web app.

## Features
- Classic Windows installer (`Voskchat-Setup-1.0.0.exe`) with install directory picker, Desktop shortcut, and Start Menu shortcut.
- Always stays synced with the live Voskchat web app (no reinstall needed for web updates).
- Built-in microphone, camera, screen sharing (`desktopCapturer`), and desktop notification permissions.
- System Tray icon, single-instance focus lock, persistent login session, and offline reconnect screen with editable server URL.

## Server URL Configuration
The live web app URL is stored in `desktop/config.json`:
```json
{
  "appUrl": "https://ais-pre-vkvqsqxfjknubtcvci3nrg-588454772292.europe-west2.run.app",
  "windowTitle": "Voskchat"
}
```
Update `appUrl` if you connect a custom domain later (or override via `VOSKCHAT_APP_URL` environment variable).

## Option 1: Build the `.exe` Installer Automatically (Recommended)
Push this repo to GitHub and run the **Build PC Desktop Installer** workflow in GitHub Actions (`.github/workflows/build-desktop.yml`), or push a version tag:
```bash
git tag v1.0.0
git push origin v1.0.0
```
GitHub builds `Voskchat-Setup-1.0.0.exe` on `windows-latest` and uploads it as a downloadable artifact (and attaches it to the GitHub Release for tag pushes).

## Option 2: Build Locally on Windows
Requirements: Node.js 20+ on Windows.
```bash
cd desktop
npm install
npm run dist:win
```
Your installer will be created at:
```
desktop/release/Voskchat-Setup-1.0.0.exe
```

Run in development mode against your local server (`http://localhost:3000`):
```bash
cd desktop
npm run dev
```

---

## راهنمای فارسی ساخت فایل نصبی ویندوز (Setup.exe)
1. **روش سریع با GitHub Actions**:
   - پروژه را روی GitHub آپلود/پوش کنید.
   - وارد تب **Actions** شوید و workflow با نام **Build PC Desktop Installer** را اجرا کنید (یا یک تگ مثل `v1.0.0` بسازید).
   - فایل آماده **`Voskchat-Setup-1.0.0.exe`** را دانلود کنید؛ نصب آن کاملاً مرحله‌به‌مرحله (Next → Next → Install → Finish) است و شورتکات دسکتاپ می‌سازد.
2. **روش ساخت روی سیستم خودتان (ویندوز)**:
   ```bash
   cd desktop
   npm install
   npm run dist:win
   ```
   فایل نصبی در مسیر `desktop/release/Voskchat-Setup-1.0.0.exe` ساخته می‌شود.
3. **اتصال به همین وب‌اپ**:
   آدرس وب‌اپ در فایل `desktop/config.json` تنظیم شده است؛ هر زمان دامنه جدید داشتید فقط همان آدرس را تغییر دهید.
