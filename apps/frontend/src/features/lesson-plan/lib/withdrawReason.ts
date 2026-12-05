/** The fewest characters a reason for taking an approval back may have. */
export const MIN_REASON = 3;

/** The reason as it is kept: without surrounding blanks. */
export const reasonTextOf = (reason: string): string => reason.trim();

export const reasonIsTooShort = (reason: string): boolean => reasonTextOf(reason).length < MIN_REASON;
