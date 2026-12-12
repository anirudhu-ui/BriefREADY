# Adaption test-data results

Mode: Basic (rules only). Records: 58 synthetic requests generated with Adaption, 7 project types.
Split: every 4th record per project type is held out (16); the rest (42) were used while fixing rules.
These records have no expected slot labels yet, so this report covers pack detection and the hard rules only.

| Split | Pack detection | Hard-rule violations |
|---|---|---|
| tune | 100% (42/42) | 0 |
| holdout | 81% (13/16) | 0 |
| all | 95% (55/58) | 0 |

Hard rules: every quote is a substring of the original, its span slices back to the same text, no Confirmed item contains a vague word, at most 7 questions.
