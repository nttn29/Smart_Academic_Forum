const LINKS_HEADER = 'Liên kết tham khảo:';

export function normalizeExternalUrl(rawUrl) {
  const trimmed = String(rawUrl || '').trim();
  if (!trimmed) return null;
  const candidate = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  try {
    const parsed = new URL(candidate);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return null;
    if (!parsed.hostname || !parsed.hostname.includes('.')) return null;
    return parsed.href;
  } catch {
    return null;
  }
}

export function getUrlHost(url) {
  try {
    return new URL(url).hostname.replace(/^www\./i, '');
  } catch {
    return url;
  }
}

export function appendLinksToContent(content, links = []) {
  const cleanBody = String(content || '').trim();
  const validLinks = (Array.isArray(links) ? links : [])
    .map((item) => {
      const url = normalizeExternalUrl(item?.url);
      if (!url) return null;
      const label = String(item?.label || '').trim();
      return { label, url };
    })
    .filter(Boolean);

  if (validLinks.length === 0) return cleanBody;

  const lines = validLinks.map((item) =>
    item.label ? `- ${item.label}: ${item.url}` : `- ${item.url}`
  );
  return `${cleanBody}\n\n${LINKS_HEADER}\n${lines.join('\n')}`;
}

export function extractPostLinks(content) {
  const raw = String(content || '');
  const markerPattern = new RegExp(`(?:\\r?\\n){1,2}${LINKS_HEADER}\\r?\\n([\\s\\S]+)$`);
  const match = raw.match(markerPattern);
  if (!match) {
    return { bodyText: raw, links: [] };
  }

  const blockLines = match[1]
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);

  const links = [];
  for (const line of blockLines) {
    const cleaned = line.replace(/^[-•*]\s*/, '');
    const labeled = cleaned.match(/^(.*?):\s*(https?:\/\/\S+)$/i);
    if (labeled) {
      const url = normalizeExternalUrl(labeled[2]);
      if (url) {
        links.push({ label: labeled[1].trim() || getUrlHost(url), url, host: getUrlHost(url) });
        continue;
      }
    }
    const bare = cleaned.match(/^(https?:\/\/\S+)$/i);
    if (bare) {
      const url = normalizeExternalUrl(bare[1]);
      if (url) {
        links.push({ label: getUrlHost(url), url, host: getUrlHost(url) });
        continue;
      }
    }
    return { bodyText: raw, links: [] };
  }

  if (links.length === 0) {
    return { bodyText: raw, links: [] };
  }

  const bodyText = raw.slice(0, match.index).trimEnd();
  return { bodyText, links };
}
