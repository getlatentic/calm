const RELOAD_FLAG = "lpcg:stale-bundle-reloaded";
const ENTRY_SCRIPT = /\/assets\/index-[\w-]+\.js/;
const CHUNK_LOAD_MESSAGE =
  /Failed to fetch dynamically imported module|error loading dynamically imported module|Importing a module script failed/;
const BUILD_CHECK_TIMEOUT_MS = 5000;

function isChunkLoadError(error: unknown): boolean {
  return error instanceof Error && CHUNK_LOAD_MESSAGE.test(error.message);
}

function loadedEntryScript(): string | undefined {
  const sources = Array.from(
    document.querySelectorAll("script[src]"),
    (script) => ENTRY_SCRIPT.exec(script.getAttribute("src") ?? "")?.[0],
  );
  return sources.find((source) => source !== undefined);
}

async function newerBuildExists(): Promise<boolean> {
  const loaded = loadedEntryScript();
  if (!loaded) {
    return false;
  }
  try {
    const response = await fetch("/index.html", {
      cache: "no-store",
      signal: AbortSignal.timeout(BUILD_CHECK_TIMEOUT_MS),
    });
    if (!response.ok) {
      return false;
    }
    const published = ENTRY_SCRIPT.exec(await response.text())?.[0];
    return published !== undefined && published !== loaded;
  } catch {
    return false;
  }
}

function reloadOnce(): boolean {
  try {
    if (sessionStorage.getItem(RELOAD_FLAG)) {
      return false;
    }
    sessionStorage.setItem(RELOAD_FLAG, "1");
  } catch {
    return false;
  }
  window.location.reload();
  return true;
}

export async function reloadIfStale(error: unknown): Promise<void> {
  const stale = isChunkLoadError(error) || (error instanceof TypeError && (await newerBuildExists()));
  if (stale) {
    reloadOnce();
  }
}
