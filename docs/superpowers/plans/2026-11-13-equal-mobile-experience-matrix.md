# Equal Mobile Experience Parity Matrix

Working coverage record for [the implementation plan](./2026-11-13-equal-mobile-experience.md). The route inventory is not a release sign-off.

## Review and recommended adaptation — 2026-12-18

Keep one game. Preserve the pre-transition desktop density at 1024px and up, including table columns, compact bars, the activity rail and bounded, styled modal scroll. Below that breakpoint, use the narrow shell and readable base type, and expose complete labeled records instead of shrinking tables. Choose tap-accessible explanations by pointer capability as well as width. Keep a single source for the column label, selectable record, quantity, quote and submit action.

**Rendered checks:** isolated Chromium with the real components and stylesheet, sample activities, teams, notifications and market offers, and intercepted data requests. No development server or live company writes. Widths sampled across the checks: 320, 375, 390, 667, 820, 1024 and 1440 CSS pixels. Short 310–375px viewports simulate restricted space, not a physical keyboard. Doubling root text size is a reflow check, not browser zoom or a screen-reader test.

## Static baseline and shared behavior

| Surface | Current behavior / risk observed in source | Mobile implementation | Status |
|---|---|---|---|
| App typography and viewport | Narrow desktop rail covered actions; tablet text used the compact desktop scale. | Keep 100% root text size through 1023px and reserve only missing rail clearance on desktop. | Checked a long company name, actions, stats and rail at phone, tablet and desktop widths. |
| Header and navigation | Default dialog styles overrode the drawer on tablets. | Respect caller width and height; expose economy and weather navigation separately from their explanations. | At 820px the drawer is 384px wide. Checked Escape, focus return and independent status actions. |
| Activity access / order | Drag-only ordering and low-contrast buttons prevented reliable use. | Labeled move controls and a live announcement share the same order as desktop drag. | Moved a sample activity and checked the order after switching to landscape and then desktop. |
| Dialog foundation | At 375 × 310 the land form had only 59px between fixed sections. | On short screens let the whole form scroll. Preserve compact desktop heights. | Checked land, lender, country and market dialogs in portrait and short landscape. |
| Tooltip and detail disclosure | An absolute icon was clipped by narrow tracks. Lazy details did not load on keyboard focus. | Keep the action and information control independent. Use a single trigger only for information-only buttons. | Checked bar targets, mouse/keyboard access, nested Escape and focus return without activating the underlying row. |
| Range controls | Two implementations could round the stationary value or move the wrong thumb. | Share input, keyboard and ordering behavior. Keep the logarithmic hectare mapping and season/year conversion in their callers. | Edited 0.1234 hectares and moved the other thumb; checked Home, arrow and focus in the lender form. Automated tests cover equal handles, an irregular borrowing cap and submitted units. |
| Global search / notifications / loan warnings | Notification history did not close on Escape. | One history dialog with actions, a scrolling list and responsive per-message controls. | Checked the action menu, expanding five messages to eight, Escape and focus restoration. Global search and injected loan warnings still need in-game checks. |

## Route coverage

