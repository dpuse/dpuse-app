# dpuse-app

Conventions shared by all DPUse projects (section banners, sub-groups, comments) are in the parent folder's
[CLAUDE.md](../CLAUDE.md). The rules below are specific to this Vue app.

## Conventions

### Section banners

The canonical list of banner names, in order, is [src/template.ts](src/template.ts). Check it before adding or
reviewing a banner.

See [PaneSplitter.vue](src/components/ui/PaneSplitter.vue) for a worked example of banners and sub-groups.

### Imports

Import app modules through `@/`, never `~/src/` or a long relative path.

### Comments

Comments must be easy to read, short, accurate and clear. They add to the parent folder's rule (say why, not what).

Write for a programmer new to the app. A comment must make the intent clear without the reader knowing the app's
internals: first the situation the code deals with, then what the code does about it and why. Describing the
mechanism alone is not enough.

Clear does not mean long. Use the fewest words that make the intent clear — usually one or two lines, rarely more
than three. Cut anything the code already shows.

- **Name the subject first.** Open with what the comment is about. A verb-first sentence describing the code just
  below is fine ("Reports and shows…"). Never open with "this", "it", "they", "the same", or a fragment whose subject
  is unclear ("Thrown before mount…", "Kept because they…").
- **Explain why, not what.** Delete a comment that only repeats the code ("Create and mount the app.").
- **Stand alone.** A comment must make sense by itself. Never point to "above" or "below"; say the reason again.
- **One term per idea.** Use the same word for the same thing everywhere ("stale deployment", not also "stale
  deploy"). Prefer a code name in quotes ('ErrorBoundary') or plain words over app-specific terms.
- **Plain, active sentences, one idea each.** Avoid chains of semicolons and dashes, and casual phrasing.
- **Accurate.** Every claim must match the code. Check claims about browser or library behaviour before writing
  them, and state security trade-offs plainly.
- **Log is not report.** "Logs" means to the console, "reports" means to the DPUse API. Never use one for the other,
  and name both when code does one but not the other.
- **Format.** Put code names in single quotes. Comments on their own lines wrap at column 120; end-of-line comments
  have no limit.

Comment anything a reader would stop and puzzle over, in the template as well as the script: an unusual `v-show`
instead of `v-if`, a non-obvious class binding.

See [main.ts](src/main.ts) for a worked example.

### Vue

These are required, not preferences:

- **Template refs use `useTemplateRef`.** The string key stays the plain template name and the variable takes a suffix:
  `const containerElement = useTemplateRef<HTMLDivElement>('container')` with `ref="container"`. Never
  `ref<HTMLElement | null>(null)`.
- **v-model uses `defineModel`**, in the State section. Never a prop paired with a manual `emit('update:…')`.
- **Every component that renders a `<slot>` declares it with `defineSlots`**, with typed slot props, including the
  default slot and slots with no props. It goes between `defineProps` and `defineEmits`. Mark a slot optional
  (`tags?()`) when callers do not always fill it.

Design rules:

- **Declarative first.** A value derived from other state is a `computed`, not a ref that a watcher sets.
- **Immediate watchers.** A watcher that sets state from a value that can already be set at mount (a URL-restored
  selection, cached data, a first-render prop) takes `{ immediate: true }`, or becomes a `computed`.
- **VueUse wherever it fits.** Do not hand-write listeners, observers, media queries, storage, timers, debounce or
  WebSockets that VueUse covers. Raw `addEventListener` and `setTimeout` stay only where there is no effect scope
  (`main.ts`, `errorTracking.ts`, `router/index.ts`). Use VueUse's own options before adding wrappers, e.g.
  `eventFilter: debounceFilter(ms)` on `useLocalStorage`.
- **Composables and size.** Share reactive logic through composables. Split a component or module when it grows
  unwieldy rather than letting it absorb more.
- **Where composables live.** `src/composables/` holds only generic composables that any part of the app could use
  (`useSplitPanes`). Any other composable lives in the file or folder of what it serves: shared state in `src/state/`
  (`useConfigsReady` in `configs.ts`), a feature in its folder, a component beside it.
- **Repeated markup becomes data.** Three or more template blocks with the same structure that would change together
  become a typed constant list, a `computed` that filters it, and one `v-for` keyed by id. Leave two blocks, or blocks
  alike by coincidence, as they are. Do not add flags to force a block to fit.
- **Copy imported JSON before editing it.** JSON that stands in for a fetch is passed through `structuredClone` before
  it becomes editable state, because the import is one object shared by the whole session.

### Feature folders

- A `_` prefix (`_components/`, `_data/`, `_context.ts`) marks files private to their feature folder.
- Code that only one feature uses lives in that feature: one file as `_name.ts` (`_dataViewDiagram.ts`), several in a
  `_` folder (`dataViews/_state/`). Files inside a `_` folder take no `_` of their own, because the folder already
  marks them private. It sits in the lowest folder that holds all its users, and moves to a shared top-level folder (`src/state/`,
  `src/composables/`) once a second feature uses it. A file used from outside its feature, by `App.vue` or the router,
  is not private and takes no `_`. A feature's own components and route views take no `_` either, and shared UI
  building blocks in `src/components/ui/` stay there even when one feature uses them today.
- Variants of a shared panel are thin wrapper files (`PluginToolPanel.vue` around `PluginPanel.vue`), not branches
  inside one generic component.
- The plugins dialog's master-detail tabs use `GridDetailPanel` with `usePluginsSelection()`. A dialog has no routes of
  its own, so the tab and selection live in the `plg` query parameter, and the detail panel is keyed by item id so each
  selection starts fresh.
- The Workspace dialog's header (`ManageHeader`) names the section, with the section's icon, and does not change inside
  a section. Its name is the sidebar's own label for the section, in sentence case ("Manage your data"), not Title Case
  as other headers' titles are, so the two read as the same thing. The last section, "About DPUse", is read, not
  managed, so its label does not start with "Manage your". "About DPUse" holds what the user is running, such as the
  Workbench's and the engine's versions, which belong to no other section. Its summary lists every part of DPUse
  (the website, the Workbench, the services behind it, then the status page), so a new domain gets an entry there. Only
  a part whose address opens a page shows its address, because the others answer only the app. The header has no back
  arrow. The trail under it says where the user is: the Workspace icon, an outline of the Workspace logo,
  then the page the sidebar item shows, then each item opened inside that page. A section starts the trail with
  `provideManageTrail`, and a list that opens an item adds it with `useManageTrailLevel`, giving its depth and how to
  close the item. A crumb leads back to its level by closing the item at the next one, and the last crumb is text. The
  Workspace icon leads back to the sidebar on a narrow dialog. On a wide one the sidebar is beside the page, so it stays
  in place as an icon that cannot be selected. A page inside the dialog has no trail row of its own. A section with only
  one page shows the Workspace icon alone, because a crumb would only repeat the section's name.
- A section with only one page has no items in the Workspace dialog's sidebar. Its name opens the page and takes the
  selected fill (`hasSinglePage` in `SessionManageLayout`). "General settings", the first section, is one. Its settings
  are the session menu's own, drawn by the same components (`_settings/`), and are saved in the browser, so a guest can
  change them.

### Services

- `src/services/` holds shared plumbing that talks to something outside the app: the engine worker, the workspace store,
  the query client, authentication, and the loaders for tools and presenters. It has no business logic and no UI.
- Network calls and module loads live in a service. A component or composable holds only the reactive state around
  them: loading, failure and retry.
- A client that only one feature uses lives in that feature's folder (`features/assistant/chat/useChatSession.ts`).
- `src/observability/` keeps its own folder for telemetry, error reporting and the live monitors.
- The engine runs in a worker and loads connectors. A connector loads the parser tools it reads items with, inside the
  same worker, through the dpuse-shared `loadTool`. Tools and presenters that need the DOM load on the main thread
  through the dpuse-shared loaders (`loadTool`, `loadPresenter`).
- A module loaded once for the whole app uses `shareLoad`, so callers that arrive together share one load and a failed
  load can be tried again.

### Component names

Name a component for what it **is**, not for an architectural role. Plain nouns by default — `Button`, `Card`,
`Dialog`, `Menu`, `Panel` — and no suffix taxonomy to enforce.

- **Disambiguate only on collision.** Add a suffix or prefix when two things would otherwise share a name, or to
  name a shared primitive several variants build on — `ButtonBase`, `ProductCard` vs. `UserCard`.
- **Compound components for complex interactive widgets** — dialogs, menus, dropdowns, tabs. Split by role within
  the family rather than inventing a global suffix: `Dialog.Root`, `Dialog.Trigger`, `Dialog.Content`; `Menu.Root`,
  `Menu.Item`.
- **`Wrapper` is a normal, acceptable name** for a component whose job is to wrap children with cross-cutting
  behaviour (error boundaries, providers, polymorphic root elements). Do not avoid it.
- **`Shell` is reserved for the single top-level app frame** (`AppShell`) — not applied generically to dialogs,
  error displays, or plugin panels.
- Avoid vague verb-suffixes (`Display`, `Manager`, `Handler`) only when a more specific noun is obviously
  available; don't force a rename otherwise.

**Pane, Layout and Panel** each have one meaning in this app:

- **Pane** — a resizable part of the screen: the studio, assistant and library panes in `App.vue`.
- **Layout** — arranges or frames other components, through a `<slot>` or a nested `<RouterView>`, and has no
  content of its own beyond a header. `StudioLayout`, `DataViewsLayout`, `AssistantLayout`, `LibraryLayout`.
- **Panel** — content with no more specific noun: a whole page the router shows, an account section.
  `PresentationsPanel`, `SelectItemPanel`, `ExploreDataPanel`.
- **Detail** — the area beside a list or diagram that shows the selected item. `DataViewDetail`, `ColumnDetail`.
  Singular, as in `MasterDetailPanel`: never `Details`, and never `DetailPanel`.

A component that a more specific noun describes takes that noun, not `Panel`: `DataViewList`, `DataViewDiagram`,
`DataViewCard`, `DataViewDetail`.

To choose: a component that shows its own content is a panel, unless a more specific noun fits; one that holds other
components' content is a layout.
What the router shows at a given level is a **view**, whichever of the two it is.

### App panes

- **Three panes, three toggles.** The studio and the assistant are the main panes. The library is a side panel docked
  on the right, with its own toggle, and it opens and closes without closing a main pane. The toggles sit in the order
  of the panes: studio in the top-left corner, then assistant and library in the top-right.
- **A main pane is always open.** The last of the studio and the assistant never closes, so the library is never alone
  on a wide display.
- **What shows depends on the room.** An extra wide display (`viewportIsExtraWide`, 80rem) shows every open pane. A
  wide one shows the library beside the main pane used last, or both main panes without it. A narrow one shows only
  the pane in front, and each toggle brings its own pane in front.
- **A second press goes back on a narrow display.** The toggle of the pane in front never does nothing. The
  assistant's shows the studio and leaves the assistant open behind it. The library's closes the library, which shows
  the main pane used last. The studio's opens and closes the option bar.
- **The library has two widths and no splitter.** Narrow is 400px and wide is 640px, about where a library page
  reaches its widest line. A wide library takes at most half the screen. The width button in the library's toolbar
  switches between them, and the choice is remembered. Both are held in pixels, so resizing the window changes the main
  panes, not the library. The button is disabled on a display too small for the two widths to differ.
- **A detail that is a document has the same two widths.** `MasterDetailPanel` with `is-detail-resizable` gives the
  detail 400px or 640px, at most half the panel, and the master pane the rest. The width button is the first action in
  the document's header (`StudioDocumentPanel`). One choice is remembered for every panel. A detail beside a master
  pane of fixed width (`max-grid-width`) fills the rest and has no button. Only the studio and the assistant have a
  splitter between them.
- **A splitter sits inside the pane on its right**, on that pane's left edge, so it is within a landmark and a screen
  reader user moving between landmarks finds it. It measures its share of the nearest ancestor marked `data-pane-row`.
- **Panes live in the URL.** `studio`, `assistant` and `lState` say which are open, `pane` the main pane used last, and
  `lFront=0` that an open library is not the pane in front. All pane state is in `src/state/appPanes.ts`.

### Props

Type props inline in `defineProps`, destructured directly — no separate `interface Properties`:

```ts
const { pluginLocalisedConfig, pluginTabLocalisedConfig } = defineProps<{
    pluginLocalisedConfig: LocalisedConfig<PluginConfig>;
    pluginTabLocalisedConfig: LocalisedConfig<PluginTabConfig>;
}>();
```

A prop passed through several layers unchanged (a dynamic tab's config, threaded from a list down through a
wrapper into the component that renders it) keeps the same name at every layer, so the binding at each `<Component
:prop="...">` call site never has to translate one name into another.

### Locale strings

Translations live in a `TEXT` table, keyed by what the string is for, never by what it says. It is not called `T`,
because `T` is the generic type parameter throughout the app. `TEXT` is defined in a sibling JSON file named after the
component with a trailing underscore — `PluginPanel.vue` reads from `PluginPanel_.json` — and imported as a named
export:

```ts
import { TEXT } from './PluginPanel_.json';
```

```json
{
    "TEXT": {
        "cancel.label": { "en": "Cancel", "es": "Cancelar" },
        "reporting.pending.text": { "en": "Logging this error…", "es": "Registrando este error…" },
        "step.label": { "en": "Step {number}", "es": "Paso {number}" }
    }
}
```

Import the named export directly (`import { TEXT } from './X_.json'`) — never a default import followed by a `.TEXT`
lookup. Named JSON imports work throughout this codebase without extra config.

The key is `subject.role`, in lowerCamel segments, quoted, alphabetical. Rules:

- The last segment is the **role**, drawn from a closed set: `label` for buttons, menu items, field names and short
  headings; `title` for panel and page headers; `text` for prose; `placeholder`; `aria` for screen-reader-only
  strings; `error` for validation and failure messages.
- Earlier segments are the **subject** — a noun, plus a state where one applies (`reporting.pending`,
  `reporting.failed`). `TEXT` is scoped one-to-one to its component, so the component is already the scope: a key
  needs no prefix naming it.
- `label` and `aria` are alternatives, not a stack. `detail.aria`, never `detail.label.aria`.
- Plurals take `.one` / `.other` before the role: `dataView.one.text`, `dataView.other.text`.
- **The key never carries copy.** No English sentences, no `{number}` placeholders, no punctuation, and no casing
  that means something — placeholders and casing belong to the values. This is the component-name rule one level
  down: name the contract, not the content, because the content is the part that changes. A key reading
  `Select_a_connection_to_configure_the_data_view_before_continuing` outlived the sentence it was named for.

English casing follows the role: `title` strings are Title Case (`Content Audit`, `Used By`), and every other role is
sentence case (`Last modified`, `Record delimiter`).

Writing the strings:

- **Write as a fluent professional would.** Use the subject's standard terms ("metric", "75th percentile",
  "responsive") and never replace one with a paraphrase. Plain means clear, not simplified. Before handing text over,
  read it aloud as a native English speaker: if a sentence sounds translated or childlike, rewrite it.
