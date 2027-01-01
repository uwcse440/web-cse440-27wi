/**
 * The UW classroom directory page for a room (e.g., "BAG 108").
 */
export const roomLink = (room: string): string =>
  `https://www.washington.edu/classroom/${room.replace(/ /g, "+")}`;
