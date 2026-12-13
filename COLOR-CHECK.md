# Color verification

Neutral grayscale surfaces with an indigo action/selection ramp. Generated in OKLCH with culori and emitted as sRGB hex to match the project. Palette source: `scripts/palette.mjs`; semantic mappings: `ui/palette.css`.

Rendered foreground and backdrop samples captured in Chromium in both themes, including composited alpha. WCAG 2 ratios and signed APCA Lc values calculated from those samples. APCA is reported as an additional measurement, not a conformance claim.

| Theme | Area | Foreground | Background | WCAG 2 ratio | APCA Lc |
| --- | --- | --- | --- | --- | --- |
| light | title | #1b1b1b | #f8f8f8 | 16.22:1 | 99.9 |
| light | description | #585858 | #ffffff | 7.11:1 | 84.7 |
| light | pack | #585858 | #ffffff | 7.11:1 | 84.7 |
| light | metadata | #585858 | #f8f8f8 | 6.70:1 | 80.5 |
| light | scope | #585858 | #eeeeee | 6.13:1 | 74.6 |
| light | state | #585858 | #f8f8f8 | 6.70:1 | 80.5 |
| light | navigation | #393baf | #eef1fe | 7.71:1 | 81.0 |
| light | primary | #ffffff | #484ad7 | 6.49:1 | -86.6 |
| light | input | #1b1b1b | #ffffff | 17.22:1 | 104.1 |
| light | filter | #1b1b1b | #ffffff | 17.22:1 | 104.1 |
| light | secondary | #585858 | #f8f8f8 | 6.70:1 | 80.5 |
| light | footer | #585858 | #f8f8f8 | 6.70:1 | 80.5 |
| light | inspector | #585858 | #ffffff | 7.11:1 | 84.7 |
| light | tab | #1b1b1b | #ffffff | 17.22:1 | 104.1 |
| light | menu | #1b1b1b | #ffffff | 17.22:1 | 104.1 |
| light | menuLabel | #585858 | #ffffff | 7.11:1 | 84.7 |
| dark | title | #eeeeee | #0d0d0d | 16.75:1 | -96.5 |
| dark | description | #9e9e9e | #1b1b1b | 6.43:1 | -48.3 |
| dark | pack | #9e9e9e | #1b1b1b | 6.43:1 | -48.3 |
| dark | metadata | #c4c4c4 | #1b1b1b | 9.88:1 | -69.5 |
| dark | scope | #9e9e9e | #292929 | 5.43:1 | -46.2 |
| dark | state | #9e9e9e | #0d0d0d | 7.25:1 | -49.5 |
| dark | navigation | #acbaf8 | #1b2037 | 8.51:1 | -64.4 |
| dark | primary | #ffffff | #525dc2 | 5.67:1 | -83.2 |
| dark | input | #eeeeee | #1b1b1b | 14.85:1 | -95.3 |
| dark | filter | #eeeeee | #1b1b1b | 14.85:1 | -95.3 |
| dark | secondary | #9e9e9e | #0d0d0d | 7.25:1 | -49.5 |
| dark | footer | #9e9e9e | #0d0d0d | 7.25:1 | -49.5 |
| dark | inspector | #9e9e9e | #1b1b1b | 6.43:1 | -48.3 |
| dark | tab | #eeeeee | #1b1b1b | 14.85:1 | -95.3 |
| dark | menu | #eeeeee | #292929 | 12.54:1 | -93.1 |
| dark | menuLabel | #9e9e9e | #292929 | 5.43:1 | -46.2 |

All sampled text pairs exceed the WCAG 2 AA normal-text threshold of 4.5:1. Automated axe scans reported zero violations in both themes, with one rule needing manual review; that is not a whole-product accessibility certification.

Every generated palette color is in sRGB gamut. Both theme blocks and the system/light/dark switching mechanism were checked.

Not verified: physical display rendering, non-Chromium browsers, every possible hover/focus/transient combination, and exhaustive APCA typography requirements.