- **The help pages' voice applies on screen too.** Follow the Language rules in dpuse-kb's `CLAUDE.md` for every
  string of more than a few words.

Using the strings:

- **Whole phrases.** A phrase containing a name is one entry with a placeholder (`"{label} Website"`), used as
  `t(TEXT, 'website.label', { label })`. Never place a variable beside a translated word, because word order differs
  between languages.
- **Language for words, region for formats.** `localeId` chooses the text. Every date, time and number is formatted in
  `formatLocaleId`, which adds the user's region to the language, never in `localeId` or the browser's default. A list
  of words (`Intl.ListFormat`) and sorting follow `localeId`. Both settings start on 'auto', which is saved as
  itself, on the device (`src/state/locale.ts`). An automatic language follows the browser. An automatic region follows
  a language the user chose, and the browser when the language is automatic too.
- **British first, other Englishes where they differ.** `en` is British English, and serves every English browser the app
  has no closer match for. A string whose American spelling differs also has an `en-US` entry after its `en` one. No
  other string does, because `en-US` falls back to `en`. Canadian English reads `en-US` before `en`, so a string takes an
  `en-CA` entry only where Canada keeps the British spelling ("colour", "behaviour", "labour", "centre", "cancelled").
  Australian and Indian English match the British text. Read a label with `t` or the dpuse-shared `resolveLocaleText`,
  which know this order. Text the user writes, such as a data view's name, is saved under `contentLocaleId`, so every
  English shares it.
