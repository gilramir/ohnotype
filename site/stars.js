// The stars behind the game: a slow flight through a field of them, drawn on
// a canvas behind the page. Each star has a place in 3D, comes slowly towards
// the player, and is drawn where it would be seen from the middle of the
// window, larger and brighter as it nears; one that passes is sent back to
// the far end. The canvas follows the window's size, at the screen's own
// resolution. For a player whose system asks for less motion, the stars are
// drawn once and stay still.

(function () {
  var canvas = document.createElement("canvas");
  canvas.className = "stars";
  canvas.setAttribute("aria-hidden", "true");
  document.body.prepend(canvas);
  var c = canvas.getContext("2d");

  var DEPTH = 1000; // the farthest a star is
  var SPEED = 22; // how far stars come in a second, of DEPTH
  var stars = [];
  var width = 0;
  var height = 0;
  var scale = 1;

  function star(anywhere) {
    return {
      x: (Math.random() * 2 - 1) * 1.4,
      y: (Math.random() * 2 - 1) * 1.4,
      z: anywhere ? Math.random() * DEPTH : DEPTH,
      tint: Math.random() < 0.15 ? "255, 214, 170" : Math.random() < 0.2 ? "180, 210, 255" : "255, 255, 255",
    };
  }

  function resize() {
    scale = window.devicePixelRatio || 1;
    width = window.innerWidth;
    height = window.innerHeight;
    canvas.width = Math.round(width * scale);
    canvas.height = Math.round(height * scale);
    // as many stars as the window has room for, within reason
    var wanted = Math.min(900, Math.round((width * height) / 2600));
    while (stars.length < wanted) stars.push(star(true));
    stars.length = wanted;
  }

  function draw() {
    c.setTransform(scale, 0, 0, scale, 0, 0);
    c.clearRect(0, 0, width, height);
    var half = Math.max(width, height) / 2;
    for (var i = 0; i < stars.length; i++) {
      var s = stars[i];
      var near = 1 - s.z / DEPTH; // 0 far away, 1 here
      var sx = width / 2 + (s.x / (s.z / DEPTH + 0.05)) * half * 0.18;
      var sy = height / 2 + (s.y / (s.z / DEPTH + 0.05)) * half * 0.18;
      if (sx < -4 || sx > width + 4 || sy < -4 || sy > height + 4) {
        stars[i] = star(false);
        continue;
      }
      c.fillStyle = "rgba(" + s.tint + ", " + (0.15 + near * 0.85).toFixed(2) + ")";
      var r = 0.3 + near * near * 1.6;
      c.beginPath();
      c.arc(sx, sy, r, 0, Math.PI * 2);
      c.fill();
    }
  }

  var still = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var last = null;

  function frame(time) {
    var dt = last === null ? 0 : Math.min(0.1, (time - last) / 1000);
    last = time;
    for (var i = 0; i < stars.length; i++) {
      stars[i].z -= SPEED * dt;
      if (stars[i].z <= 1) stars[i] = star(false);
    }
    draw();
    requestAnimationFrame(frame);
  }

  window.addEventListener("resize", function () {
    resize();
    if (still) draw();
  });
  resize();
  if (still) {
    draw();
  } else {
    requestAnimationFrame(frame);
  }
})();
