# OpticEZ release roadmap

## v0.9.1 — GitHub Pages, languages and fiber return

[GitHub Pages](../GITHUB_PAGES.md) serves the same self-contained page as the offline version. The trainer includes ten languages and a [Guided fiber return comparison](../FACET_RETURN.md). Technical translation review and testing with learners remain open.

## CAD and 3D object import — planned for v0.10.0

Proposed first scope: local STL meshes exported from CAD and self-contained GLB models for bench visualization. Confirm supported formats before announcing them. Native STEP support remains undecided. Let users specify units, inspect dimensions, position, rotate and remove objects. Keep imports local and reject external resources, malformed files and oversized meshes with a useful message.

Label imported objects as visual references. Geometry alone does not define optical behavior. Do not infer refraction, reflection or beam blocking from a mesh. Verify known dimensions and orientation, unchanged beam paths and scores, and graceful behavior without WebGL. Document these limits in the interface and release notes.

## OpticalAgent integration — planned for v0.10.0

The first goal is to let a learner transfer a supported optical setup between OpticEZ and OpticalAgent and compare the results. Confirm supported quantities and conventions with OpticalAgent before implementing the interface.

Proposed first step: a user-initiated, versioned offline configuration file. Specify units, reference planes, axes and wavelength explicitly. Reject unsupported elements or missing units with a clear explanation. Exclude Exam state, seeds, personal information and results. Keep standalone use offline. Verify a common example in both tools against an independent calculation and test round trips and invalid files. No integration ships in this preview.

## Manufacturer datasheets — under consideration

Evaluate a small set of public specifications from Thorlabs and other manufacturers. Start with a lens and a fiber facet or coating. Record part number, source link, revision, wavelength range, incidence angle, polarization, tolerances and which values are typical or guaranteed. Separate assumptions from measured data. Check redistribution rights and model validity before including data. Do not infer exact performance from incomplete specifications. No vendor catalog or datasheet importer is included or promised for this release.

## Further work

[Adaptive optics](ADAPTIVE_OPTICS_LAB.md) remains a separate research track.
