# Security review

One independent reviewer read the code and attacked the built extension, the runner and the pack on 24 December 2026. The reviewer changed nothing. Each finding below was checked again before it was fixed. Each fix in the code has a test that fails without it.

The reviewer was an automated agent that had not written the code. No outside security firm has looked at this project.

## Findings

| # | How bad | What could happen | What was done |
|---|---|---|---|
| 1 | High | The runner pressed a pay button in three cases: when the button also praised "all payment methods", when its words were in Tamil, and when it stood in a closed part of the page | Words that pay now win over any other words on the button. The name its maker gave it counts too. On the page where one pays, a button whose words cannot be read is refused. Closed parts are noted as they are made and searched |
| 2 | High | A pull request from a copy of this repository could have published its own version of the site | Only a push to this repository is published |
| 3 | High | On a page zoomed with two fingers, the covers over private fields landed beside them in a stored picture | No picture is taken while the page is zoomed. Shown by a unit test, not yet with a real zoom |
| 4 | High | The text of an option picked from a list, such as a saved address, was stored as it stood | An option with a private word in it is not stored. Lists that ask where to deliver count as personal |
| 5 | High | An address typed into an "area, street or building" search box was not treated as private | A search for a place, a PIN code, an email address or a phone number is private. A search for goods is not |
| 6 | Medium | In a frame that was scaled or had padding, the covers landed in the wrong place | Fixed in the extension. **Open in the runner:** in a listed payment frame of another host that has padding, covers are moved by that padding |
| 7 | Medium | Fields inside closed parts of a page were not covered | Fixed in the extension, which can look into them. **Open in the runner:** a closed part on an ordinary element is neither read nor covered in pictures |
| 8 | Medium | Some boxes were trusted to hide a field while the field could still be seen | A box that is part of the field, is written over several lines or columns, or is masked by a picture is no longer trusted. A field with a reflection covers the whole picture |
| 9 | Medium | A name in the address of a page, a phone number in Hindi digits, and an address the shop already knew were shown or stored | The last is fixed here: headings that ask for an address, names set as headings, PIN codes, and announcements in descriptions and titles. Addresses are decoded first, and digits and letters of other scripts are brought to one form before they are compared |
| 10 | Medium | A changed pack file could pass `verify` when the true data stood in a comment above the false data | A pack file is taken apart exactly as it is put together, and anything more in it makes it unreadable. `verify` also compares the page that draws the records with the one this version makes |

Two smaller points were fixed as well. The site had no content security policy. A very large picture written into a page made each measuring slower.

## Attacked and not broken

Only what the reviewer ran is listed as run. The rest was judged by reading.

- A plainly labelled pay button is refused (run).
- Forged messages and ports, the scope of permissions and giving them back, text from a page used as markup in the report and panel, control characters in the terminal, workflow commands in the job summary, the inputs of the Action, and leaving for a host that is not listed (read).
- The site stores nothing and asks no other place for anything (read).

## Not looked at

- Firefox.
- Text inside picture files.
- A full run of the Action on a repository other than this one.
