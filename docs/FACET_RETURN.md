# Fiber back-reflection in Level 7

Open the comparison below the Guided power meter. It estimates how much light reflects from the entrance surface and how much of that light can recouple into the reverse launch mode. The main meter, alignment target and scores keep their original ideal coupling model.

For a flat air–glass interface near normal incidence, take n = 1.45 and power reflectance r = ((n − 1)/(n + 1))² ≈ 0.033736. The illustrative coated case uses r = 0.001. For 100 µW incident this gives 3.374 µW or 100 nW reflected. Estimated guided power is the ideal coupled power times (1 − r).

For normalized incident field E, the reverse mode is its complex conjugate. The reflected power fraction in that mode is |∫ E² dA|² before applying reflectance. With field radius w at the facet, local wavefront curvature radius R, tilt magnitude θ in radians and k = 2π/λ, integrating the Gaussian gives

    d = 1 + (k w² / (2 R))²
    P_return = P_incident × r × exp(−(k w θ)² / d) / d × T_reverse

An ideal isolator sets T_reverse to 0.001 (30 dB) with unity forward transmission. Otherwise it is 1. At a normal, collimated wavefront the full specular reflection returns in mode before isolation. Translating the spot on a uniform infinite surface can change fiber coupling without changing that reflected fraction.

Assumptions include paraxial optics, a uniform planar facet and reciprocal lossless propagation apart from the indicated losses. No angled polish, clipping, additional reflectors, laser dynamics or vendor-specific coating curves are modeled. Returned power alone cannot predict laser instability.

Run `python tests/facet_reference.py` for direct field integration and `python tests/facet_ui.py` for Chrome checks against the built page in dist. These are simulation checks, not laboratory measurements.
