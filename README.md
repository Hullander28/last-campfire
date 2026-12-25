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

- **Phone:** left stick to move, Chop to fell nearby pines, Build to raise the camp from wood, Campfire to stoke
- **PC:** WASD move, mouse aim, Q or 6 chop, click / Space attack, E / F interact, 1 Craft, 2 Build, 4 Traps, 5 Rest/Bow
- **Steam Deck:** left stick move, right stick aim, A/X interact, RT/B attack, LT chop, Y craft

A new run starts with only the campfire. Chop pines for wood, chip nearby rocks for stone, then lay flooring and raise the cabin, walls, lanterns, and workbench from the Build menu. Saves use `last-campfire-save-v2`, so older camp layouts do not restore.
