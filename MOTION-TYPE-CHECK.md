# Motion and typography verification

The existing Inter variable face and indigo palette are preserved. No animation library was added.

| Interaction | Properties | Enter / exit | Behavior |
| --- | --- | --- | --- |
| Inspector and mobile navigation | transform, opacity | 380ms / 180ms | 48px from its opening edge; `cubic-bezier(.2,0,0,1)` for travel; no bounce |
| Utility dialog | scale, opacity | 350ms / 180ms | Center origin; 0.99 to 1 |
| Overlay | opacity | 380ms / 180ms | Matches surface lifecycle |
| Copy feedback | scale, opacity, filter | 300ms | Copy and check stay mounted; 0.25 to 1, 4px to 0 blur |
| Initial page heading | transform, opacity | 300ms once | 8px entrance; never replayed by search/filter changes |
| Button press | transform | 150ms | Keeps the established 0.97 press scale; disabled buttons and card hit areas opt out |
| Search, card navigation, keyboard actions | none | Immediate | Existing keyboard shortcuts retain their instant response |

Interactive surface transitions retarget if interrupted. Closing surfaces keep their content until their exit ends. Theme changes suppress color transitions during the swap. Reduced motion replaces panel movement, modal scale, and icon scale/blur with 150ms opacity fades.

## Typography

A rem-based role scale uses 12px captions, 13px interface labels, 14px body/control text, 16px card titles, 24px section/dialog headings, and 30px page headings at the default 16px browser root. Browser measurements confirmed 600-weight titles, 400-weight descriptions, 1.6 description leading, and 16px mobile inputs. Counts use tabular numbers. Long descriptions remain available in the inspector; code and paths wrap within the panel.

## Verified

- Build, TypeScript, and seven tests pass.
- Chromium: desktop 1440×960 and mobile 390×844. No horizontal overflow at the mobile width.
- Inspector opening, closing, and mid-entrance reversal replayed at one-tenth speed with retained content.
- Normal-speed dialog opening/closing, copy-to-copied feedback, keyboard search/filtering and the offline snapshot.
- Reduced-motion emulation: panel transform is `none`; opacity fades use 150ms.
- Automated accessibility scan: zero reported violations; one rule still requires manual review.

Not verified: physical iOS/Safari or Firefox rendering, and complete slow-motion/frame-by-frame coverage of every incidental press, icon, and color transition. Automated accessibility results are not a whole-product certification.
