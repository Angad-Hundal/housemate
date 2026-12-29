# Beta operations

## Tester recruitment

- Recruit at least 15 testers, including both Android and iPhone users.
- Keep at least 12 Android testers opted in continuously for 14 days before Play production access.
- Prefer 5 or more households and 3 or more households that commit to weekly use.
- Track each tester's platform, household, join date, last active date, and consent to continued testing.

## Weekly check-in

1. Check Sentry for crashes and high-frequency errors.
2. Review wrong-balance reports, compare the reported total with SQL balance results, and open a security block when records do not sum to zero.
3. Review permission failures and invite abuse.
4. Test themes, offline states, slow network, and one recent plus one older Android/iPhone device.
5. Ask testers for the single biggest confusing action.
6. Fix security and balance bugs before feature requests.

## Week 4 success target

At week 4, at least half of test households must have 2 or more active members.

Record:

- Household count
- Households with 2 or more active members
- Android testers active in the last 14 days
- iPhone tester count
- Open security bugs
- Open balance bugs
- Play production-access request status

No open security or balance bug is allowed before beta exit.

## Security gate

- Outsiders cannot read or write household records.
- Removed members cannot write household records.
- Invite codes cannot be reused after expiry or revocation.
- Twelve-person household limit is enforced.
- Expense and settlement edits preserve history.

## Incident gate

Disable the affected feature, rotate exposed secrets, determine affected users, notify according to privacy law, and record the cause.
