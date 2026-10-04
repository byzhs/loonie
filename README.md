# Loonie

A calm, simple personal budget for Windows. Everything stays on your computer.

## Run

```
npm install
npm run dev
```

## Build the installer

```
npm run dist
```

The installer is written to `release/<version>/Loonie-Setup-<version>.exe`.

## Your data

Stored in a single file: `%APPDATA%\Loonie\data.json` (Settings → Your data → Open folder).
Uninstalling Loonie does not delete it.

## Change the icon

Edit `build/icon.svg`, then run `npm run icon` to regenerate `build/icon.png`.
