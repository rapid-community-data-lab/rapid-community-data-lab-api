export function fileSize(contentSize: unknown, heldSize?: number) {
  const stated = Array.isArray(contentSize) ? contentSize[0] : contentSize;
  if (typeof stated === 'bigint') return stated;
  const candidates = [Number(stated ?? Number.NaN), Number(heldSize ?? Number.NaN), Number.parseInt(String(stated), 10)];
  const size = candidates.find((candidate) => Number.isFinite(candidate)) ?? 0;
  return BigInt(Math.max(0, Math.trunc(size)));
}
