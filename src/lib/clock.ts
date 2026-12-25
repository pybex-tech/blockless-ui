let offset = 0;

/** The time the app works with. The mock moves it into a working day. With the real backend it is just the time. */
export function now(): Date {
  return new Date(Date.now() + offset);
}

export function setClockOffset(milliseconds: number) {
  offset = milliseconds;
}
