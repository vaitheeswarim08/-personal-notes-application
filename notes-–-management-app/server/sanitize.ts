export function sanitizeNoteHtml(rawHtml: string): string {
  if (!rawHtml || typeof rawHtml !== 'string') {
    return '';
  }

  let cleaned = rawHtml
    // Remove dangerous executable or embedded tags entirely
    .replace(/<\s*(script|iframe|object|embed|style|link|meta|base|form)[^>]*>[\s\S]*?<\/\s*\1\s*>/gi, '')
    .replace(/<\s*(script|iframe|object|embed|style|link|meta|base|form)[^>]*\/?>/gi, '')
    // Remove inline event handlers such as onclick= or onerror=
    .replace(/\s+on[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, '');

  // Sanitize href URLs
  cleaned = cleaned.replace(
    /(\shref\s*=\s*)(["'])(.*?)\2/gi,
    (_match, prefix: string, quote: string, url: string) => {
      const trimmed = url.trim();
      if (/^(https?:\/\/|mailto:|\/|#)/i.test(trimmed)) {
        return `${prefix}${quote}${trimmed}${quote}`;
      }
      return `${prefix}${quote}#${quote}`;
    }
  );

  // Sanitize img src URLs (allow http/https or safe base64 image data URIs)
  cleaned = cleaned.replace(
    /(\ssrc\s*=\s*)(["'])(.*?)\2/gi,
    (_match, prefix: string, quote: string, url: string) => {
      const trimmed = url.trim();
      if (
        /^https?:\/\//i.test(trimmed) ||
        /^data:image\/(png|jpeg|jpg|gif|webp);base64,[A-Za-z0-9+/=]+$/i.test(trimmed)
      ) {
        return `${prefix}${quote}${trimmed}${quote}`;
      }
      return `${prefix}${quote}${quote}`;
    }
  );

  return cleaned;
}

export function htmlToPlainText(html: string): string {
  if (!html || typeof html !== 'string') {
    return '';
  }
  return html
    .replace(/<\/(p|div|h1|h2|h3|h4|li|blockquote|br)>/gi, ' ')
    .replace(/<br\s*\/?>/gi, ' ')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/\s+/g, ' ')
    .trim();
}

export function isValidHexColor(color: string): boolean {
  return typeof color === 'string' && /^#[0-9A-Fa-f]{6}$/.test(color.trim());
}

export function normalizeTags(input: unknown): string[] {
  if (!Array.isArray(input)) {
    return [];
  }
  const seen = new Set<string>();
  const result: string[] = [];
  for (const item of input) {
    if (typeof item !== 'string') continue;
    const tag = item.trim().replace(/^#+/, '').toLowerCase().slice(0, 32);
    if (tag && !seen.has(tag)) {
      seen.add(tag);
      result.push(tag);
    }
    if (result.length >= 20) break;
  }
  return result;
}
