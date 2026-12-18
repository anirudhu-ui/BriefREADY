# Benchmark results

Mode: Basic (rules only). Records: 12, all synthetic. Expected labels: AI draft, not yet human-reviewed.
"tune" = records used while fixing rules; "holdout" = last 4 records, never tuned on.

| Split | Grounding rate | Slot agreement | Unclear recall | False-confirms |
|---|---|---|---|---|
| tune | 100% (39/39) | 96% (52/54) | 91% (10/11) | 1 |
| holdout | 100% (23/23) | 74% (20/27) | 75% (6/8) | 0 |
| all | 100% (62/62) | 89% (72/81) | 84% (16/19) | 1 |

False-confirms (pipeline said Confirmed, label said otherwise):
- g-005/visual_style (expected unclear): "brand colours"
