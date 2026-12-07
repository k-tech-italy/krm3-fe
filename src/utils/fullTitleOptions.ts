/** A select option labelled with an item's full title ("Parent:Child"). */
export interface FullTitleOption {
  value: number;
  label: string;
}

interface TreeItem {
  id: number;
  title: string;
  fullTitle?: string;
  // the API sends the parent's id; nested serializers may send the parent itself
  parent?: unknown;
}

function parentId(item: TreeItem): number | undefined {
  const parent = item.parent;
  if (typeof parent === "number") return parent;
  if (parent && typeof parent === "object" && "id" in parent) return Number(parent.id);
  return undefined;
}

/**
 * Flat options for the items of a tree (expense categories, payment types), labelled with their full title
 * and ordered so that each child follows its parent and siblings are sorted by title.
 * Without `fullTitle` the label is built from the parents in `items`; a missing parent makes its children roots.
 */
export function fullTitleOptions(items: TreeItem[]): FullTitleOption[] {
  const byId = new Map(items.map((item) => [item.id, item]));

  function path(item: TreeItem): string[] {
    const titles: string[] = [];
    const seen = new Set<number>();
    for (let node: TreeItem | undefined = item; node && !seen.has(node.id); ) {
      seen.add(node.id);
      titles.unshift(node.title);
      const pid = parentId(node);
      node = pid === undefined ? undefined : byId.get(pid);
    }
    return titles;
  }

  return items
    .map((item) => ({ item, path: path(item) }))
    .sort((a, b) => {
      const length = Math.min(a.path.length, b.path.length);
      for (let i = 0; i < length; i++) {
        const cmp = a.path[i].localeCompare(b.path[i]);
        if (cmp !== 0) return cmp;
      }
      return a.path.length - b.path.length;
    })
    .map(({ item, path }) => ({ value: item.id, label: item.fullTitle ?? path.join(":") }));
}
