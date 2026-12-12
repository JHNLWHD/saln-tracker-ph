# SALN Tracker PH

SALN Tracker PH is an archive of Statements of Assets, Liabilities and Net Worth associated with people who hold or held elected public office in the Philippines. It presents source evidence for users to inspect without generating allegations, anomaly signals, or conclusions about wrongdoing.

## Language

### People and public office

**Person**:
A human being whose identity remains the same across every public office they hold and every name by which they are recorded.
_Avoid_: Official record, office, name-based identifier

**Canonical Name**:
The project's preferred display name for a Person. Changing it does not change the Person's identity or prior URLs.
_Avoid_: Database identifier, filer name

**Filer Name**:
The exact name written for the filer in a Source Document.
_Avoid_: Silently normalized name, canonical name

**Name Variant**:
An alternate spelling, ordering, or former name associated with the same Person and retained for search and attribution.
_Avoid_: Separate person

**Identity Match**:
A reviewed determination that multiple names or legacy records refer to the same Person. Name similarity alone does not establish identity.
_Avoid_: Automatic merge, fuzzy-name identity

**Disputed Fact**:
A Person, Office, Tenure, date, or other claim for which attributable sources conflict. Its citations remain visible, but a disputed eligibility claim is not a Verified Tenure.
_Avoid_: Verified fact, silently resolved conflict

**Office**:
A durable public position that exists independently of any particular holder. Elected Offices and Chamber Leadership Offices are specific kinds of Office.
_Avoid_: Person, incumbent, agency

**Tenure**:
A person's actual period of holding a particular Office. Current and former status describe a Tenure relative to a date, never the Person as a whole.
_Avoid_: Global active status, global former-official status

**Verified Tenure**:
A Tenure whose Person and Elected Office are supported by at least one attributable public source, including a published article. Anonymous posts and unsupported social claims do not qualify, and dates retain only the precision established by the evidence.
_Avoid_: Official-source-only tenure, anonymous claim, unsupported exact dates

**Electoral Term**:
The legally scheduled mandate for an elected Office or seat. One Electoral Term can contain multiple Tenures when succession, vacancy, or another interruption changes its holder.
_Avoid_: Tenure

**Elected Office**:
A public position ordinarily filled through election. It remains an Elected Office when a particular Tenure begins through succession, substitution, or appointment to a vacancy.
_Avoid_: Election winner, tenure

**Elected Official**:
A Person considered in relation to a Tenure in an Elected Office, regardless of how that Tenure began.
_Avoid_: Government employee, civil servant, person who merely won an election

**Archive-Eligible Person**:
A Person with at least one verified Tenure in an included Elected Office. Once eligible, trustworthy SALNs from any reporting period may enter the Archive, including periods outside that Tenure.
_Avoid_: Current official, elected at filing time, person included only because a SALN was found

**Roster Snapshot**:
A manually reviewed representation of current Tenures as of a stated date.
_Avoid_: Live roster, real-time officeholder feed

**Assumption Method**:
The legally recognized way a Tenure began, such as election, succession, substitution, or appointment to a vacancy.
_Avoid_: Office type

**Congress**:
The bicameral national legislature composed of the Senate and the House of Representatives.
_Avoid_: Using Congress as a synonym for the House of Representatives

**Chamber Leadership Office**:
An office selected within a chamber and held concurrently with legislative membership, such as Senate President or Speaker of the House. Its Tenure does not replace the holder's Tenure as senator or representative.
_Avoid_: Membership office, badge

**Jurisdiction**:
A typed political or geographic entity relevant to an Office, such as the country, a region, province, city, municipality, or legislative district. Relationships between Jurisdictions express geography and administration separately rather than forcing one parent tree.
_Avoid_: Generic location string, rigid address hierarchy

**Constituency**:
The electorate represented during a Tenure, such as the nation, a legislative district, a party-list electorate, a provincial district, a local district, or an at-large electorate.
_Avoid_: Invented seat number, jurisdiction

### SALN archive

**Legacy Record**:
A preserved entry from the earlier tracker, displayed with its original values in ordinary SALN wording, without a migration label. It does not establish a Verified Tenure, acquired Source Document, reviewed Transcription, or Archive eligibility.
_Avoid_: Reviewed Filing, verified total