- **No raw ids on screen.** Turn ids into labels with the dpuse-shared helpers, passing `localeId.value`:
  `constructConnectorCategoryConfig`, `constructConnectorUsageConfig`, `getComponentStatus`. Hide a status tag whose
  label is empty.
- **Unknown, never hidden.** A list of facts always shows every fact. A value that cannot be known says 'Unknown'. It
  is never left blank or dropped, because a missing row reads as "not there", not "not known". The exception is
  a fact an item need not have, such as a description: its row stays and its value is left blank.
- **Disabled, never hidden.** A row, link or control that does not apply right now stays in its place, dimmed or
  disabled, so nothing comes and goes: a step link for the step on screen is disabled, and a count or time with nothing
  to report shows 0.
- **One button for an action.** A page never shows two buttons that do the same thing. An empty list's placeholder
  (`EmptyPlaceholder`) has the add button, so the list's floating add pill is hidden until the list has an item. This
  is the exception to "Disabled, never hidden". A list whose empty state has no button of its own, such as a folder's
  items, keeps its pill.
- **Translate in a `computed`** that reads `localeId.value`, never in a watcher or on load. Translating re-creates the
  objects, so a watcher on a selection watches its id, not the object.
- **TODOs about JSON contents** go as a trailing comment on the import line, naming the key and languages, because
  JSON cannot hold comments.

### Data view terms

One word for each thing, on every data views screen:

- **Record** ─ one entry of data. **Line** ─ one line of text in a file. A header, an empty line and a comment are
  lines but not records, so the two are counted apart and never mixed in one group. Never "row" for either.
- **Preview**, **Audit**, **Load** ─ the three things done to an item, in that order. A status, a count or an issue is
  named for the one that produced it: "Audited all…", "Loaded all…". The preview's status is the exception: it says
  what the table shows, which may be fewer records than were audited, so it reads "Showing the first 20 records".
- **Read** ─ how an item is interpreted (its format, encoding, delimiters and headers), never a step of its own: "How
  to read {label}", "Read as table".
- **Headers** ─ the setting. **Header lines** ─ the count, beside the other lines.

### Dialogs and notices

If it asks a question, answer it with buttons. If it only shows something, close it with an ✕.

- **Questions** (confirm a delete, reload now, lose unsaved changes): labelled buttons only, no ✕, because an ✕ does not
  say whether it means yes or no. The safe choice ('Cancel', 'Later') sits to the left of the main action. Escape means
  the safe choice.
- **Content** (an edit dialog, error detail, a panel) and purely informational notices keep the ✕, because closing them
  is not a decision.

The components follow the same split. `DialogBase` holds only the shared behaviour (`showModal`, Escape, focus, one
close path) and none of the look.

- `Dialog` ─ content. Header, ✕, 'full' or 'reserved' sizing, full screen below `md`.
- `ConfirmDialog` ─ questions. `role="alertdialog"`, no ✕, a bottom sheet below `md` (in thumb reach, page still
  visible) and a small centred box from `md` up.

