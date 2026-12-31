// Browsers keep the files of a page for some minutes. Right after an update, old and new files can
// get mixed, and then the page doesn't start. This script notices that, loads every file again
// and restarts the page once. It is not a module and imports nothing, so it runs even when app.js can't.
window.addEventListener("load", async () => {
  const key = "nexthalt-repaired";
  if (window.hasStarted) {   // the last line of app.js sets this
    sessionStorage.removeItem(key);
    return;
  }

  if (sessionStorage.getItem(key)) {   // it didn't help, so no endless restarting
    document.querySelector("#city-region").textContent = "The page could not start. Try again in a few minutes.";
    return;
  }
  sessionStorage.setItem(key, "yes");

  // The browser has a list of everything it loaded. "reload" means: ask the website, not your own copy.
  const loaded = performance.getEntriesByType("resource").map((file) => file.name);
  const own = loaded.filter((address) => address.startsWith(location.origin) && /\.(js|css)$/.test(address));
  await Promise.allSettled([location.href, ...own].map((address) => fetch(address, { cache: "reload" })));
  location.reload();
});