**SALN**:
A Statement of Assets, Liabilities and Net Worth declared by a filer for a stated reporting period.
_Avoid_: Net worth, financial profile

**Filing**:
A distinct SALN declaration submitted by a filer. Multiple Filings may exist for the same Person and reporting period, and one does not replace another unless supersession is established by evidence.
_Avoid_: Calendar year, PDF copy

**Reporting Date**:
The date on which the Filing's declared financial position applies, preserving partial precision when only a period or year is known.
_Avoid_: Filing date, invented year-end date

**Execution Date**:
The date on which the filer signed or executed a Filing, when established by the Source Document.
_Avoid_: Reporting date, receipt date

**Receipt Date**:
The date on which a records custodian received a Filing, when established by evidence.
_Avoid_: Execution date, release date

**Official Release Date**:
The date on which a custodian released or published a Source Document.
_Avoid_: Receipt date, archive publication date

**Acquisition Date**:
The date on which the project obtained a Source Document.
_Avoid_: Official release date, archive publication date

**Archive Publication Date**:
The date on which the project first made a Source Document publicly available in the Archive.
_Avoid_: Reporting date, acquisition date

**Latest Filing**:
The known Filing with the most recent Reporting Date, independent of when its Source Document entered the Archive.
_Avoid_: Recently added document

**Recently Added**:
A Source Document ordered by its Archive Publication Date rather than the Filing's Reporting Date.
_Avoid_: Latest filing

**Declared Financial Summary**:
A reviewed Transcription of a Filing's total assets, total liabilities, and declared net worth for its Reporting Date.
_Avoid_: Total SALN, verified wealth

**Source Document**:
A particular acquired file that evidences a Filing and is authoritative over transcriptions made from it. Duplicate Source Documents may represent the same Filing.
_Avoid_: News article, extracted values

**Transcription**:
Structured information copied from a Source Document for search and presentation.
_Avoid_: Source document, independently verified financial fact

**Editorial Correction**:
A reviewed replacement for previously published metadata or a Transcription that leaves the underlying Filing and Source Document unchanged.
_Avoid_: Overwritten filing, altered source document

**Public Projection**:
What the archive publishes: stored rows with Identity Matches resolved, the latest Editorial Correction for each field applied, and eligibility decided from Verified Tenures. Directories, search, counts and snapshots include only Archive-Eligible People; a direct profile link to anyone else shows a scope notice with the Tenure evidence. Stored rows are never changed by it.
_Avoid_: Public view, cleaned data, effective record

**Transcription Level**:
The reviewed extraction depth of a Source Document: document only, summary totals, or full itemization. It describes archive processing, not the quality of the Filing.
_Avoid_: Filing status, document authenticity

**Provenance**:
The documented origin and custody of a Source Document, including how the project acquired it.
_Avoid_: Generic source URL

**Preserved Copy**:
An exact archived or mirrored Source Document whose origin is known even though the original government location is unavailable.
_Avoid_: Secondary report, unverified upload

**Secondary Report**:
A reviewed publication that describes a SALN without serving as the underlying Source Document. It may appear only as Related Reporting and never counts as a Filing, closes an Archive Gap, or contributes to declared totals or Archive counts.
_Avoid_: SALN, preserved copy, source document

**Unverified Submission**:
A contributed file whose provenance has not been established and which cannot yet serve as public evidence.
_Avoid_: Published source document

**Archive**:
The trustworthy Source Documents acquired for Archive-Eligible Persons without an earliest-date restriction. Archive contents do not imply that every Elected Official or reporting period is represented.
_Avoid_: Complete historical roster

**Archive Gap**:
A reporting period for which the project has not acquired a Source Document. It does not establish that the official failed to file.
_Avoid_: Missing filing, non-compliance

**Source Tip**:
A privately submitted source URL and explanation, with optional contact information, that may lead to a Source Document or Verified Tenure after review.
_Avoid_: Public upload, published evidence, verified fact

**Public Data Snapshot**:
A versioned machine-readable export of public reviewed archive metadata and Source Document checksums from one production release.
_Avoid_: Live API, legacy audit export, unverified queue