A sheet runs edge to edge: `Dialog` and `ConfirmDialog` below `md`, and `MasterDetailPanel`'s detail sheet. It touches
both sides of the screen, with a rounded top, a line along the top and down both sides, and its shadow. The side lines
fade out over the last 8rem and are gone 3rem above the foot (`sheet-edge`), because a side line that reached the foot
would be cut off by the screen's rounded corners. They do not fade just below the top corners, which makes a sheet's
header look detached from its content. It has no line at the foot, which runs off the screen. Only what floats (a menu, a popover, a select's list, a centred dialog from `md` up) keeps
clear of the screen's edges.

Every dialog's header is 55px high over its line, with the ✕ 8px from the top. The Workspace dialog draws its own
(`ManageHeader`), because a sidebar runs beside it: the same 55px row for the section's name, with the trail's row added
under it, and the sidebar's title is 55px too, so the two titles share a line.

A dialog's header (`DialogHeader`, and the Workspace dialog's `ManageHeader`) and the session menu's take `bg-card` and
draw their line in `border-separator`. In the light appearance the header is the body's white. In the dark one the
dialog is one grey lighter than the page and its header one lighter again, because a shadow hardly shows on near-black
and the lighter header is what marks the dialog from the page. The session menu takes a dialog's dark greys through
`data-dialog-surface`, not `dialog-backdrop`, which would also dim the page behind it.

The session menu follows the dialogs too. Its header is 55px with a medium-weight title, "Workspace", led by the
Workspace logo, as the Workspace dialog's sidebar is. Its Workspace choices have no group label and are plain list rows,
inset 8px, as the Workspace dialog's sidebar rows are. The language and the region are selects (`SelectInput`), so the
menu keeps its height however many there are. A muted line under the region shows a date, a time and a number written
its way, because a region's name does not say how it writes them. Changing a setting (Appearance, Screen, Language or
Region) leaves the menu open, so the user sees its effect and can change another. Only what leads somewhere else, or
signing in or out, closes it. All its labels take `group-label`, Appearance and Screen included, because there they head
groups. Only signing in or out and reloading are filled buttons, because they are actions, not choices. A line has 12px
between it and a box or button, and 8px between it and a row.

A sheet's content runs to the bottom of the screen, under the iPhone's home indicator, as a page's does. `Dialog` adds
no padding at its foot. It sets `--dialog-foot-inset` to the indicator's height on a sheet, and the variable is `0px`
anywhere else. A dialog body adds it to the padding under its last content
(`pb-[calc(1rem+var(--dialog-foot-inset))]`) and to the offset of a pill or a row of buttons at its foot, so content
shows behind the indicator and every control stays above it. A body that already takes
`--vertical-scroll-bottom-screen-inset` needs nothing more, because that includes the indicator.

A dialog that keeps a choice or edits a config has its buttons in one floating pill, as a page's Discard and Save are,
whatever it holds: a form, a viewer, a table, a list beside a preview. The content runs to the foot of the dialog, with
no footer row and no line, and ends with the space that lets its last part scroll clear of the pill. The pill sits 24px
from the foot and 20px from the side. `EncodingDialog` and `ReadingOptionsDialog` are the worked examples. A question
keeps `ConfirmDialog`'s own buttons.

The safe choice sits to the left of the main action. A dialog that keeps a choice for the screen under it to use names
its main action 'Apply' and its safe choice 'Cancel'. 'Save' is only for a dialog that stores a config.

A failure shown in place of a panel (`ErrorNotice`) fills the whole panel with its warning ground, so the user sees
how much of the app the failure covers. Its content starts at the top.

Floating notices sit above the bottom row of controls (the session button and the pill actions), never over it:
`bottom-[calc(var(--safe-bottom-offset)+2.5rem+0.75rem)]`.

### Separator lines

- **Edge to edge.** A line between two regions (a header, body or footer, or panes side by side) touches both edges of
  its container, in a dialog as in the app.
- **One line per boundary.** A header draws the line under it and a footer the line above it. A body never draws a line
  on its outer edge, because a second line beside the header's or footer's reads as a double border.
- **Padding belongs to the content.** Prose and forms take the 16px padding. A list, viewer, table or diagram sits
  flush against the lines around it.
- **Inset lines only inside a region**, such as between the rows of one list. Never between regions. An inset line is at
  least 16px from both edges of its region, in a list, a menu or a page, so it lines up with the text and never sticks
  out past a box or button. A row's selected or hovered fill is inset 8px, so it reaches 8px past the lines on each
  side. The lines between a table's rows are not inset, because they are part of the table's grid.

### Saving

A config in the workspace store changes only when the user clicks Save. It is the user's own work and may sync to the
cloud, so nothing the user is still deciding reaches it.

- **Changes live in memory.** A screen holds its changes in page memory until Save, never in the workspace store or
  browser storage. A reload or crash loses them, and the config opens as last saved.
- **One indicator.** A change sets it. Save stores the change and clears it. Discard returns to the saved values and
  clears it. With nothing to save there is nothing to discard, so both are dimmed.
- **Every change counts**, including results such as an audit. Opening a screen, browsing, or a preview arriving does
  not.
- **Leaving settles the changes.** Every way out asks "Discard changes?" with Stay and Discard, so a list never holds
  unsaved work. Moving between the steps of one item keeps them.
- **A dialog that edits a config** has a Save button. Its ✕ cancels.
- **Loaded records are not configs.** A load for unsaved changes goes in its own temporary table, which Save promotes.

### Updates and unsaved work

- **Never swap loaded code in place.** A browser cannot unload a module, and two versions side by side disagree. The
  engine keeps its first worker and its first connectors until the page reloads.
- **Any module change asks for a reload.** A `deploy`, `delete` or `clear` for the engine, a connector, presenter, tool
  or cookbook, or a changed list after a reconnect, sets `moduleUpdateIsAvailable`. The notice offers Later and Reload,
  and the user decides. Only a new app version also reloads by itself, on the next screen change.
- **The notice's wording comes from what is pending**, not from what arrived last: app, modules, or both.
- **Later hides it for an hour**, or until the next screen change or a newer update, whichever comes first.
- **Screens report unsaved work** with `useUnsavedWork(() => …)`. A reload or leaving the page then warns, and the
  notice's Reload asks first in the app's own `ConfirmDialog`.

### Toolbars and heading rows

Toolbars are 40px high. Their icons are 20px (`size-5`) and their text is 14px (`text-sm`), the same as the step and
breadcrumb rows above them, so every row of controls reads at one size. An icon in a toolbar's open list or menu is the
same size as the closed control it belongs to. Chevrons on menu buttons stay smaller (`size-3.5`).

