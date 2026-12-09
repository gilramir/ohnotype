// Fetch's externs: a file from the game's own site, as text, or "" when it
// cannot be had. The page's version (the meta tag `make dist` writes) is
// added to the path, so a new build's files are not taken from the cache.

function text(path, succeed, fail) {
  var meta = document.querySelector('meta[name="version"]');
  var url = meta ? path + "?v=" + encodeURIComponent(meta.content) : path;
  fetch(url)
    .then(function (response) {
      return response.ok ? response.text() : "";
    })
    .then(
      function (body) {
        succeed(body);
      },
      function () {
        succeed("");
      }
    );
}
