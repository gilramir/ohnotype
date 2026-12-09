// Keys' externs: what Browser.Events cannot do for the game. The keydowns
// themselves are Browser.Events.preventDefaultOn (Keys.geng).

// A list, once chosen from, gives the keys back to the game.
function releaseLists(succeed, fail) {
  function chosen(e) {
    if (e.target && e.target.tagName === "SELECT") {
      e.target.blur();
    }
  }
  document.addEventListener("change", chosen);
  succeed({
    stop: function () {
      document.removeEventListener("change", chosen);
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
