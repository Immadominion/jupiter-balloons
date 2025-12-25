# Jupiter Balloons — Scrolly Jam Submission

[![Built with React](https://img.shields.io/badge/React-18-61DAFB)](https://react.dev/) [![Tailwind CSS](https://img.shields.io/badge/Tailwind-CSS-38B2AC)](https://tailwindcss.com/) [![Mobile Friendly](https://img.shields.io/badge/Mobile-9:16-blue)]()

A hyper-casual, tap-to-pop balloon game, designed for a vertical phone card (9:16). Built for Scrolly x Superteam UK’s No‑Code Game Jam — using AI as the lead dev, executed with care.

- Fun wobbling balloons that speed up over time
- Combo scoring, lives, and game over panel
- Mobile-first, touch friendly
- Clean DOM + Tailwind (no WebGPU, no canvas)

## Screenshots

<p align="center">
  <img src="balloon-home.png" alt="Home" height="320" />
  <img src="balloon-gameplay.png" alt="Gameplay" height="320" />
  <img src="settings-page.png" alt="Settings" height="320" />
</p>

## Running Locally (Original Project)

The original canvas version lives in `jupiter-balloons/` and runs with Vite.

```bash
cd jupiter-balloons
npm install
npm run dev
# Open http://localhost:5173
```

## GameSandbox (Jam File)

The jam requires a single `index.tsx` with the `GameSandbox` component. In this repo, the submission version is at:

- submission/index.tsx

To use with the Solana dApp Scaffold (Next.js + TypeScript + Tailwind):
- Open your scaffold’s `src/views/home/index.tsx`
- Replace ONLY the `GameSandbox` block with the one from our `submission/index.tsx`
- Do not change `HomeView` or imports in your scaffold.

This DOM-based version closely mimics our canvas game: spawn timing, wobble, clamped bounds, scoring, combos, and lives.

## Notes

- Themes can easily map to Solana projects (color sets per project)
- "Powered by Jupiter" branding was purely thematic — easily removed
- Built for feed-friendly play and shareability

## License

Unlicensed; for hackathon submission only.