| Route / workflow | Main owner(s) | Mobile changes in this pass | Status |
|---|---|---|---|
| Login, player selection, company gateway and company creation | `src/components/pages/Login.tsx`, `src/lib/features/company/ui/CompanyGateway.tsx`, user/company features | Dynamic-height, scroll-friendly Login; wrapping links; named company deletion; touch-sized selection and create actions. | Source updated; keyboard-on-screen and create/select flows need browser review. |
| Company overview (`company-overview`, `dashboard`) | `src/components/pages/CompanyOverview.tsx` | Flexible company banner/actions and existing mobile card/stat layouts retained. | Source updated; summary and ranking details need browser review. |
| Vineyard, land search, planting, clearing, harvest and staff assignment | `src/components/pages/Vineyard.tsx`, `src/components/ui/modals/UImodals/vineyardModal.tsx`, `src/lib/features/activities/ui/modals/*` | Phone cards/actions, named details, result eligibility, wrapped options, mobile Dialog shells and precise land ranges. | Source updated; complete vineyard-to-harvest journey needs browser review. |
| Winery, wine production, vessel assignment and wine detail | `src/components/pages/Winery.tsx`, `src/components/ui/modals/UImodals/wineModal.tsx`, activity dialogs | Responsive production sections/tabs; bounded detail dialog; retained comparison detail in deliberate horizontal scroll; activity option body/actions stay reachable. | Source updated; production and vessel journeys need browser review. |
| Equipment and vessel management | `src/components/pages/Equipment.tsx`, `src/components/ui/market/StorageVesselMarketPanel.tsx` | Wide vessel comparison becomes labeled cards; offer comparison retains sortable/selectable values. | Source updated; full equipment decision journey needs browser review. |
| Sales, grape market, contracts, orders and wine cellar | `src/components/pages/Sales.tsx`, `src/components/pages/sales/*`, `src/components/ui/market/*`, `src/components/ui/modals/activitymodals/SellGrapesModal.tsx` | Phone offer/contract/order cards, accessible sorting, precise market quantities/pricing, expiry and terms; full order comparison retained as explicit local scrolling. | Source updated; buy/sell and contract journeys need browser review. |
| Finance, cash flow, founders, wages, loans and lenders | `src/components/finance/*`, `src/lib/features/loanLender/ui/*` | Wrapping tabs/summaries, labeled records, responsive lender modal and named/precise amount and duration ranges. | Source updated; finance and loan decision journeys need browser review. |
| Staff and activity team assignment | `src/lib/features/staff/ui/*`, activity assignment dialogs | Independent new/existing team pickers, named edit controls, bounded search/assignment dialogs. | With a team selected, opened a new draft and changed its task and icon without opening a second dialog or changing the existing team. Recruitment/assignment still need a populated game. |
| Research | `src/lib/features/researchUpgrade/components/ResearchWorkspace.tsx` | Phone research chains stack; project brief and filters remain discoverable. | Source updated; unlock/prerequisite workflow needs browser review. |
| Weather Center | `src/components/pages/WeatherCenter.tsx` | Phone forecast cards preserve the desktop table's forecast values and explanations. | Source updated; forecast selection and scrolling need browser review. |
| Winepedia and customer reference | `src/components/pages/Winepedia.tsx`, `src/components/pages/winepedia/*`, `src/components/ui/modals/UImodals/winepediaGrapeInfoModal.tsx` | Wrapped tabs, labeled customer rows, explicit scrollable comparisons and bounded grape-details dialog. | Source updated; all reference sections and information triggers need browser review. |
| Achievements | `src/lib/features/achievements/ui/AchievementsPage.tsx` | Responsive cards and accessible actions/details. | Source updated; locked/unlocked states need browser review. |
| Wine Log and history | `src/lib/features/wineLog/ui/*` | Responsive history/statistics and visible year/score detail alongside the chart. | Source updated; filters, record details and empty state need browser review. |
| Highscores and company ranking summaries | `src/lib/features/leaderboards/ui/*` | Wrapping rows and summaries; route remains reachable from company and navigation. | Source updated; filters and ranking contexts need browser review. |
| Profile and Settings | `src/lib/features/user/ui/*` | Responsive wrapping controls, named selection/detail actions and bounded dialogs. | Source updated; save/error/account-switch workflows need browser review. |
| Development Admin | `src/lib/features/admin/` | Not included in mobile parity scope; dev-only and separately inventoried. | Excluded by plan scope. |

## Known limits and validation still required

- Checked keyboard country selection and the resulting start action label, not company creation. Checked mobile grape and cask cards, selection, nested price/relationship help, quantity quotes and desktop sorting with fixture data. Purchase and sale requests in component tests are mocked.
- Integration gate on this candidate: `npm test` passed (105 files, 511 tests); `npm run build` passed (including root, Node and server TypeScript checks); `git diff --check` passed. Vite still reports circular-chunk warnings in existing feature/hook re-exports; the build completed.
- Before release, use a test company on iOS Safari and Android Chrome for account switching, turn advancement, production, buying/selling and loan submission. Check physical keyboard occlusion, safe areas, browser zoom and assistive technology. Do not infer persistence, game balance or full route parity from component tests.
- The Orders comparison intentionally uses a clearly labeled local horizontal scroll in addition to phone cards so detailed customer, relationship and price explanations stay accessible.
- The heatmap's 20px cells remain an overview selection exception; full-size coordinate selectors provide precise touch input.
- Existing Winepedia placeholder sections remain placeholders. No gameplay rule, persistence behavior, company data or offline support was changed.
