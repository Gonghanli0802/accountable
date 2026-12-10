# Spec: Light and dark mode

Part of the spec. [`docs/spec.md`](../spec.md) has the summary of the whole product, the terms every area uses, and the index of the area files.

## Decisions

### Decision 13: Where the light or dark choice is kept

Everything else that's kept lives in the database, but the mode is a preference about this screen, not business data.

*Decided:* it's kept in the browser's local storage, under `accountable-theme`, as `light` or `dark`. It needs no table, migration or API, and `npm run seed` and `npm run clear` leave it alone. The page reads it before it draws, so dark mode never flashes light while loading. Accountable doesn't follow the device's own dark mode setting: it's light until the user picks dark.

## Light and dark mode

- Accountable opens in light mode until the user chooses dark, and then opens in whichever mode was chosen last (decision 13).
- The toggle sits at the foot of the navigation rail, so it's on every page, "Not found" pages included. In light mode it shows a Lucide moon icon with the label "Dark", and in dark mode a sun icon with the label "Light". Its tooltip and accessible label say what it does: "Switch to dark mode" or "Switch to light mode".
- Clicking the toggle, or pressing Enter or Space on it, switches the whole app at once: every section, dialogs, menus, tooltips, short messages, charts, forms, and the browser's own controls such as date pickers and scrollbars. Nothing reloads, nothing typed is lost, and no message is shown, since nothing was saved to the database.
- The choice is still there after a refresh, a restart of Accountable or a restart of the computer. Another tab already open picks it up at its next refresh. If the browser won't store it, the toggle still works until the page is closed, with no error.
- Light mode looks exactly as it did before dark mode was added, apart from the toggle and the Raspberry contrast fix ([decision 16](design.md#decision-16-white-text-on-raspberry)).