A command in a grey command bar (a button, a menu button or a compact select) is a cell: it stands the full 40px of
the bar, with 10px of padding at each side, square corners and no gap before the next, so an icon alone is 40px square
and a hover fill is never squeezed into the bar's height. The bar takes `BAR_CLASSES` and has no padding of its own.
Its first cell takes the page's 16px before its icon instead, so the fill reaches the bar's edge. A button is a cell
through `BAR_CELL_CLASSES` and a compact select through `is-bar-cell`. A divider between groups of cells is a line the
full height of the bar, in the separator colour. A cell's focus ring is drawn inside it. The same control in a menu or
a popover, such as the folded read choices, is not in a bar: it is 28px high with 4px corners (`rounded`). An icon
button (`IconButton`) outside a bar has 6px corners (`rounded-md`), as steps, icon-only breadcrumbs, rail options, list
rows and menu items do. Larger corners are for containers: menus, cards, dialogs and text fields.

A trail (`TaskTrail`) too narrow for every name keeps its first and last crumbs and shows the ones between them as one
`…`, never as a row of clipped names. The `…` opens a menu of the crumbs it stands for, or is text named by its
tooltip when none of them goes anywhere. An icon-only first crumb, such as the library's house, always shows. The last
crumb is cut last, with an ellipsis, so as much of its name as fits stays in view.

A pane's title (the Studio's, the Assistant's and the Library's) is 18px on a wide display in a pane at least 20rem
wide, and 16px otherwise. Each header is a container (`@container`) and its title takes `@xs:text-lg`, so the size
follows the pane's own width, not the display's. A narrow display keeps 16px at any width, because its title sits
between the toggles and has the least room. There the title is left-aligned, as Material's standard top app bar is, so
each side clears only its own toggles and the title gets the room between them. A pane title is medium weight
(`font-medium`) at every width, so it reads as a title beside body text. It stays smaller and lighter than a section
heading (20px, semibold), because it names a bar, not a page.

### Documents

A document is a page of text the app shows: a library page, a Studio document, a presentation, a markdown preview.

- **One style.** Every document takes `.dpuse-prose` from `main.css`, at the normal text size. Never a size utility on
  a document's container. A formatting change goes in `.dpuse-prose`, so every document changes together.
- **The website's look, smaller.** Documents follow the DPUse website (semibold headings, underlined links, open
  lines) at smaller sizes, because a pane has less room than a page: a 26px title and 20px section headings.
- **The website's colours.** A document's text, headings, lines, inline code and tables take the website's colours,
  from the `--document-*` tokens in `theme.css`. Headings are the colour of the text, not `text-emphasis`, and inline
  code and table rows have their own soft greys, not `surface-muted`. Links take the website's link colour too
  (`--document-link`), in every document, the Studio's included, so a page looks the same whichever studio option is on
  screen.
- **Rendered text takes the website's spacing.** Inside `data-markdown`, lists, tables, links and sub-headings follow
  the website's spacing and weights. Sizes stay compact: only the title, the headings and the paragraph's line height
  and gaps differ from the website on purpose.
- **Rendered text is marked `data-markdown`.** Its links are always underlined, because they sit in running text, and
  its lists keep their dots inside a Studio document, whose own lists are rows of facts and take none.
- **A dialog's title matches a pane's title** on a wide display: 18px, medium weight, in the text colour (`DialogHeader`).
  It is the header of a bar, not the heading of a page.
- **The library's header** holds the title alone, as the other panes' headers do. Under it, on every page, is a
  toolbar: the trail, with the search button on its row, centred under the Library toggle, and on a wide display the
  width button beside it, centred under the Assistant toggle. The trail never scrolls away, so it always
  says where the user is and leads back. The search button, or `/`, opens the search field in a row under the trail,
  which names the results while a search runs. Escape or the button closes the field and clears the query. One line,
  under the toolbar, runs the full width of the pane. No line is drawn between the title and the trail. The toolbar's
  rows keep the Studio header's spacing: 34px rows, the first drawn 6px up into the header, and 6px before the line, so
  the line under an open search field is level with the one under the Studio's header. The search field is 32px, with
  the look of the app's other search fields (`ComboboxInput`). Its preview and clear buttons are inside its right end,
  and its focus ring is drawn 1px in, so the ring keeps clear of the search button. The two buttons are 24px, and on a
  touch screen each one's press area grows to about 35 by 40px without changing how it looks. The search button is
  named "Library search", not for what the field does, so it and the field have different names. An open page is not a
  crumb, because its title is directly below the trail.

### Icons

Line icons (Lucide) come in four sizes, each with the stroke that draws a line of about 1.2px, so every icon has the
same visual weight. The stroke setting scales with the icon, so a smaller icon needs a higher setting.

- **Control icons** ─ 20px, `size-5` with `:stroke-width="1.5"`: toolbars, breadcrumbs, the step row's view icons.
- **Menu and button icons** ─ 18px, `size-4.5` with `:stroke-width="1.6"`: the session menu's buttons and choices.
- **Icons beside 14px text** ─ 16px, `size-4` with `:stroke-width="1.75"`: column type icons.
- **Small marks** ─ 14px, `size-3.5` with `:stroke-width="2"`: key, unique and mandatory marks, menu chevrons.

A bold mark that must read at a tiny size, such as a tick in a circle, keeps its heavier stroke (2.5 or 3). Identity
icons and logos are artwork, not line icons, and keep their own sizes.

An icon, or a checkbox, that leads text which can wrap (a heading, a list item, a notice, a label, a row of facts) is
centred on the first line of that text, never on the whole block, so it stays beside the first words. The row aligns to the top (`items-start`)
and the icon takes a top margin of half the difference between the line height and its own height:
`calc((1lh - 1.25em) / 2)` in `main.css`, or `mt-[calc((1lh-…)/2)]` on the icon. A row whose text is kept to one line
(`truncate`) may stay `items-center`, because the two are then the same.

### Hover, press and selected

Each state looks the same everywhere, by meaning. The states are layers over an element's own fill, from the
`state-*` utilities in `main.css` and the tokens in `theme.css`. Never a raw colour such as `hover:bg-zinc-100`.

