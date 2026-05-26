# File Finder

Electron desktop app that indexes external drives and stores file metadata in Supabase so you can search by filename later.

## Features

- Detects removable drives (USB / SD / etc.)
- Indexes files (name, full path, size, modified time)
- Stores data per-user in Supabase (Auth + Postgres + RLS)
- Search by filename (case-insensitive partial match)

## Tech Stack

- Electron + electron-vite
- React + Vite
- Tailwind CSS + daisyUI
- Supabase JS

## Getting Started

## Requirements

- Node.js 20.19.0

### 1) Install dependencies

```bash
npm install
```

### 2) Configure Supabase

1. Create a Supabase project.
2. Apply the database schema in [schema.sql](supabase/schema.sql).
3. Copy the env template and fill in your values:

```bash
cp .env.example .env
```

Required variables:

- `VITE_SUPABASE_URL`
- `VITE_SUPABASE_ANON_KEY`

### 3) Run the app

```bash
npm run dev
```

## Usage

1. Sign up / sign in (email + password).
2. Click Refresh to load connected removable drives.
3. Select a drive, then click Index drive.
4. Use Search to find indexed files by name.

## Scripts

- `npm run dev` — run Electron in development
- `npm run build` — build production bundles (to `out/`)
- `npm run start` — preview the production build
- `npm run build:mac` — build + package for macOS (outputs to `dist/`)
- `npm run build:win` — build + package for Windows (outputs to `dist/`)
- `npm run typecheck` — TypeScript typecheck

## Notes

- On macOS, you may need to grant Full Disk Access (or access to specific folders/volumes) for drive scanning to see all files.
