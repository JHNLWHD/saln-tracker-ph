/** The public projection: Identity Matches + Editorial Corrections + Verified Tenure + Archive eligibility, in SQL for queries and JS for already-read rows. */
import { and, eq, sql, type SQL, type SQLWrapper } from "drizzle-orm";
import type { Citation, CorrectionTargetType, EditorialCorrection } from "../archive/types";
import type { ArchiveReader } from "./client.server";
import * as schema from "./schema";

/** UNION terminates even a corrupt cycle; a cycle has no survivor and fails closed. */
export function canonicalPersonId(id: SQLWrapper | string) {
  return sql`(with recursive identity_chain(id) as (
    select ${id} union select ${schema.identityMatches.toPersonId} from ${schema.identityMatches}
    join identity_chain on ${schema.identityMatches.fromPersonId} = identity_chain.id
  ) select id from identity_chain where not exists (
    select 1 from ${schema.identityMatches} where ${schema.identityMatches.fromPersonId} = identity_chain.id
  ) limit 1)`;
}

export async function readPersonEligible(db: ArchiveReader, personId: string) {
  const [person] = await db.select({ id: schema.people.id }).from(schema.people).where(and(eq(schema.people.id, canonicalPersonId(personId)), personIsEligible())).limit(1);
  return Boolean(person);
}

export async function requireEligiblePerson(db: ArchiveReader, personId: string) {
  if (!await readPersonEligible(db, personId)) throw new Error("A Filing requires an Archive-Eligible Person");
}

/** Correlated with the outer People row; used for directories, imports, and document access. */
export function personIsEligible() {
  return sql`not exists (select 1 from ${schema.identityMatches} where ${schema.identityMatches.fromPersonId} = ${schema.people.id}) and exists (
    select 1 from ${schema.tenures}
    inner join ${schema.offices} on ${schema.offices.id} = ${schema.tenures.officeId}
    where ${canonicalPersonId(schema.tenures.personId)} = ${schema.people.id}
      and ${schema.offices.included} = 1 and ${schema.offices.kind} = 'elected'
      and ${tenureIsVerified()}
  )`;
}

/** Correlated with the selected Tenure, including corrected evidence. */
export function tenureIsVerified() {
  return sql`${effectiveField<string>("tenure", schema.tenures.id, "verificationStatus", schema.tenures.verificationStatus)} != 'unverified'
      and not exists (select 1 from json_each(${effectiveField("tenure", schema.tenures.id, "disputedFacts", schema.tenures.disputedFacts)}) where value in ('person','office'))
      and (exists (select 1 from ${schema.tenureCitations}
        inner join ${schema.citations} on ${schema.citations.id} = ${schema.tenureCitations.citationId}
        where ${schema.tenureCitations.tenureId} = ${schema.tenures.id}
          and exists (select 1 from json_each(${schema.tenureCitations.supports}) where value = 'person')
          and exists (select 1 from json_each(${schema.tenureCitations.supports}) where value = 'office'))
        or exists (select 1 from ${schema.editorialCorrections}, json_each(${schema.editorialCorrections.citations}) source
          where ${schema.editorialCorrections.targetType} = 'tenure' and ${schema.editorialCorrections.targetId} = ${schema.tenures.id}
            and exists (select 1 from json_each(source.value, '$.supports') where value = 'person')
            and exists (select 1 from json_each(source.value, '$.supports') where value = 'office')))
  `;
}

/** Latest correction that sets the field wins, including an explicit null; wrapping in {"v": …} tells "set to null" from "never set". */
export function effectiveField<T>(type: CorrectionTargetType, id: SQLWrapper, field: string, original: SQLWrapper): SQL<T> {
  const path = `$.${field}`;
  return sql<T>`json_extract(coalesce((select json_object('v', json_extract(${schema.editorialCorrections.changes}, ${path})) from ${schema.editorialCorrections}
    where ${schema.editorialCorrections.targetType} = ${type} and ${schema.editorialCorrections.targetId} = ${id} and json_type(${schema.editorialCorrections.changes}, ${path}) is not null
    order by ${schema.editorialCorrections.revision} desc limit 1), json_object('v', ${original})), '$.v')`;
}

/** Changes affect the public projection only. Original rows and citation support are immutable. */
export function projectCorrections<T extends { id: string; citations?: Citation[] }>(type: CorrectionTargetType, record: T, history: EditorialCorrection[]): T {
  const corrections = history.filter(row => row.target.type === type && row.target.id === record.id).sort((a, b) => a.revision - b.revision);
  let result = { ...record };
  for (const correction of corrections) {
    result = { ...result, ...correction.changes };
    if (type === 'financial_summary' || type === 'secondary_report') result = { ...result, reviewedAt: correction.reviewedAt };
  }
  if (type === "tenure" && record.citations) {
    const sources = new Map<string, Citation>();
    for (const source of [...record.citations, ...corrections.flatMap(row => row.citations)]) {
      const existing = sources.get(source.id);
      sources.set(source.id, { ...source, supports: [...new Set([...(existing?.supports ?? []), ...source.supports])].sort() });
    }
    result = { ...result, citations: [...sources.values()] };
  }
  return result;
}

/** Canonical name and Name Variants after corrections, merged with former identities' names. Callers pick the former People. */
export function projectPersonNames<T extends { id: string; canonicalName: string }>(person: T, former: { id: string; canonicalName: string }[], names: { personId: string; value: string }[], corrections: EditorialCorrection[]) {
  const variants = (id: string) => names.filter(name => name.personId === id).map(name => name.value);
  const projected = projectCorrections("person", { ...person, nameVariants: variants(person.id) }, corrections);
  const formerNames = former.flatMap(row => {
    const projectedFormer = projectCorrections("person", { ...row, nameVariants: variants(row.id) }, corrections);
    return [row.canonicalName, projectedFormer.canonicalName, ...projectedFormer.nameVariants];
  });
  return { ...projected, nameVariants: [...new Set([...projected.nameVariants, ...formerNames])].filter(name => name !== projected.canonicalName).sort() };
}
