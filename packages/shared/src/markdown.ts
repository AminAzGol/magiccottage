const MEDIA_TOKEN =
  /!\[[^\]]*\]\(media:([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})\)/gi;

export function mediaIdsFromMarkdown(markdown: string): string[] {
  const ids: string[] = [];
  const seen = new Set<string>();
  for (const match of markdown.matchAll(MEDIA_TOKEN)) {
    const id = match[1].toLowerCase();
    if (seen.has(id)) continue;
    seen.add(id);
    ids.push(id);
  }
  return ids;
}

export function markdownMediaEmbed(id: string, alt = ""): string {
  return `![${alt}](media:${id})`;
}
