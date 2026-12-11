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
