# pagalframe

Vertical cartoon story shorts made with three.js and Remotion.

Each reel lives in its own folder:

- `reel1` — the Vasa warship that sank in Stockholm harbour in 1628.
  1080x1920, 30 fps.

More reels will come as `reel2`, `reel3`, and so on.

## Run a reel

```bash
cd reel1
npm ci
npm run studio
```

## Render

```bash
cd reel1
npm run render
```

Or run the "Render video" workflow in GitHub Actions. It renders
reel1 in 20 parts at the same time and joins them into one file.