- **Hover and press** ─ `hover:state-hover active:state-press`, a translucent grey, on every interactive element.
- **Text links** ─ the accent colour (`text-accent`), which is the studio option's colour darkened. In Data Views and
  where no option is on screen it is the website's link colour (`--accent-blue`), a muted indigo, because a saturated
  blue distracts from the text around it. Underlined on hover
  (`hover:underline hover:decoration-accent-hover/40 hover:underline-offset-2`), because a slightly darker shade alone
  is too small a change to notice. The accent is only for text with no other cue that it can be clicked, such as a breadcrumb
  beside crumbs that cannot. A link whose icon already shows it can be clicked, such as the breadcrumb trail's back
  link with its arrow, is muted text that darkens and underlines on hover. The last breadcrumb names the current item,
  so it stays in the text colour even when it can be clicked, and only its hover underline shows it. The library's trail
  leaves out the open page, so its last crumb is the page's folder and is a blue link as the others are
  (`lastItemLeadsBack`).
- **Steps** ─ the task bar is a control, like tabs, not a row of links, so its labels are neutral text: the darkest
  colour for the current step, the text colour for the others, dimmed as any disabled control is for a locked one. Each
  step's state is in its circle and the line after it, in the accent colour for the current and done steps and grey for
  the rest. A step that can be opened takes the grey hover fill (`hover:state-hover active:state-press`), as the view
  buttons beside the bar do, on its circle and label. The line between two steps sits 4px from the label before it and
  the circle after it, and the translucent fill reaches just over its end. The current step stays a link,
  so it keeps its place in the tab order, but shows the arrow and no fill, because selecting it does nothing.
- **Icons on hover** ─ an icon-only control, including a breadcrumb shown as its icon alone, takes the grey hover fill
  (`hover:state-hover active:state-press`). Its icon is in the colour of the text around it, never the accent, because
  the fill already shows it can be selected. An icon-only tab, such as a home tab, takes the tab's own colours. An icon beside text in a link belongs to the link, so it underlines with it
  and takes no fill.
- **Selected and current** ─ `state-selected hover:state-selected-hover`, for what the user chose from a set or where
  they are: boxed cards, table rows, selected columns, rail options, list rows and selected icon buttons (`IconButton`
  `is-active`), such as account navigation and menu choices. One setting for every selection.
- **Selection follows the studio option** ─ the selected fill is a pale tint of the colour of the studio option on
  screen, which is the colour of its icon: blue in Establish Data Views, gold in Contextualise Data, and teal
  in Presentations and Data Apps. Grey where no option is on screen. Grey has its own lighter strength, because a grey
  as strong as the tints reads as too dark. `useStudioOptionTint` sets the colour on the
  page's root as `--option-color`, and `--selected`, `--selected-hover` and `--selected-border` in `theme.css` read
  it. The floating pill, the primary button, links, the current step and every other use of the accent follow the
  option too, so a whole screen is in its option's colour. In Data Views, where the option's own colour is blue, the
  accent is the website's link colour and the pill is a pale tint of it (`--pill-blue`). A selection takes the pill's
  (`--pill`, `--pill-hover`, `--pill-border`) in light mode, so two near-matching blues never sit side by side. Text in the accent is at least 4.5:1 on its background.
- **The option's colour stays in the Studio** ─ the assistant and library panes are marked `data-option-neutral`,
  which sets the accent, selection and pill tokens back to the values they take where no option is on screen. What
  those panes show does not belong to the option, so their links and selections never change with the Studio.
- **Focus rings** ─ neutral, the darkest text colour (`--focus-ring`), on every focusable thing, so a ring sits beside
  any option's colour without clashing and means only "the keyboard is here". Never a light or mid grey, which reads as
  a border or a hover fill.
- **One ring, from one rule** ─ `main.css` gives every `:focus-visible` element a 2px ring, so a component adds no ring
  classes of its own. The ring shows for keyboard focus only, never for plain `:focus`. A browser also shows it on a
  text field focused by a click, because the user is about to type there.
- **Where the ring sits** ─ 2px outside the element by default. On the border for a text field, select or text area,
  which the rule does itself, and never an accent border. Inside the edge (`focus-visible:-outline-offset-2`) for
  anything flush against a container's edge or inside a scroller, where an outside ring would be clipped: rows, tabs,
  table cells, segments.
- **A scrolling area may take focus** ─ Firefox lets the keyboard focus any scrolling area, so each one needs a ring
  that shows: inside its edge, because its container clips an outside ring. Where its own content covers that edge, as
  a table's header and cells do, the ring is drawn on an overlay above the content (`Table`).
- **A table brings a focused column into view** ─ Chromium and Firefox do not scroll a table sideways to a control
  that takes keyboard focus in its sticky header, so `TableHeaderCell` tells the table, which scrolls the column into
  view. A control that touches the table's edge, such as a column's value bar, takes its ring inside.
- **A splitter fills, a menu item fills and rings** ─ a splitter is a bar a few pixels wide, where a ring does not
  fit, so keyboard focus fills it with the ring's colour (`focus-visible:bg-focus-ring`) and turns its grip dots to
  the surface colour. Hover and drag keep the light grey. A menu item keeps its hover fill for focus and adds the ring
  inside the row, which the `menu-item` utility does itself, because the fill alone is under 3:1.
- **A diagram draws its own ring** ─ a node in a diagram (`NetworkDiagram`) is drawn in SVG, where an outline follows
  the node's box, not its shape. The diagram draws a ring round the node itself, in `--focus-ring`, outside the ring
  that marks the selected node.
- **Rail and list rows** ─ selected, the tinted `state-selected hover:state-selected-hover`, as most design systems
  mark a selected nav item. A selected compact list row (`ConfigCard` `is-compact`) also has a `text-emphasis` label, not
  blue, because blue text means a link. Its weight stays the same, so selecting a row never moves its text. Not
  selected, `hover:state-hover-row`, a light grey, so a hovered row never looks like the selection. Each row and rail
  option is inset 8px from both sides with 6px corners (`rounded-md`), so its fill never runs into the panes and
  headers around it. No bar. A list row's text is 14px (`text-sm`), as a table's is, in `OptionList`, `ManageListItem`
  and a compact `ConfigCard`. A card's title stays 16px. A list row's actions are cells, as a toolbar's commands are: plain
  icon buttons with the grey hover fill, the full height of the row, 34px wide, with no padding around them and no gap
  between them. The last one takes the row's right corners. They show while the row is hovered, holds focus or is
  selected, and always on a touch screen. They are hidden with opacity, so the keyboard still reaches them. On a
  selected row an action's hover is a darker shade of the selection (`state-hover-on-selected`), never the grey.
- **Column resize marks** ─ at rest a 1px line in `boundary-hover`, a step darker than the separators, so it never
  outweighs the lines around it. On hover and while dragging it widens to 2px, darkens to `muted` and runs the full
  height of the header.
