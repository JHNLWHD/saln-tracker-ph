import { data, redirect } from 'react-router';
import type { Route } from './+types/official.$slug';
import { Header } from '../components/layout/Header';
import { Footer } from '../components/layout/Footer';
import { getArchive, readLegacyRecords } from '../archive/archive.server';
import { PersonProfile } from '../components/PersonProfile';
import { LegacyPersonProfile } from '../components/LegacyRecords';

// Thrown exceptions can have no error headers. Only a successful loader opts in.
export function headers({ loaderHeaders, errorHeaders }: Pick<Route.HeadersArgs, 'loaderHeaders' | 'errorHeaders'>) {
  return { 'Cache-Control': errorHeaders ? 'no-store' : loaderHeaders.get('Cache-Control') ?? 'no-store' };
}

export function meta({ data }: Pick<Route.MetaArgs, 'data'>) {
  const name = data?.legacy?.name ?? data?.person?.person.canonicalName;
  return [{ title: `${name ?? 'Person'} | SALN Tracker PH` }, { name: 'description', content: name ? `View SALN entries, declared assets, liabilities and net worth for ${name}.` : 'Browse public officials and their SALN entries.' }];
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
