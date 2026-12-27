# Review policy

Every change is reviewed against this policy before it merges. The reviewer reports its findings and doesn't change any code.

## What to read

Read every changed file, the stylesheets and the tests included, one file at a time when the diff is too big to read in one go. Only pictures and generated files, such as `package-lock.json`, can be left out. A review that leaves a file unread isn't finished, and its report names the file. Why: `adptive-view`'s first review skipped the stylesheets and the tests, and `multi-user`'s found 2 Important problems where an independent one then found 14 more.

## Passes

Make a separate pass over every change for each of these:

- **Bugs:** the code does what it's meant to, including when something goes wrong, and when two of the same thing happen at once: two requests, two tabs, or two servers starting on one database. Why: two moves at once could give the MVP's pipeline duplicate positions, and two first starts on an empty Supabase could each load `multi-user`'s sample data.
- **Security:** no secrets or personal data are exposed, and nobody can do what they shouldn't. Check every way into the data, not only the routes the change adds: an outside service's own API and settings (such as Supabase's Data API and its sign-ups) and other web pages (DNS rebinding). A protection that rests on an outside service's setting is enforced or checked by the code, not left for someone to remember. Why: other web pages could reach the MVP's API through DNS rebinding, and `multi-user` left Supabase's Data API and its sign-ups open.
- **Matches the spec and plan.md:** the change does what the spec (`docs/spec.md` and the area files in `docs/specs/`) and the `plan.md` in its folder, `docs/changes/<branch name>/`, say, with nothing missing and nothing extra. The change updates every area file whose area it changes, and `docs/spec.md`'s summary, terms and index stay in step with the area files: a new area file is in the index, and each decision is listed with the file it's in.
- **Follows STANDARDS.md:** the change's code and tests follow the coding standards in `docs/STANDARDS.md`, and each new test would fail if the feature it's for broke. Why: on `adptive-view`, the test for a record page in one column also passed with two, and the tests that edit a record by touch passed when nothing was saved.
- **Described by the spec:** flag any code that neither `docs/spec.md` nor an area file in `docs/specs/` describes, so the spec stays a description of the whole product.

## Important

An Important finding must be fixed before the change merges. A finding is Important if the change breaks behavior that should work, leaks data or breaks a rule in AGENTS.md.

## Nits

A nit is a small point, such as style or naming, that doesn't block the merge. Report at most five per review.