- **One light grey** ─ `surface-muted` is the single light grey for what is set apart, such as empty value cells
  (`empty-tint`). Never a near-match: point a new use at `surface-muted`.
- **Column headers and command bars** ─ every table's column header row, tabbed or not, and every toolbar or panel
  header that holds commands is `bg-backdrop` and 40px high with its line, as the head and the table of the encoding
  dialog are. A toolbar always draws the line under it, which divides it from the column headers below. The header of
  a panel that a column tab opens (`ColumnDetail`) is the exception: it keeps the selected tab's white, so the tab and
  its panel are one shape. The status bar under a table (`StatusBar`) is `bg-backdrop` too, at its own height, so the
  records are framed by grey bars above and below.
- **Lists are white** ─ a list the user picks from to see an item beside it is `bg-surface`, whatever its rows are:
  files, connections, or the options for a setting, as in the encoding dialog. Grey is for bars and navigation only:
  toolbars, column headers, the studio's option rail and the session sidebar.
- **Group labels** ─ a label that names a group of rows in a list, a menu, a select's open list or a sidebar has one
  look. The line goes above the group, between it and the group before, and never under the label, so the label sits
  directly on its own rows and no group is boxed between two lines. The first group has no line, and neither does a
  group that follows a separator. The label is 12px and semibold in the darkest text colour, from the `group-label`
  utility, because it is the smallest heading: it is smaller than its rows, so weight and colour mark it where size
  marks the others. Muted is for a field's label, not a group's. It is in sentence case and never capitals, and starts
  where its rows' text does, after a tick's column where the rows have one, as a select's options do. The line is inset
  16px, 8px more than a row's fill, with 8px above it, and the label has 8px above it and 4px under it, in every list.
  Where the groups sit inside an expanded section, as the Workspace dialog's sidebar groups do (`ManageListItem`,
  `ManageListLabel`), the rows' text, the labels and the lines start under the section's name, and the rows' fill starts
  8px before that text, so the groups read as part of that section. A label held at the top of a scrolling list shows a
  line under it only while it is held (`stuck-line`). `OptionList` is the worked example. A menu uses `Menu.Group`,
  which draws the line itself (`menu-group`, `menu-group-label`), so no `Menu.Separator` goes before a group.
- **Headings and labels on the app's own pages** ─ a dialog's page, a detail panel or any other page that is not a
  document has three levels under its title, each with one look everywhere. Every heading, the title
  included, is medium weight in the text colour, so size alone marks its level: 18px for the title, then 16px and
  14px. Never semibold or the darkest text colour, which would outweigh the title. A group label is only for a list
  the user picks from.
    - **Section heading** ─ names a section of the page, such as the data overview's "Your account", a web vital or the
      Studio home's "Workflow". 16px, medium weight, in the text colour, from the `heading-section` utility. A section
      that follows other content has a line above it the full width of the content, never under its heading, with 20px
      above the line and the heading 16px under it. An empty list's title (`EmptyPlaceholder`) takes the same utility.
    - **Block heading** ─ names a block inside a section, such as a box or one item of several: "Breakdown", a
      connection's name. 14px, medium weight, in the text colour, from the `heading-block` utility.
    - **Label** ─ names the one field, chart or figure directly under it: "Browser", "Your ratings", "What uses the
      space". 12px, medium weight, muted, from the `field-label` utility, 4px above what it names. Every field component
      takes the utility, so no label has classes of its own. A label over a message in the chat is the same.
- **Introductions on the app's own pages** ─ the sentence under a page's title or a section's heading that says what
  the page or section covers is 14px and muted (`text-sm text-muted`), so the content under it leads. A message that
  stands in for content, such as an empty list's, stays in the text colour.
- **Chart legends** ─ a legend sits under its chart or bar, 8px below it (`mt-2`), or below the chart's axis labels where
  it has them. A legend in a table's column header, which names the colours of the bars in its cells, is the exception.
- **Charts in a narrow panel** ─ a row of name, bar and value keeps its three columns only while the bar has room. In a
  panel under 32rem (`@lg`) the name and value share a line and the bar runs the full width under them
  (`WebVitalSummary`).
- **Disabled** ─ `opacity-50` over the element's normal look, for every disabled control, link, menu item, step and
  breadcrumb, so icons, borders and text fade together in both appearances. Never a grey text colour instead. Where the
  element's own opacity does another job, such as showing the splitter's buttons, or its fill must stay solid, as the
  pill's does, the opacity goes on its content (`disabled:*:opacity-50`). A disabled control shows the arrow
  (`cursor-default`), as native controls do, never the `not-allowed` cursor, which reads as an error. Text that is not a
  link, such as a breadcrumb that does not lead anywhere, shows the arrow too, never the text cursor.
- **On/off toggles** ─ a darker grey (`IconButton` `is-pressed`, which sets `aria-pressed`), e.g. bold, because they
  are not a choice from a set.
- **Floating pill** ─ solid `bg-pill`, because a translucent fill would show the content it floats over. Its fill,
  border and text take the studio option's colour: gold in Contextualise Data, teal in Presentations and Data Apps. Blue
  in Data Views and where no option is on screen, because a grey pill would look disabled. In the dark
  appearance the fill is a neutral grey and only the text takes the option's colour. The text is at least 4.5:1 on the
  fill.
- **Neutral floating controls** ─ a round control that floats over content but is not the page's main action, such as
  the session button and a sheet's close button over scrolled content, is white with a border and a shadow
  (`bg-surface border border-separator shadow-md`). Never the pill's colour, which marks the page's main action, and
  never the light grey, which marks what is set apart.
- **Tabs** ─ underline tabs, as text or as an icon alone, share `TAB_CLASSES`, `TAB_SELECTED_CLASSES` and
  `TAB_UNSELECTED_CLASSES` from `action.ts`. Only the selected tab has a bar under it, as in most design systems: in
  the studio option's colour (`--option-mark`, the text colour where the option has none), with `text-emphasis` and a
  medium-weight label. An unselected tab has no bar at rest and a grey one on hover: the text colour at 45%, so it is
  never stronger than the selected bar. On hover the text darkens too. A tab has no hover background, as in most design
  systems, because a background and a bar are two marks for one thing. A bar is drawn under its label only, not the
  tab's padding, so it lines up with the text and the bars of two tabs side by side sit 12px apart. The tabs
  themselves have no gap between them. One line under the whole row separates the tabs from their content. A text
  tab's label takes `TAB_LABEL_CLASSES` and `data-label`, which keep the tab as wide as it is when selected, so
  selecting a tab never moves the others.
