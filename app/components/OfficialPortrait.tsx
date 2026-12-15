import { officialPortraits } from '../design/official-portraits';

export function OfficialPortrait({ slug, name, withCredit = false }: { slug: string; name: string; withCredit?: boolean }) {
  const portrait = Object.hasOwn(officialPortraits, slug) ? officialPortraits[slug] : undefined;
  const initials = name.trim().split(/\s+/).slice(0, 2).map(part => part[0]).join('').toLocaleUpperCase('en-PH');

  const image = <span className="official-portrait" aria-hidden={!portrait || !withCredit ? true : undefined}>
    {portrait ? <img
      key={portrait.src}
      src={portrait.src}
      alt={withCredit ? `Portrait of ${name}` : ''}
      width={256}
      height={256}
      loading={withCredit ? 'eager' : 'lazy'}
      decoding="async"
    /> : initials}
  </span>;

  if (!withCredit) return image;
  return <figure className="profile-portrait" aria-hidden={portrait ? undefined : true}>
    {image}
    {portrait && <figcaption>
      <a href={portrait.sourceUrl}>Photo</a> by {portrait.author}{' · '}
      {portrait.licenseUrl ? <a href={portrait.licenseUrl}>{portrait.license}</a> : portrait.license} · Resized and cropped
    </figcaption>}
  </figure>;
}
