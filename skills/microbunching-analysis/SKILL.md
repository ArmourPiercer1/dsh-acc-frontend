---
name: microbunching-analysis
description: Analyze spatial and arrival-time bunching spectra and evolution with explicit sampling, weights and phase conventions.
---

# Microbunching analysis (draft, P1)

Inspect exact data version, longitudinal coordinate, reference particle, sample type, station order/pass, weights and requested wavelength/frequency. For fixed-time spatial samples compute B(k)=Σw exp(i k z)/Σw; for arrival time use B(f)=Σw exp(i 2π f t)/Σw. Do not silently use z=ct for nonrelativistic or mixed-energy data. Save complex amplitude and magnitude, grid, phase convention, window, weight sum, Neff, masks and warnings. Random independent uniform phases have RMS background about 1/sqrt(Neff) under positive weights; it is not a universal significance criterion.

Plot spectral peaks and along-station evolution. Compare fixed cohorts or explicitly station-local groups, never mix silently. Total complex amplitude is a weighted combination of group amplitudes; magnitudes are not additive. Evaluate possible energy modulation, dispersion, RF curvature, loss and sampling artifacts; use controlled comparisons or additional simulation before causal claims. Publish result refs and views without changing user focus.
