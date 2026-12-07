// DebugLog's externs: the browser's details, and the clipboard.

// The build's version, which `make dist` writes into the page.
function version() {
  var meta = document.querySelector('meta[name="version"]');
  return meta ? meta.getAttribute("content") : "a development build";
}

function header() {
  var languages = navigator.languages && navigator.languages.length ? navigator.languages.join(", ") : navigator.language || "";
  return [
    "Oh No! Type! debug log",
    "Version: " + version(),
    "When: " + new Date().toISOString(),
    "Page: " + location.href,
    "Browser: " + navigator.userAgent,
    "Languages: " + languages,
    "Window: " + window.innerWidth + "×" + window.innerHeight + " at " + (window.devicePixelRatio || 1) + "×",
    "",
  ].join("\n");
}

// The old way, for a browser without the Clipboard API or a page that is not
// served securely: a text area selected and copied.
function copyBySelection(text) {
  var area = document.createElement("textarea");
  area.value = text;
  area.setAttribute("readonly", "");
  area.style.position = "fixed";
  area.style.opacity = "0";
  document.body.appendChild(area);
  area.select();
  var done = false;
  try {
    done = document.execCommand("copy");
  } catch (e) {
    done = false;
  }
  document.body.removeChild(area);
  return done;
}

function copy(log, succeed, fail) {
  var text = header() + log;
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(text).then(
      function () {
        succeed(true);
      },
      function () {
        succeed(copyBySelection(text));
      }
    );
  } else {
    succeed(copyBySelection(text));
  }
}

function save(log, succeed, fail) {
  var text = header() + log;
  var url = URL.createObjectURL(new Blob([text], { type: "text/plain;charset=utf-8" }));
  var link = document.createElement("a");
  link.href = url;
  link.download = "ohnotype-debug-" + new Date().toISOString().replace(/[:.]/g, "-") + ".txt";
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(function () {
    URL.revokeObjectURL(url);
  }, 1000);
  succeed({});
}
