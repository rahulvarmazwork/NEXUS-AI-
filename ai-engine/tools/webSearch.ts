export interface WebSearchResult {
  title: string;
  url: string;
  snippet: string;
  domain: string;
}

export interface WebSearchResponse {
  query: string;
  results: WebSearchResult[];
  searchedAt: string;
  engine: 'duckduckgo-html';
}

function decodeHtmlEntities(raw: string): string {
  return raw
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&nbsp;/g, ' ')
    .replace(/&#x([0-9a-fA-F]+);/g, (_m, hex) => String.fromCharCode(parseInt(hex, 16)))
    .replace(/&#(\d+);/g, (_m, dec) => String.fromCharCode(Number(dec)));
}

function stripTags(raw: string): string {
  return decodeHtmlEntities(raw.replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim();
}

function unwrapSearchUrl(rawHref: string): string | null {
  const decoded = decodeHtmlEntities(rawHref.trim());
  try {
    // DuckDuckGo wraps organic results as //duckduckgo.com/l/?uddg=<encoded_url>&rut=...
    const normalized = decoded.startsWith('//') ? `https:${decoded}` : decoded;
    const parsed = new URL(normalized);
    if (parsed.hostname.includes('duckduckgo.com') && parsed.pathname.startsWith('/l/')) {
      const target = parsed.searchParams.get('uddg');
      if (target) {
        const targetUrl = new URL(target);
        if (targetUrl.protocol === 'https:' || targetUrl.protocol === 'http:') {
          return targetUrl.toString();
        }
      }
      return null;
    }
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}

export function shouldRunWebSearch(
  prompt: string,
  agentMode: string,
  hasUploadedDocs: boolean
): boolean {
  const explicitWebRequest =
    /\b(search (?:the )?web|web search|online|google|look up|official\s+(?:[a-z0-9\-]+\s+){0,6}(?:url|link|website|portal|site|page)|latest|current(?:ly)?|today|recent(?:ly)?|news|update(?:d|s)?|new rule|amended|notification|circular|corrigendum|open tenders?|live tenders?|2025|2026|2027)\b/i.test(
      prompt
    );

  if (agentMode === 'research') return true;

  // Do not run web search if the user is asking strictly about an uploaded PDF
  // unless they also explicitly ask to look something up online.
  const strictlyAboutDoc =
    hasUploadedDocs &&
    /\b(this pdf|the pdf|uploaded pdf|this document|the document|this tender|above document|in the pdf|page\s+\d+|p\.\s*\d+)\b/i.test(
      prompt
    ) &&
    !/\b(search (?:the )?web|web search|online|google|look up)\b/i.test(prompt);

  if (strictlyAboutDoc) return false;
  return explicitWebRequest;
}

const SEARCH_STOPWORDS = new Set([
  'a', 'an', 'the', 'is', 'are', 'was', 'were', 'be', 'been', 'being',
  'what', 'which', 'who', 'whom', 'whose', 'where', 'when', 'why', 'how',
  'tell', 'me', 'give', 'show', 'find', 'get', 'list', 'share', 'provide',
  'can', 'could', 'would', 'should', 'will', 'please', 'you', 'your', 'i',
  'my', 'its', 'their', 'this', 'that', 'these', 'those', 'and', 'or', 'for',
  'with', 'about', 'from', 'into', 'onto', 'of', 'in', 'on', 'at', 'to', 'by',
  'real', 'source', 'sources', 'link', 'links', 'url', 'urls', 'exact',
  'search', 'web', 'online', 'google', 'look', 'up', 'also', 'need', 'want',
]);

export function buildSearchQuery(prompt: string): string {
  const cleaned = prompt
    .replace(/\b(give me|tell me|show me|can you|could you|with (?:real )?source links?|with (?:real )?links?|include (?:real )?links?|search (?:the )?web(?: for)?|search online(?: for)?|look up)\b/gi, ' ')
    .replace(/['’]s\b/g, '')
    .replace(/[^a-zA-Z0-9.\-&\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  const words = cleaned.split(' ').filter(Boolean);
  const meaningful = words.filter((w) => !SEARCH_STOPWORDS.has(w.toLowerCase()) && w.length > 1);
  const chosen = (meaningful.length >= 2 ? meaningful : words).slice(0, 6);
  return chosen.join(' ').trim().slice(0, 120);
}

async function fetchDuckDuckGoHtml(query: string): Promise<{ html: string; status: number; challenged: boolean }> {
  const endpoint = `https://html.duckduckgo.com/html/?q=${encodeURIComponent(query)}`;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 8000);

  try {
    const resp = await fetch(endpoint, {
      method: 'GET',
      signal: controller.signal,
      headers: {
        'User-Agent':
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
        Accept: 'text/html,application/xhtml+xml',
      },
    });
    if (resp.status >= 400) {
      throw new Error(`Web search provider returned HTTP ${resp.status}.`);
    }
    const html = await resp.text();
    const challenged = resp.status === 202 || /anomaly-modal|anomaly\.js|challenge-form/i.test(html);
    return { html, status: resp.status, challenged };
  } catch (err) {
    if ((err as { name?: string })?.name === 'AbortError') {
      throw new Error('Web search timed out after 8 seconds. Please retry.');
    }
    throw new Error(
      err instanceof Error ? err.message : 'Unable to reach live web search service.'
    );
  } finally {
    clearTimeout(timer);
  }
}

function parseDuckDuckGoResults(html: string, maxResults: number): WebSearchResult[] {
  const results: WebSearchResult[] = [];
  const seenUrls = new Set<string>();

  // Split HTML into individual organic result blocks (handles multi-class wrappers like
  // `<div class="links_main links_deep result__body">`)
  const blockSplit = html.split(/<div[^>]+class="[^"]*\bresult__body\b[^"]*"[^>]*>/i).slice(1);
  const linkRegex = /class="result__a"[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/i;
  const snippetRegex = /class="result__snippet"[^>]*>([\s\S]*?)<\/(?:a|div)>/i;

  for (const block of blockSplit) {
    if (results.length >= maxResults) break;
    const lm = block.match(linkRegex);
    if (!lm) continue;
    const url = unwrapSearchUrl(lm[1]);
    if (!url || seenUrls.has(url)) continue;
    const title = stripTags(lm[2]);
    if (!title) continue;
    const sm = block.match(snippetRegex);
    const snippet = sm ? stripTags(sm[1]) : '';
    let domain = '';
    try {
      domain = new URL(url).hostname.replace(/^www\./, '');
    } catch {
      domain = url;
    }
    seenUrls.add(url);
    results.push({ title, url, snippet, domain });
  }

  // Secondary direct anchor scan if DuckDuckGo changes wrapper markup
  if (results.length === 0) {
    const directRegex = /class="result__a"[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/gi;
    let dm: RegExpExecArray | null;
    while ((dm = directRegex.exec(html)) !== null && results.length < maxResults) {
      const url = unwrapSearchUrl(dm[1]);
      if (!url || seenUrls.has(url)) continue;
      const title = stripTags(dm[2]);
      if (!title) continue;
      let domain = '';
      try {
        domain = new URL(url).hostname.replace(/^www\./, '');
      } catch {
        domain = url;
      }
      seenUrls.add(url);
      results.push({ title, url, snippet: '', domain });
    }
  }

  return results;
}

export async function searchWebFree(rawQuery: string, maxResults = 6): Promise<WebSearchResponse> {
  const query = buildSearchQuery(rawQuery) || rawQuery.trim().slice(0, 120);
  if (!query) {
    throw new Error('Cannot perform web search with an empty query.');
  }

  let effectiveQuery = query;
  let attempt = await fetchDuckDuckGoHtml(effectiveQuery);

  // DuckDuckGo HTML sometimes returns HTTP 202 (bot challenge) for long queries;
  // retry once with a shorter 4-keyword query before surfacing a real error.
  if (attempt.challenged) {
    const shorter = effectiveQuery.split(/\s+/).slice(0, 4).join(' ');
    if (shorter && shorter !== effectiveQuery) {
      effectiveQuery = shorter;
      attempt = await fetchDuckDuckGoHtml(effectiveQuery);
    }
  }

  if (attempt.challenged) {
    throw new Error(
      `Web search provider temporarily rate-limited this query (HTTP ${attempt.status}). Please retry with fewer keywords.`
    );
  }

  const results = parseDuckDuckGoResults(attempt.html, maxResults);

  return {
    query: effectiveQuery,
    results,
    searchedAt: new Date().toISOString(),
    engine: 'duckduckgo-html',
  };
}

export function formatSearchContextForPrompt(searchRes: WebSearchResponse): string {
  if (searchRes.results.length === 0) {
    return `[Live Web Search — Query: "${searchRes.query}" | Checked: ${searchRes.searchedAt} | Results: 0]\nNo web search results were returned. STRICT RULE: Do NOT write ANY URLs, links, domains, dates, or current facts from memory. Only state clearly that live web search returned no results and suggest trying simpler keywords.`;
  }

  const lines = searchRes.results.map(
    (r, idx) =>
      `[${idx + 1}] ${r.title}\nURL: ${r.url}\nDomain: ${r.domain}${r.snippet ? `\nSnippet: ${r.snippet}` : ''}`
  );

  return [
    `[Live Web Search Results — Query: "${searchRes.query}" | Checked: ${searchRes.searchedAt} | Source count: ${searchRes.results.length}]`,
    `RULE: Base current claims on these real results ONLY. Cite real source links using exact URLs from below (Markdown links like [Title](URL)). NEVER invent or add any URL not listed here. If details are missing from these snippets, clearly say what is missing.`,
    '',
    ...lines,
  ].join('\n');
}
