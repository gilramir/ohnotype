// Storage's externs: localStorage, where a page that cannot store keeps
// nothing rather than failing.

function get(key, succeed, fail) {
  var value = null;
  try {
    value = window.localStorage.getItem(key);
  } catch (e) {
    // no storage: nothing kept
  }
  succeed(value === null ? "" : value);
}

function set(key, value, succeed, fail) {
  try {
    window.localStorage.setItem(key, value);
  } catch (e) {
    // no storage, or full: nothing kept
  }
  succeed({});
}
