// Keys' externs: the document's keydowns as the game reads them. See
// Keys.geng for why this does not go through Browser.Events.

// The keys that type something, whose browser default (scrolling, find as
// you type, going back) must not happen while the game reads them.
var TYPING =
  /^(Key[A-Z]|Digit[0-9]|Space|Backquote|Minus|Equal|BracketLeft|BracketRight|Backslash|Semicolon|Quote|Comma|Period|Slash|IntlBackslash|IntlRo|IntlYen|Backspace)$/;

function onKeyDown(tagger, source, succeed, fail) {
  function handle(e) {
    var target = e.target;
    if (target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.tagName === "SELECT")) {
      // the field keeps its keys; Enter and Escape still answer it
      if (e.isComposing || (e.code !== "Enter" && e.code !== "NumpadEnter" && e.code !== "Escape")) {
        return;
      }
    }
    var altGraph = typeof e.getModifierState === "function" && e.getModifierState("AltGraph");
    var chord = !altGraph && (e.ctrlKey || e.altKey || e.metaKey);
    if (TYPING.test(e.code) && !chord) {
      e.preventDefault();
    }
    if (e.repeat) {
      return;
    }
    source.emit(tagger(e.code, e.key, e.shiftKey, altGraph, e.ctrlKey, e.altKey, e.metaKey));
  }
  // a list, once chosen from, gives the keys back to the game
  function chosen(e) {
    if (e.target && e.target.tagName === "SELECT") {
      e.target.blur();
    }
  }
  document.addEventListener("keydown", handle);
  document.addEventListener("change", chosen);
  succeed({
    stop: function () {
      document.removeEventListener("keydown", handle);
      document.removeEventListener("change", chosen);
    },
  });
}

function onBlur(msg, source, succeed, fail) {
  function handle() {
    source.emit(msg);
  }
  window.addEventListener("blur", handle);
  succeed({
    stop: function () {
      window.removeEventListener("blur", handle);
    },
  });
}

function remove(handle, succeed, fail) {
  handle.stop();
  succeed({});
}

function focus(id, succeed, fail) {
  // after the next frame, when the element the view asked for is drawn
  window.requestAnimationFrame(function () {
    var element = document.getElementById(id);
    if (element) {
      element.focus();
    }
  });
  succeed({});
}
