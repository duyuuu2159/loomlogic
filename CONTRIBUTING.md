# Contributing to LoomLogic

Small, focused patches are welcome. Include the steps for reproducing a defect and a test for the behavior you want to change.

- Run `npm test` before submitting. No dependency installation is needed.
- Check both `index.html` and the page built by `npm run build` for UI changes.
- Keep English and Simplified Chinese copy in sync. Check narrow screens, keyboard input, reduced motion and a browser with storage disabled.
- Use only original or appropriately licensed assets. Do not add tracking, external font loads or a network dependency to gameplay.
- A generated puzzle must have one accepting placement. Changes to rotation order, seed generation or the catalog can change old daily boards and invalidate saved move logs. Version or migrate the journal when changing those rules.
- Keep generated HTML, local smoke-test screenshots and package caches out of commits. Update the two README images only when the design changes.

By submitting a contribution, you agree to release it under the project's MIT license.
