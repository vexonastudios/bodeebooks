# Maintaining the homeschool guide

Parents can open the guide from Family setup or Reports. The parent domain serves it at `/homeschool/`. The shared folder `app/guard/homeschool/` owns jurisdiction links, selected program rules and print views. The two family tables live in the commercial API. Publish the dated migration and API before the website in a coordinated release.

## Updating a program

1. Open the current statute or education department instructions. Identify the enrollment pathway, effective date, age or grade conditions, recipient, document and timing. Private-school, independent and public virtual enrollment can have different rules in the same state.
2. Add or edit the applicable entry in `guides.json` and check the official directory link in `jurisdictions.json`. Use the actual source on each item. Label an agency recommendation as guidance. Update the review date after checking every item for that program. A change to the meaning of an enrollment option needs a new identifier or a migration that asks existing families to choose again.
3. Add an automatic date only if the triggering event is known. The current `afterStart` calculation uses calendar days from the parent-entered program start. Business-day rules, transfers, public-school withdrawals and local deadlines belong in the written guidance unless their inputs are available.
4. Check the relevant district or state forms before changing a worksheet. Preserve local variations and distinguish parent-held records, filings and third-party evaluations. Review the catalog before each school year and when a state publishes a material change.

## Records

Family and child location choices have effective dates. A child may return to the family default. Historical views show the location that applied then with the latest researched guidance. Parent-recorded minutes and completed classroom assessments have separate sources. Parents add outside curriculum, reading titles, work samples or sample locations themselves. Notice drafts containing legal names, addresses and birth dates are entered in the browser. Parents print, sign and submit them. Work samples described by location still need to be kept by the family.

## Checks

The commercial API regression `services/commercial-api/tests/cloud-homeschool-guide.test.js` uses disposable PostgreSQL with the actual schema. It exercises parent authorization, family and sibling boundaries, completed assessments, conflicting revisions and retries. The website checks run with `node --test tests/guard-homeschool.test.mjs tests/guard-domain.test.mjs tests/guard-workspace.test.mjs`. Check browser print preview for the learning record, Florida notice, state guide and New York quarterly worksheet whenever changing their markup or styles.
