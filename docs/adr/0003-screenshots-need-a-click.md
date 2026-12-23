# 3. A picture needs a click on the toolbar button

**Measured on 23 December 2026** with a built extension in Chromium: `captureVisibleTab` fails on a site whose host permission has been granted. The message is "Either the '<all_urls>' or 'activeTab' permission is required."

**Decision.** The extension asks for `activeTab`, not for every site. A click on the toolbar button grants it. It is lost when the tab moves to another origin, so the panel then asks for another click. Without it, facts are still recorded and the pictures are left out.

**Why not ask for every site.** A tool about consent should ask for the least it can.
