# Spec: Light and dark mode

Part of the spec. [`docs/spec.md`](../spec.md) has the summary of the whole product, the terms every area uses, and the index of the area files.

## Decisions

### Decision 13: Where the theme choice is kept, and the default

Everything else that's kept lives in the database, but the theme is a preference about this screen, not business data. Now that people sign in, it could also follow the person rather than the browser.

*Decided:* it's kept in the browser's local storage, under `accountable-theme`, as `light`, `dark` or `system`. It needs no table, migration or API, `npm run seed` and `npm run clear` leave it alone, and the sign-in screen can use it before anyone has signed in. Two people who share a browser share its theme. The page reads the choice before it draws, so it never flashes the wrong mode while loading. With nothing stored, or something it doesn't know, Accountable is in light mode until someone picks another theme.

## Light and dark mode

- The theme is in the menu under your initials (see ["The menu"](sign-in.md#the-menu)), with three choices side by side: Light, Dark and System. The current one is highlighted. The menu is the only place to change it.
- **System** follows the device's own light or dark setting, and switches when the device does, while the page is open, without a reload.
- Picking a theme switches the whole app at once: every section, dialogs, menus, tooltips, short messages, charts, forms, and the browser's own controls such as date pickers and scrollbars. Nothing reloads, nothing typed is lost, and no message is shown, since nothing was saved to the database.
- Accountable opens in light mode until a theme is picked, and then in the theme picked last (decision 13). The choice is still there after a refresh, a restart of Accountable or a restart of the computer. Another tab already open picks it up at its next refresh. If the browser won't store it, the choice still works until the page is closed, with no error.
- The sign-in screen follows the choice too. It has no menu, so the theme is picked once signed in.
- The colors of each mode are under ["Colors"](design.md#colors).
