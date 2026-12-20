# Cutting Up

[Play Cutting Up](https://wyu6609.github.io/cuttingup/)

Drive Pearl, a white 2022 Toyota RAV4 Hybrid SE, through 20 arcade levels set around New York and New Jersey. Speed rises from 72 to 110 mph. Each run gets busier and gives you less time to pick an open lane. All levels are available from the start.

| Action | Desktop | Touch |
| --- | --- | --- |
| Change one lane | Left or right arrow | Swipe left or right |
| Switch between chase and cockpit | C or camera button | Camera button |
| Pause or resume | Escape or P | Pause, then Resume |
| Retry | R | Restart in Pause or Retry after a crash |
| Toggle sound | M | Speaker on the menu or in Pause |

Choose the camera before a run or switch while driving. In cockpit view, both side mirrors show live traffic behind you. Larger screens also have a center rearview mirror.

Pass a vehicle for 100 points. A close call adds 150. Finish without a collision to clear the level. Your best scores, completed levels and preferences are stored in this browser.

## Development

Use Node.js 22 or newer and a WebGL 2 browser.

```sh
npm ci
npm run dev
```

Run `npm test` to check controls, mirror framing, collisions, scoring and all 20 courses. Run `npm run build` to regenerate the static site in `docs/`. GitHub Pages serves that directory on `main`.

The RAV4, interior, mirror renderer, traffic and scenery come from [Pearl Garage](https://github.com/wyu6609/pearl-garage). This game runs independently. Built with React, Vite and [Three.js](public/THREE-LICENSE.txt). [DM Sans](public/fonts/OFL.txt) is bundled under the SIL Open Font License.
