---
name: beam-diagnostics
description: Compute and interpret standardized beam quality metrics with explicit phase-space and sampling conventions.
---

# Beam diagnostics (draft)

Inspect exact dataset/version, selection, station, species, units, momentum definition, sampling convention and weights. Do not assume unknown units, charge weights or momentum meanings. Identify invalid/lost samples and explain handling. Use full data, not display LOD.

Compute weighted centroid, RMS sizes, spectra and projected emittance where valid; report population and units. For normalized emittance use mechanical p_x/(mc) or explicitly named canonical definition; do not silently multiply geometric RMS by a reference beta-gamma for a broad energy distribution. For Twiss require valid slope convention and positive nondegenerate emittance. For coupled motion distinguish projected and eigenemittance. Compare stations only after alignment. Plot phase space and diagnostic series; keep warnings visible. A change in projected RMS alone is not proof of irreversible degradation. Return references and suggest controlled tests when attribution is unclear.
