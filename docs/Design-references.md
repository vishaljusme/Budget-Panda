# Budget-Panda design and motion guide

Updated 23 December 2026 for the shared web interface. Use this guide when changing the dashboard, sign-in screens, group experience, phone navigation or preferences.

## Design references

The first four choices use the creators’ public covers and captions. The Money Planner addition uses the demonstrated interactions in the reel. Treat the links as direction for original work. No reel, audio, image, source file or third-party animation library from the posts ships in the application.

| Inspiration | Application in Budget-Panda |
|---|---|
| [Starloom · light dashboard](https://www.instagram.com/reel/DhL8hzJBT21/) | Keep balance, income, spending and planned totals visible in that order. Use clear card boundaries, legible figures, a time series, a calendar and a category view. Always offer an empty state for a fresh ledger. |
| [Starloom · code entry](https://www.instagram.com/reel/Dg_H8NTvEF4/) | Use one native numeric input with paste and autofill. Mirror its digits in two visual groups. Show tension while checking, separate the groups on rejection and retain the digits for correction. Show the folding check only after the provider accepts the operation. |
| [The Ecomm Guy · small interactions](https://www.instagram.com/reel/Dg_YniKNg2k/) | Apply movement to the selected tab, changing switch, expanding search, anchored menu, progress button, data reveal and draggable layout handles. Keep button movement subtle. Use the fill effect for a financial goal. Long-press protection for deleting a ledger entry is opt-in. |
| [Code XR · dashboard motion](https://www.instagram.com/reel/DfcQ2TrTbGV/) | Use cool white surfaces, restrained blue highlights, translucent layers and a short reflective sweep. Move the selection behind a stable label. Lift cards and icons on pointer hover. Show a clear selected state on touch devices. |
| [SmartDuke Technologies · Money Planner](https://www.instagram.com/reel/DhRf8WDzkrY/) | Lead with the daily estimate and a clear time frame. Keep the cash forecast interactive, show the costs behind it and let owners preview savings, debt and allocation changes before committing them. Offer one-tap appearance switching and preserve the shared theme transitions. |

## Interaction rules for future updates

- **Numbers first.** Keep currency, grouping, sign, time period and privacy controls legible. Do not animate a real balance through fictional intermediate values. Provide a list or drill-down alongside chart interactions.
- **Selection.** Across all themes and System mode, the mobile dock, sidebar and sample tabs share a moving selection. Match the active palette using `--primary`, `--primary-hover` and `--on-primary`. Keep timing and geometry in the common stylesheet. Test new themes using the menu so the browser suite picks them up automatically. The highlight stretches briefly and settles in 370 ms. The active control changes immediately. Keep its label, keyboard focus and click target stationary. Re-measure on layout and font changes.
- **State.** Tie loading, success, error and undo to real application events. A code animation has no authority to create a session. Never echo the code in a URL, toast, screenshot of a real household, telemetry or log. Support provider code lengths and screen readers.
- **Deletion.** Use the original review step. With hold protection enabled, pointer users hold the final button for at least 750 ms and release over it. A short press, cancelled gesture or drag outside must leave the entry intact. Keep keyboard confirmation, undo and separate account deletion rules.
- **Accessibility.** Respect reduced motion, forced colors, keyboard operation, safe areas and touch. Avoid continuously moving decorations and hover-only actions. Test compact and comfortable density, long translated strings and the system theme. Preserve a saved palette.
- **Identity.** Keep the panda mark at its original aspect ratio. Leave room for the wordmark beside navigation. Avoid background motion underneath financial figures or form text.

## Where to make changes

| Area | Source |
|---|---|
| Palette, glass surfaces and keyframes | `src/glacier.css`, `src/ThemePicker.jsx` |
| Active navigation, menus and pointer feedback | `src/Glide.jsx`, `src/motion.js`, `src/motion.css` |
| Sign-in feedback | `src/Verification.jsx`, `src/Identity.jsx`, `src/Preferences.jsx` |
| Ledger confirmation | `src/EntryAction.jsx`, `src/Workspace.jsx` |
| Dashboard, previews and goals | `src/Dashboard.jsx`, `src/Welcome.jsx`, `src/Portfolio.jsx` |
| Regression coverage | `tests/design-browser.mjs`, `tests/theme-browser.mjs`, `tests/glacier-browser.mjs`, `tests/motion-browser.mjs`, `tests/household-browser.mjs` |

For review, use the sample workspace or an isolated test profile. Check rapid changes in selection, rotation, keyboard focus after close, the active tab after resize, invalid codes, single and repeated clicks, route changes and the reduced-motion setting. Follow the [web release checklist](RC4-web.md) before promotion.
