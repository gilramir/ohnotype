// Locale's externs: the browser's languages.

function preferred(succeed, fail) {
  var languages = navigator.languages && navigator.languages.length ? navigator.languages : [navigator.language || "en"];
  succeed(Array.prototype.slice.call(languages));
}
