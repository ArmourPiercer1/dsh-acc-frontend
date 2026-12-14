---
name: particle-origin-analysis
description: Diagnose the origin of a selected anomalous particle population across accelerator stations using explicit selection and particle identity.
---

# Particle origin analysis (draft)

Prerequisite: an explicit authorized SelectionRef bound to a DatasetVersion, with station and particle identity convention. Use `acc_inspect` to check identity, sampling convention, weight, coverage and station order. If no selection is attached, ask for an explicit reference rather than assuming global GUI state. If stable IDs are missing, state that individual trajectories cannot be reconstructed; do not match row indexes.

1. Inspect selection and report count, charge/weight semantics and selection mode. If display sample only, label it as such; materialize a full predicate only when it actually represents the intended selection.
2. Track exact IDs upstream and downstream using `acc_track`; separate absent records, lost particles and unknown status; report coverage at each station.
3. Analyze and compare selected particles vs complement using compatible conventions: energy spectrum, initial x/y phase space, centroid, RMS sizes, emittance. For all-station comparisons distinguish fixed cohort from station-local cuts.
4. Locate the first observed separation; compare before/after element and relevant fields only if aligned. Distinguish association from causation. Do not assert a loss cause based on a last observation alone.
5. Create appended views highlighting selected IDs and compatible derived statistics; reference results and exact data version. Preserve user's active view.
6. Summarize observed, derived and hypothesized claims separately; propose discriminating simulation or field checks if data are insufficient.

Use only registered/authorized tools. This draft is not a permission grant and depends on actual DSH skill registration in M0.
