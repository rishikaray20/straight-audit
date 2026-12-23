# 2. Two ways to learn who added an element

**Decision.** The runner asks the browser through its debugging protocol. The extension wraps the insertion methods in the page's own world and keeps the stack in a `WeakMap`.

**Measured on 23 December 2026 in Chromium,** with one test page and seventeen ways of adding an element:

| Way of adding | Debugging protocol | In-page hook |
|---|---|---|
| `append`, `appendChild`, `insertBefore`, `insertAdjacentElement`, `replaceWith` | Right file | Right file |
| `insertAdjacentHTML`, `innerHTML`, `outerHTML` | Right file | Right file |
| `template` clone, `createContextualFragment` | Right file | Right file |
| Through another script's helper | Right file, helper not shown | Right file second, helper first |
| Small virtual DOM, drawn at once | Right file second, library first | Right file second, library first |
| Small virtual DOM, drawn later in a promise | Library only | Library only |
| Timer, `fetch` callback, script loaded late | Right file | Right file |

**What follows.** The whole chain is reported, with files that look like libraries marked. When only a library is on the stack the report names it and does not guess further. `innerHTML` keeps its stack on the parent, because the new children do not pass through a method.
