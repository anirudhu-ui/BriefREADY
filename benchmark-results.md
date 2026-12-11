# Benchmark results

Mode: Basic (rules only). Records: 12, all synthetic. Expected labels: AI draft, not yet human-reviewed.
"tune" = records used while fixing rules; "holdout" = last 4 records, never tuned on.

| Split | Grounding rate | Slot agreement | Unclear recall | False-confirms |
|---|---|---|---|---|
| tune | 100% (36/36) | 89% (48/54) | 64% (7/11) | 1 |
| holdout | 100% (21/21) | 67% (18/27) | 38% (3/8) | 0 |
| all | 100% (57/57) | 81% (66/81) | 53% (10/19) | 1 |

False-confirms (pipeline said Confirmed, label said otherwise):
- g-005/visual_style (expected unclear): "brand colours"
