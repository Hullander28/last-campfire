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

- **Phone:** play in landscape. Left thumb steers with a floating stick; right thumb holds Chop or Attack and taps Swap, Stoke, Build, and Craft. Traps are in the Build menu. Close Craft or Build with × Close, the HUD toggle, the backdrop, or by leaving placement. While placing, tap Rotate to spin the ghost, then tap the snow or Place. Walk through the cabin doorway to shelter; Rest stays available inside even if wolves are nearby.
- **PC:** WASD move, mouse aim, Q or 6 chop, click / Space attack, E / F interact, 1 Craft, 2 Build, 4 Traps, 5 Swap/Rest. Inside the cabin, Rest or E / F lets you recover even with wolves outside. Esc closes Craft/Build first. In placement, R, right-click, or the mouse wheel rotates in 90° steps.
- **Steam Deck:** left stick move, right stick aim, A/X interact, RT/B attack, LT chop, Y craft. While placing, LB/RB rotate the ghost.

A new run starts with only the campfire. Chop pines for wood, chip nearby rocks for stone, then lay flooring and raise the cabin, walls, lanterns, and workbench from the Build menu. Saves use `last-campfire-save-v2`, so older camp layouts do not restore.
