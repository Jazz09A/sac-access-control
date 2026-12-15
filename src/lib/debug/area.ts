// Debug helpers for overriding the user's area during development.
// The value is stored in localStorage under the key "debug_area".

export function getDebugArea(): string | null {
  if (typeof window === "undefined") return null;
  return window.localStorage.getItem("debug_area");
}

export function setDebugArea(area: string): void {
  if (typeof window !== "undefined") {
    window.localStorage.setItem("debug_area", area);
  }
}

export function clearDebugArea(): void {
  if (typeof window !== "undefined") {
    window.localStorage.removeItem("debug_area");
  }
}
