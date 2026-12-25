# Last Campfire

A stylized low-poly isometric wilderness survival game for phone, PC, and Steam Deck.

Keep the last campfire burning through freezing nights, hunt the timberline, raise palisades, and face the wolves — and the Alpha Grizzly on the frozen lake.

## Play

```bash
npm install
npm run dev
```

Production build: `npm run build`. Vite uses `base: './'` so the game can be hosted from a subpath such as GitHub Pages.

GitHub Pages: push to `main` and the workflow in `.github/workflows/pages.yml` builds `dist/` and deploys it. Enable Pages with **GitHub Actions** as the source.

## Controls

- **Phone:** left stick to move, tap to aim and act, on-screen action buttons
- **PC:** WASD move, mouse aim, click / Space attack, E / F interact, 1–5 actions
- **Steam Deck:** left stick move, right stick aim, A/X interact, RT/B attack, Y craft
