# What the game would like from Geng

Things found while building Oh No! Type! that belong in Geng or its browser
package rather than here. Geng is being changed elsewhere for now (December
2026), so these wait; ohnotype works around each one meanwhile.

## The browser package

1. **SVG.** `VirtualDom` has namespaced nodes and attributes (`nodeNS`,
   `attributeNS`), but `Html` keeps its node constructor private, so no other
   package can make SVG elements. `Svg` and `Svg.Attributes` modules would let
   the game draw shields as arcs and lasers as lines, scaled by a `viewBox`.
   *Meanwhile:* HTML elements, SVG image files, CSS rotations and `cqw` units.

2. **HTTP.** A task over `fetch` for text and JSON, so `locales/*.json` can be
   loaded when the page needs them. *Meanwhile:* `tools/embed-locales.py`
   builds every language into `game.js`, and a new translation means a
   rebuild.

3. **Document key events.** `Browser.Events.onKeyDown` cannot call
   `preventDefault` (`Html.Events` has `preventDefaultOn` for elements, but not
   for the document), and a decoder cannot call a method such as
   `getModifierState("AltGraph")`. *Meanwhile:* `web/Keys`, an extern of our
   own, which also drops held keys' repeats.

4. **Data for `init`.** `Browser.element` has no flags, so nothing from the
   page (saved settings, `navigator.language`) reaches `init`; an `init` task
   would do as well. *Meanwhile:* a command at start, once there is storage.

## The language and tools

5. **Negative number patterns.** `-1 ->` and `(-1) ->` are both refused
   ("not possible … at this time"). *Meanwhile:* `if`.

6. **`geng fmt` and grouping.** It sorts `exposing` lists alphabetically,
   which undoes their grouping by the `@docs` lines, and it drops the blank
   lines between comment-headed groups in a list literal, so the vocabulary
   files lose their spacing by topic.

7. **The `target` message.** A browser package that writes `target = ["js"]`
   is refused because "its externs serve js and wasm", though it has only
   JavaScript externs. Presumably wasm runs the JavaScript externs; the
   message could say so.

8. **A dependency that does not parse** says only "does not parse" unless
   `GENG_DEP_ERRORS=1` is set.

9. **Refinement errors in a path package.** A refinement the checker cannot
   prove in `core/`, a package taken by path from the same repository, is
   reported as "in … a dependency, and this project cannot fix it. Its
   author can". Here the author is this project: `geng report proofs` already
   counts such packages as our own code, and `geng make` could say the same.

10. **A refined record matched out of a variant loses its rule.** The guide
    says that when a variant's argument is a refined alias, "every match
    knows it of what it binds", but `InPlay round` (with `type alias Round`
    refined and `type Screen = … | InPlay Round`) is not known to keep
    `Round`'s rule, nor is the `choice` of `Started { choice, seed }`.
    Reading the same `Round` passed as an argument is proved. *Meanwhile:*
    `game/src/Main.geng` does what needs the rule in functions that take a
    `Round` or `Choice` (`startRound`, `withGame`, `again`).

11. **`Array.isEmpty` is not a fact.** `if Array.isEmpty us then … else
    { units = us }` does not show `Array.length us > 0`. *Meanwhile:*
    `Array.length us == 0`.

12. **A top-level value's length, from another module.** A test calling
    `Lesson.words layout Courses.english 5` cannot be proved, though
    `Courses.english.lessons` is a literal. *Meanwhile:* the tests ask
    through helpers that test the index (`wordsAt`, `drillsAt`).

13. **A license for a package that is not published.** `geng.toml` must
    have `license`, and it must be an OSI-approved SPDX identifier, so a
    private application's packages cannot say they are proprietary
    (`UNLICENSED` is refused, and so is leaving it out). *Done:* Geng takes
    `UNLICENSED` for a build and refuses it at publishing. Oh No! Type! is
    under ISC again (`LICENSE`), so this no longer bites here.
