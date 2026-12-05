export const DEFAULT_HIERARCHY_DEPTH = 0.25;

// Paths include the scene root at index 0; normalization starts at the object.
// Use the deepest node at or below the requested fraction, so every path with
// multiple levels reaches its leaf at 100%, regardless of its length.
export function normalizedAncestorId(path, depth, startIndex = 1) {
  const last = path.length - 1;
  const first = Math.min(startIndex, last);
  const fraction = Math.max(0, Math.min(1, depth));
  return path[first + Math.floor(fraction * (last - first))];
}
