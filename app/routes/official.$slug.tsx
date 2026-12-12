import { data, redirect } from 'react-router';
import type { Route } from './+types/official.$slug';
import { Header } from '../components/layout/Header';
import { Footer } from '../components/layout/Footer';
import { getArchive, readLegacyRecords } from '../archive/archive.server';
import { PersonProfile } from '../components/PersonProfile';
import { LegacyPersonProfile } from '../components/LegacyRecords';
import { pageMeta } from '../page-meta';

// Thrown exceptions can have no error headers. Only a successful loader opts in.
export function headers({ loaderHeaders, errorHeaders }: Pick<Route.HeadersArgs, 'loaderHeaders' | 'errorHeaders'>) {
  return { 'Cache-Control': errorHeaders ? 'no-store' : loaderHeaders.get('Cache-Control') ?? 'no-store' };
}

export function meta({ data, location, error }: Pick<Route.MetaArgs, 'data' | 'location' | 'error'>) {
  const person = data?.person?.person;
  const name = data?.legacy?.name ?? person?.canonicalName;
  const slug = data?.legacy?.id ?? person?.slug;
  if (error || !name || !slug) return pageMeta('Person | SALN Tracker PH', 'Browse public officials and their SALN entries.');

  let description = `View the SALN Tracker PH profile for ${name}.`;
  if (person && person.eligibility !== 'eligible') {
    description = `View public-office details and supporting sources for ${name}.`;
  } else if (data?.legacy?.saln_records.length || data?.person?.financialSummaries.length) {
    description = `View SALN entries, declared assets, liabilities and net worth for ${name}.`;
  } else if (data?.person?.sourceDocuments.length) {
    description = `View SALN source documents for ${name}.`;
  }
  return pageMeta(`${name} | SALN Tracker PH`, description, {
    path: `/official/${encodeURIComponent(slug)}`,
    search: location.search,
  });
}
export async function loader(args: Route.LoaderArgs) {
  const profile = await loadProfile(args);
  return data(profile, { headers: { 'Cache-Control': 'private, max-age=15' } });
}

async function loadProfile({ params, request }: Route.LoaderArgs) {
  const findPerson = async () => (await getArchive()).findPersonBySlug(params.slug);
  let person: Awaited<ReturnType<typeof findPerson>> | undefined;
  if (new URL(request.url).searchParams.get('view') !== 'reviewed') {
    const profiles = (await readLegacyRecords())?.profiles;
    // The former site looked up Firestore document IDs; some stored slug fields differ.
    const slugMatches = profiles?.filter(profile => profile.slug === params.slug) ?? [];
    let legacy = profiles?.find(profile => profile.id === params.slug) ?? (slugMatches.length === 1 ? slugMatches[0] : undefined);
    if (!legacy) {
      // Only now is the reviewed Person needed, for its former identifiers.
      person = await findPerson();
      const aliases = person ? [person.person.slug, ...person.person.legacySlugs] : [];
      const matched = profiles?.filter(profile => aliases.includes(profile.id) || aliases.includes(profile.slug)) ?? [];
      legacy = matched.length === 1 ? matched[0] : undefined;
    }
    if (legacy) {
      if (params.slug !== legacy.id) throw redirect(`/official/${encodeURIComponent(legacy.id)}${new URL(request.url).search}`, 301);
      return { legacy };
    }
  }
  if (person === undefined) person = await findPerson();
  if (!person) throw new Response('Not Found', { status: 404 });
  if (params.slug !== person.person.slug) throw redirect(`/official/${encodeURIComponent(person.person.slug)}${new URL(request.url).search}`, 301);
  return { person };
}
export default function Person({ loaderData }: Route.ComponentProps) {
  return <><Header /><main id="main-content" tabIndex={-1}>{loaderData.legacy ? <LegacyPersonProfile profile={loaderData.legacy} /> : <PersonProfile record={loaderData.person} />}</main><Footer /></>;
}
