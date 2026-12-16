/** 순서가 없는 새 채널은 원래 순서대로 뒤에 붙인다. */
export function applyChannelOrder<T>(items: T[], ids: string[], getId: (item: T) => string): T[] {
  const rank = new Map(ids.map((id, index) => [id, index]));
  return [...items].sort((a, b) => (rank.get(getId(a)) ?? Infinity) - (rank.get(getId(b)) ?? Infinity));
}
