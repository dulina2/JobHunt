export type SafeContentBlock =
  | { kind: 'heading'; text: string }
  | { kind: 'paragraph'; text: string }
  | { kind: 'list'; items: string[] };

/**
 * Parses sanitized HTML or plain-text job descriptions into structured plain-text blocks
 * rendered strictly with Vue text interpolation ({{ }}), avoiding v-html completely.
 */
export function parseSafeDescriptionBlocks(raw: string): SafeContentBlock[] {
  const trimmed = raw.trim();
  if (!trimmed) {
    return [];
  }

  // If plain text (no HTML block tags), split by blank lines or bullet lines
  if (!/<(p|h3|h4|ul|ol|li|br|blockquote)\b/i.test(trimmed)) {
    const paragraphs = trimmed.split(/\n\s*\n/);
    const blocks: SafeContentBlock[] = [];

    for (const chunk of paragraphs) {
      const lines = chunk
        .split('\n')
        .map((line) => line.trim())
        .filter(Boolean);

      if (lines.length === 0) continue;

      if (lines.every((l) => l.startsWith('- ') || l.startsWith('• '))) {
        blocks.push({
          kind: 'list',
          items: lines.map((l) => l.replace(/^[-•]\s+/, '')),
        });
      } else if (lines.length === 1 && lines[0].endsWith(':') && lines[0].length <= 60) {
        blocks.push({ kind: 'heading', text: lines[0].slice(0, -1) });
      } else {
        for (const line of lines) {
          if (line.startsWith('- ') || line.startsWith('• ')) {
            const last = blocks[blocks.length - 1];
            const item = line.replace(/^[-•]\s+/, '');
            if (last && last.kind === 'list') {
              last.items.push(item);
            } else {
              blocks.push({ kind: 'list', items: [item] });
            }
          } else {
            blocks.push({ kind: 'paragraph', text: line });
          }
        }
      }
    }

    return blocks;
  }

  // Parse HTML safely via browser DOMParser (never inserted into document)
  const parser = new DOMParser();
  const doc = parser.parseFromString(trimmed, 'text/html');
  const blocks: SafeContentBlock[] = [];

  for (const node of Array.from(doc.body.childNodes)) {
    const tag = node.nodeName.toLowerCase();
    const text = (node.textContent ?? '').trim();
    if (!text) continue;

    if (tag === 'h1' || tag === 'h2' || tag === 'h3' || tag === 'h4') {
      blocks.push({ kind: 'heading', text });
    } else if (tag === 'ul' || tag === 'ol') {
      const items = Array.from((node as Element).querySelectorAll('li'))
        .map((li) => (li.textContent ?? '').trim())
        .filter(Boolean);
      if (items.length > 0) {
        blocks.push({ kind: 'list', items });
      }
    } else {
      blocks.push({ kind: 'paragraph', text });
    }
  }

  return blocks;
}