- **No tabs in a command bar** ─ underline tabs sit on the top edge of the content they switch. A view switcher in a
  toolbar or a head bar is a segmented control: `SegmentButton`s in a group with `SEGMENT_GROUP_CLASSES`, at the end of
  the bar. The segments stand the full height of the bar, as its commands do, and the last one meets the bar's edge. One
  line before the group divides the views from the commands, and there are no lines between the segments. The selected
  segment takes the floating pill's own colours in both appearances: its fill (`bg-pill`, `hover:bg-pill-hover`) and,
  for its icon, its text colour (`text-selected-text`). Never a separate tint of the accent, which drifts from the
  pill. A 2px bar of the accent at 45% strength runs along its top, because the fill alone is too pale to carry the
  selection. At 45% it shows without being louder than the pill: the pill's border colour is too pale to see against
  the fill, and 65% is too strong. Hover is
  the grey of every other control with a grey bar along its top, as an underline tab shows a grey bar on hover. The
  grey bar is the text colour at the same 45%, so it is never stronger than the selected bar. It keeps the tab roles
  and arrow keys. The
  website's appearance switch (dpuse-kb `AppearanceSwitch.vue`) has its segments inside a border of its own, with
  lines between them and no bar, because its navigation bar is too tall for full-height segments. The session menu's
  appearance chooser (`AppearanceChooser`) has the same bordered group, with a label under each icon, because it is in a
  menu, not a bar. A detail panel's own tabs (`ColumnDetail`) stay underline tabs, under the column tabs.
- **View icons in a heading row** ─ the icons that switch a studio screen's views (`TaskLayout`) are one bordered
  group, as the session menu's appearance chooser is: 28px high, 6px corners, a line between the segments, and the
  pill's colours on the selected one. A control with an edge at rest is aligned by that edge, so the group's border is
  on the page's 16px edge, under the title, and the selected fill stays inside it. Only a control with no fill or
  border at rest is pulled into the margin to align its icon. The border divides the views from the steps, so no
  divider follows it.
- **Column tabs** ─ a table's tabbed header (`Table` `is-header-tabbed`) follows VS Code's panel tabs instead. A 4px gap
  above the tabs shows their rounded tops, and a label is exactly where it is in a header without tabs. The selected tab
  is white with no hover. An unselected tab turns white, as the selected tab is, and shows its border on hover, with
  `state-press` over it when pressed. It keeps the header's bottom line. A grey layer is not used, because it would
  darken the grey row rather than lift the tab out of it. The row is `bg-backdrop`, as every column header row is.
- **Segmented controls** keep their own look: a raised white segment.

### Accessibility

- An icon-only button has an `:aria-label` from `TEXT` (role `aria`). A button repeated on every row includes the
  row's name: "Edit {label}".
- Never nest interactive elements inside a button, link or heading. An expandable row is a heading holding a text
  button, with its actions beside the heading
  ([ContextDisclosure.vue](src/features/session/pluginsPanel/context/_components/ContextDisclosure.vue)). A whole clickable card
  uses a stretched overlay with its actions above it, and no heading around the overlay.
- A custom widget implements the whole WAI-ARIA Authoring Practices pattern: roles, states, relationships and
  keyboard support. `ContextEntityList.vue` is the worked example for tabs.
- Content that scrolls sideways inside a document, such as a table, goes in `ScrollRegion`. Its frame stays fixed,
  so the edges of the scroll area are always visible, and replaces the table's own outer borders. A fade inside
  the frame, matching the background, shows that a side has more to scroll to, because a border alone cannot: when the
  content fills the width, a cut-off column looks like the last one. A fade, not a darker shadow, because a shadow reads
  as depth and distracts. The region takes keyboard focus while it can scroll and is named for screen readers.
- A table that can be wider than a document takes `is-expandable` on its `ScrollRegion`. An expand button then shows
  the table in a dialog as wide as the screen, centred when it is shorter than the screen. The button sits on the row
  of the section heading that names the table (`StudioDocumentSection`), or above the frame's right edge where there is
  no such heading. It is disabled while the whole table is in view, because the dialog would show nothing more. Tables
  in rendered markdown have no button.
- A table in a `ScrollRegion` is named after the region's label through `aria-labelledby`, never a `<caption>`. The
  label shows above the frame with `is-label-shown`. Without it the label is hidden from view, for a table whose title
  is already on screen, such as its section heading. A hidden caption is not used, because it stops Chromium merging
  the borders under the header row.

### Errors

Error locators follow `dpuse-app.<fileName>[.<functionName>]`, e.g. `dpuse-app.errors.handleRaiseVueError`. A file
named `index` uses its parent folder's name: `dpuse-app.router`.

### Pitfalls

- Every scrolling element turns overscroll off on the axis it scrolls: `overflow-y-auto overscroll-y-none`,
  `overflow-x-auto overscroll-x-none`, and `overscroll-none` only when it scrolls both ways. `none`, never `contain`,
  which stops the page behind from scrolling but keeps the bounce. The other axis is left alone, so a swipe across a
  list still reaches whatever scrolls that way. `TextEditor` is the exception: inside a scrolling parent it hands the
  scroll on. So does a `ScrollArea` with `parent-can-scroll`, such as a list that can fill the page it scrolls in, because
  the page could not otherwise be scrolled back.
- `.dpuse-prose` rules sit in `@layer components`, so a Tailwind utility on an element inside a prose block wins. Vue
  `Transition` classes and the iOS form-field font size in `main.css` sit outside any layer on purpose, so they beat
  utilities.
- An absolutely positioned element, including `sr-only` text, inside a horizontal scroller needs a positioned ancestor
  inside the scroller. Otherwise iOS Safari scrolls the whole page sideways, and no emulator shows it.

### Template comments

A template comment that labels a block names it, then explains it after `─`: `<!-- Pane Splitter ─ Only when both
panes are visible. -->`. A label with nothing to explain is just the name: `<!-- Header -->`.

A template comment may sit above a component's root element. It does not make the component multi-root: in
development Vue skips comments when it looks for the single root to pass attributes to, and production builds strip
comments altogether, so attribute fallthrough still works (verified on Vue 3.5). What does break fallthrough is a
second element or text node at the root.

A root comment does break `<Transition mode="out-in">` in development. When a component with a comment beside its root
leaves the transition, Vue never reports it as gone, so the next view never appears (verified on Vue 3.5;
production is unaffected because the comments are stripped). Any component shown through `RouterViewTransition` must
therefore have no comment at its template root. Until this is revisited, those comments go in a `Template Notes` block
at the top of the script instead — see
[SelectConnectionList.vue](src/features/studio/dataViews/selectConnection/SelectConnectionList.vue).
