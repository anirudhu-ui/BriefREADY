# Manual accessibility pass (to be done by a person)

Automated checks already cover colour contrast in both themes (`npm run check:palette`) and labelled controls in code review. These checks need a person, a keyboard and a screen reader. Tick each box and note the date and tool.

## Keyboard only (no mouse)
- [ ] Tab reaches every control on the start screen in a sensible order; focus is always visible.
- [ ] After Analyse, focus lands on the "Original request" heading and the result is announced.
- [ ] Review cards, brief fields, checklist items, export dialog and *Client replied?* work with Enter, Space and Escape.
- [ ] The short-reply picker, scope-impact panel, brief history selects, approval link and template buttons are all reachable and usable.
- [ ] `/reply` and `/approve` can be completed with the keyboard.

## Screen reader (NVDA on Windows, VoiceOver on iPhone or Mac)
- [ ] Headings give a usable outline of each page.
- [ ] Status labels (Confirmed, Unclear, Missing) are read as text, not colour only.
- [ ] Live regions announce analysis, applied changes and copy actions once, not repeatedly.
- [ ] Tables on `/approve` are read with row and column headers.

## Small screen (375 px wide) and zoom
- [ ] No horizontal scrolling at 375 px or at 200% zoom.
- [ ] Buttons are at least 44 px tall and easy to tap.
- [ ] The tabs (Review, Brief, Questions) switch the right panels.

## Reduced motion
- [ ] The particle globe and smooth scrolling respect "reduce motion".

Record results here (date, tool, what failed): ______
