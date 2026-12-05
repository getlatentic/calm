/** "Revision note 2 of 5", or null when the packet has no place in a queue. */
export function revisionNoteLabel(packetPosition: null | number, queueLength: number): null | string {
  return packetPosition === null ? null : `Revision note ${packetPosition} of ${queueLength}`;
}

/** The intro screen also hides the label for an empty queue. */
export function introRevisionNoteLabel(packetPosition: null | number, queueLength: number): null | string {
  return queueLength > 0 ? revisionNoteLabel(packetPosition, queueLength) : null;
}

/** "2/5" for the narrow rail, or null when the packet has no place in a queue. */
export function railPositionLabel(packetPosition: null | number, queueLength: number): null | string {
  return packetPosition === null ? null : `${packetPosition}/${queueLength}`;
}
