# Golden set

All records in `golden.json` are **synthetic**: written by the project team for testing, not real client messages.
`golden.test.ts` runs every request through the pipeline in Basic mode and fails if any displayed quote is not a
substring (after normalisation) of the original, or if a Confirmed item still contains a vague word.

Record shape follows `ADAPTION_PLAYBOOK.md` (`expected` labels are added by hand later).
