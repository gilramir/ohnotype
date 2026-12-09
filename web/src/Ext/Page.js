// Page's externs: scrolling an element into view, and the build's version.

function reveal(id, succeed, fail) {
  // after the next frame, when the element the view asked for is drawn
  window.requestAnimationFrame(function () {
    var element = document.getElementById(id);
    if (!element) return;
    var rect = element.getBoundingClientRect();
    var margin = 16;
    var height = window.innerHeight;
    var by = 0;
    if (rect.bottom > height - margin) by = Math.min(rect.top - margin, rect.bottom - height + margin);
    else if (rect.top < margin) by = rect.top - margin;
    if (by === 0) return;
    var calm = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    window.scrollBy({ top: by, behavior: calm ? "auto" : "smooth" });
  });
  succeed({});
}

function version(succeed, fail) {
  var meta = document.querySelector('meta[name="version"]');
  succeed(meta ? meta.content : "");
}
