/** What sets a version apart in a list: the one learners see, the newest, or nothing. */
export function versionTag(approved: boolean, version: number, newestVersion: number): string {
  if (approved) {
    return " · approved";
  }
  return version === newestVersion ? " · newest" : "";
}
