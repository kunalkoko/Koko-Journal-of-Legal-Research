import type { Publication } from './journalLogic';

export interface PageSeoConfig {
  title: string;
  description: string;
  canonicalHash: string;
  publication?: Publication | null;
  issn?: string;
}

const SCHOLAR_META_NAMES = [
  'citation_title',
  'citation_author',
  'citation_journal_title',
  'citation_journal_abbrev',
  'citation_publisher',
  'citation_publication_date',
  'citation_volume',
  'citation_issue',
  'citation_firstpage',
  'citation_lastpage',
  'citation_keywords',
  'citation_issn',
  'citation_doi',
  'citation_abstract',
];

function upsertMeta(attr: 'name' | 'property', key: string, content: string): void {
  if (typeof document === 'undefined') return;
  let el = document.head.querySelector(`meta[${attr}="${key}"]`) as HTMLMetaElement | null;
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(attr, key);
    document.head.appendChild(el);
  }
  el.setAttribute('content', content);
}

function clearScholarMeta(): void {
  if (typeof document === 'undefined') return;
  for (const name of SCHOLAR_META_NAMES) {
    document.head.querySelectorAll(`meta[name="${name}"]`).forEach((node) => node.remove());
  }
  const existingLd = document.getElementById('jnlr-article-jsonld');
  if (existingLd) existingLd.remove();
}

/**
 * Updates browser title, meta description, OpenGraph preview, canonical URL,
 * and (when viewing a research paper) academic Highwire/Google Scholar citation
 * metadata and Schema.org ScholarlyArticle JSON-LD without claiming guaranteed indexing.
 */
export function applyPageSeo(config: PageSeoConfig): void {
  if (typeof document === 'undefined') return;

  document.title = config.title;
  upsertMeta('name', 'description', config.description);
  upsertMeta('property', 'og:title', config.title);
  upsertMeta('property', 'og:description', config.description);
  upsertMeta('name', 'twitter:title', config.title);
  upsertMeta('name', 'twitter:description', config.description);

  const baseHref = `${window.location.origin}${window.location.pathname}`;
  const canonicalUrl = `${baseHref}${config.canonicalHash}`;
  let canonical = document.head.querySelector('link[rel="canonical"]') as HTMLLinkElement | null;
  if (!canonical) {
    canonical = document.createElement('link');
    canonical.setAttribute('rel', 'canonical');
    document.head.appendChild(canonical);
  }
  canonical.setAttribute('href', canonicalUrl);
  upsertMeta('property', 'og:url', canonicalUrl);

  clearScholarMeta();

  const pub = config.publication;
  if (!pub) return;

  const appendCitation = (name: string, content: string) => {
    if (!content.trim()) return;
    const el = document.createElement('meta');
    el.setAttribute('name', name);
    el.setAttribute('content', content.trim());
    document.head.appendChild(el);
  };

  appendCitation('citation_title', pub.title);
  for (const author of pub.authors) {
    appendCitation('citation_author', author);
  }
  appendCitation('citation_journal_title', 'JurisNova Law Review');
  appendCitation('citation_journal_abbrev', 'JNLR');
  appendCitation('citation_publisher', 'Koko Legal Publications');
  appendCitation('citation_publication_date', pub.publicationDate);
  if (pub.volume > 0) appendCitation('citation_volume', String(pub.volume));
  if (pub.issueNumber > 0) appendCitation('citation_issue', String(pub.issueNumber));
  if (pub.pageRange && pub.pageRange.includes('-')) {
    const [first, last] = pub.pageRange.split('-').map((s) => s.trim());
    if (first) appendCitation('citation_firstpage', first);
    if (last) appendCitation('citation_lastpage', last);
  }
  if (pub.keywords.length > 0) {
    appendCitation('citation_keywords', pub.keywords.join('; '));
  }
  if (config.issn && config.issn.toLowerCase() !== 'to be assigned') {
    appendCitation('citation_issn', config.issn);
  }
  if (pub.doi) {
    appendCitation('citation_doi', pub.doi);
  }
  appendCitation('citation_abstract', pub.abstract.slice(0, 600));

  const ld = document.createElement('script');
  ld.id = 'jnlr-article-jsonld';
  ld.type = 'application/ld+json';
  ld.textContent = JSON.stringify({
    '@context': 'https://schema.org',
    '@type': 'ScholarlyArticle',
    headline: pub.title,
    abstract: pub.abstract,
    keywords: pub.keywords.join(', '),
    articleSection: pub.category,
    datePublished: pub.publicationDate,
    url: canonicalUrl,
    author: pub.authors.map((name) => ({ '@type': 'Person', name })),
    isPartOf: {
      '@type': 'Periodical',
      name: 'JurisNova Law Review',
      alternateName: 'JNLR',
    },
    publisher: {
      '@type': 'Organization',
      name: 'Koko Legal Publications',
    },
  });
  document.head.appendChild(ld);
}
