const origin = 'https://saln.bettergov.ph';
const image = `${origin}/saln-tracker-ph.png`;
const imageAlt = 'SALN Tracker PH — Public officials and their SALNs. saln.bettergov.ph · BetterGov.ph';

export const salnExplorerHeading = 'SALN Explorer - browse declared assets and net worth';

type Preview = {
  path: '/' | '/about' | '/resources' | `/official/${string}`;
  search?: string;
};

export function pageMeta(title: string, description: string, preview?: Preview) {
  const tags = [{ title }, { name: 'description', content: description }];
  if (!preview) return tags;

  // Only the reviewed view belongs in shared links. Never copy the request URL.
  const reviewed = new URLSearchParams(preview.search).get('view') === 'reviewed';
  const url = origin + preview.path + (reviewed ? '?view=reviewed' : '');
  return [
    ...tags,
    { property: 'og:title', content: title },
    { property: 'og:description', content: description },
    { property: 'og:type', content: preview.path.startsWith('/official/') ? 'profile' : 'website' },
    { property: 'og:url', content: url },
    { property: 'og:site_name', content: 'SALN Tracker PH' },
    { property: 'og:image', content: image },
    { property: 'og:image:type', content: 'image/png' },
    { property: 'og:image:width', content: '1200' },
    { property: 'og:image:height', content: '630' },
    { property: 'og:image:alt', content: imageAlt },
    { name: 'twitter:card', content: 'summary_large_image' },
    { name: 'twitter:title', content: title },
    { name: 'twitter:description', content: description },
    { name: 'twitter:image', content: image },
    { name: 'twitter:image:alt', content: imageAlt },
  ];
}
