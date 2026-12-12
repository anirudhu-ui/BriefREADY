# Adaption jobs (synthetic test data)

Pilot (10 rows, `adaption-pilot.json`): 3d371eca-8278-4e9e-ad91-861e1fe6a166. Problems: prompt examples copied across rows
(5/10 had "3 pages, actually 5"), only 3 project types, one row mislabelled.

Second batch, launched 2026-12-10 UTC, one job per project type (the pipeline reads the client message from `enhanced_prompt`):

| Type | Rows | Dataset id |
|---|---|---|
| website | 14 | eb441c68-0bc2-420c-aade-5b4333dfddb9 |
| app | 10 | 19f1238b-fbbf-4351-8eb2-673a8d8b1729 |
| branding | 8 | 89f3be35-d8a6-4dd3-a756-af86a3b5dd52 |
| video | 8 | 2cd361eb-72eb-4a8d-8ab7-0adaa3ac2894 |
| content | 8 | 285a4280-6d41-4390-b0e5-969927b5e203 |
| automation | 6 | 39031b03-a77a-4479-bef1-792c83b5e95f |
| generic | 4 | 34e01a16-1985-4a16-82a6-448ba8f39ade |

## Status, 11 Dec 2026

All seven exports were downloaded and converted into `tests/golden/adaption-golden.json` (58 requests; `project_type` is the job's `enhanced_completion`, the request is `enhanced_prompt`). Every 4th record per type is marked `holdout` (16); the other 42 are `tune`. The raw exports stay in the git-ignored `adaption/` folder.

Run them with `npm run eval:adaption` (results in `adaption-results.md`) and `npm test` (the hard rules run on all 58).

Not done yet: expected slot labels. The Adaption rows carry only the project type, so slot agreement and Unclear recall are still measured on the 12 hand-built records. Human labels are the next step.
