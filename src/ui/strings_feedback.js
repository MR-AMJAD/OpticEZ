/* The words of the Feedback window (feedback.js) and of "About the physics" (about.js). */
(function (root) {
  'use strict';
  const EN = root.AT.strings.en;
  const scale5 = (a, b) => [['1', `1, ${a}`], ['2', '2'], ['3', '3'], ['4', '4'], ['5', `5, ${b}`]];
  EN.fb = {
    button: 'Feedback', buttonHelp: 'Report an error, suggest something or answer a short optional questionnaire',
    title: 'Feedback', close: 'Close', back: 'Back', next: 'Preview report', edit: 'Change the answers',
    intro: 'Everything here is optional. OpticEZ sends nothing: you write a report, choose what goes in, and save or copy it yourself.',
    choose: 'What is it about?', questionnaire: 'Short questionnaire', questionnaireHelp: 'Nine optional questions, about two minutes',
    paused: 'The bench is paused while this window is open.',
    exam: 'An Exam is running. A report made now holds only the application version, the experiment, the kind of report and what you write. Technical details are unavailable during an active Exam.',
    cats: {
      science: ['Scientific or physics error', 'Something behaves differently from real optics'], instrument: ['Incorrect instrument behavior', 'A reading, scale or picture seems wrong'],
      bug: ['Software bug', 'Something does not work or looks broken'], usability: ['Usability problem', 'Something is hard to find, understand or do'],
      education: ['Educational difficulty', 'An explanation, hint, question, difficulty or score is unclear, wrong or unfair'], access: ['Visual or accessibility issue', 'Hard to read, see or reach, by keyboard or screen reader'],
      feature: ['Feature suggestion', 'Something that would make OpticEZ better'], general: ['General feedback', 'Anything else']
    },
    required: 'needed', optional: 'optional',
    f: {
      experiment: 'Experiment', version: 'Application version', difficulty: 'Difficulty', seed: 'Start number (seed)', optics: 'Optical configuration', instrument: 'Which instrument?',
      observed: 'What did you observe?', expected: 'What physical behavior did you expect?', conditions: 'Conditions (difficulty, laser power, what you changed)', steps: 'Steps to see it again', reference: 'Scientific reference',
      what: 'What happened, or what would you like to say?', should: 'What did you expect instead?', where: 'Browser and device, in your own words',
      idea: 'What should OpticEZ do?', why: 'What would it help with?'
    },
    ph: { observed: 'For example: with arm 1 blocked, the camera still shows fringes.', expected: 'For example: one beam alone gives no interference.', conditions: 'For example: Bench, laser on Low, after turning the arm 1 screws.', steps: '1. Choose ...\n2. Turn ...\n3. Look at ...', reference: 'Book, paper or page' },
    instrumentNone: 'Not sure, or none', instruments: { meter: 'Power meter', card: 'Card', bench: '3D bench or top view', score: 'Score or stars', other: 'Something else' },
    includeTitle: 'What to include in your report',
    include: {
      written: ['My written feedback', 'The answers and text you enter in this window.'],
      reproduction: ['Experiment configuration and reproduction details', 'Difficulty, start number, optical configuration, what the instruments showed when you opened this window, and the list of your knob turns. Helps most with scientific errors.'],
      performance: ['My attempt and performance', 'Whether it was finished, active time, adjustments, excess travel, reversals, hints, final accuracy, stability, score and stars. Of this attempt only.'],
      screenshot: ['Screenshot', 'The instruments as they are now, or a picture you choose.']
    },
    stays: 'Your report stays on your computer until you choose to share it.',
    examOff: 'Technical details are unavailable during an active Exam.', perfNone: 'Available once you have turned a knob.',
    saveLocal: 'Save locally', copyShort: 'Copy',
    otherLevel: 'You chose another experiment than the one on the bench, so data from the bench cannot be added.',
    shotNow: 'Take a picture of the instruments', shotFile: 'Choose a picture', shotDrop: 'Remove the picture', shotNote: 'The picture is redrawn before it is added, which removes hidden data such as place and camera.', shotCancel: 'Cancel image',
    // What the window says about the picture, by its state. 'ready' needs no words: the picture is shown.
    shotState: { loading: 'Preparing image… You can preview, save or copy the report when it is ready, or cancel the image.', failed: 'This file could not be read as a picture. The report has no picture now. Choose another one, or go on without it.', removed: 'The report has no picture now.' },
    missing: list => `Please fill in: ${list.join(', ')}.`, emptyReport: 'Choose at least one thing to include.', emptyQuiz: 'Answer at least one question to make a report.',
    offNote: list => `Left out of this report: ${list.join(', ')}. You took ${list.length === 1 ? 'this line' : 'these lines'} out in the preview; ${list.length === 1 ? 'it stays' : 'they stay'} out until you tick ${list.length === 1 ? 'it' : 'them'} there again.`,
    previewTitle: 'Everything the report contains', previewNote: 'Untick a line to take it out. What you save or copy is exactly what is ticked here.',
    noneLeft: 'Nothing is left in the report. Tick at least one line.',
    privacyTitle: 'This may identify a person or a computer:', privacyFix: 'Take these out', privacyDone: 'Taken out. Please read the report once more.', kinds: { email: 'e-mail address', path: 'file path', phone: 'phone number', name: 'trainee name' }, removed: '[removed]',
    privacy: 'OpticEZ does not automatically add your name, unrelated results, instructor records or device identifiers to a feedback report. Information you type or include in an image may contain personal details. Review your report before sharing it.',
    json: 'Save as JSON', csv: 'Save as CSV', png: 'Save the picture', copy: 'Copy the report', copied: 'Copied. Paste it where you want to send it.', copyFail: 'The browser did not allow copying. Select the text below and copy it.',
    savedAs: f => `Saved as ${f} on this device. Nothing was sent.`, raw: 'The report as text',
    where: 'To send it, pass the saved file or the copied text to the OpticEZ maintainers yourself. No public address is set in this copy yet.',
    gh: 'Open the issue form on GitHub', ghTitle: 'Reporting on GitHub',
    ghNote: 'GitHub issues may be publicly visible. Review your report before posting. On a public project anyone can read an issue, and your GitHub account name is shown with the report and may identify you. OpticEZ opens the empty form in a new tab; you paste the copied report, check it and submit it yourself. Security problems belong in a private report, see SECURITY.md.',
    offerScience: 'You noticed incorrect optical behavior. If you like, describe it in the scientific error form: that is what helps most.', offerButton: 'Open the scientific error form',
    bannerLink: 'Optional: answer a short questionnaire',
    q: {
      title: 'Short questionnaire', note: 'Your impressions help improve OpticEZ. This questionnaire does not measure learning outcomes. Every question is optional.',
      experience: ['Your experience with experimental optics', [['beginner', 'Beginner'], ['undergraduate', 'Undergraduate student'], ['graduate', 'Graduate student'], ['researcher', 'Researcher'], ['engineer', 'Optical engineer'], ['instructor', 'Instructor'], ['other', 'Other / Prefer not to say']]],
      clarity: ['How clear were the instructions?', scale5('not clear', 'very clear')],
      ease: ['How easy was the interface to use?', scale5('very hard', 'very easy')],
      realism: ['How realistic did the experiment look and behave?', scale5('not realistic', 'very realistic').concat([['unable', 'Unable to judge']])],
      alignment: ['How difficult was the alignment?', [['much too easy', 'Much too easy'], ['slightly too easy', 'Slightly too easy'], ['appropriate', 'Appropriate'], ['slightly too difficult', 'Slightly too difficult'], ['much too difficult', 'Much too difficult']]],
      understanding: ['Did OpticEZ help you understand the experiment?', scale5('not at all', 'very much').concat([['unable', 'Unable to judge']])],
      incorrect: ['Did you notice any incorrect optical behavior?', [['yes', 'Yes'], ['no', 'No'], ['unsure', 'Unsure']]],
      recommend: ['Would you recommend OpticEZ to another student or researcher?', [['yes', 'Yes'], ['maybe', 'Maybe'], ['no', 'No']]],
      improve: ['What should we improve?', null]
    },
    selfReport: 'Self-reported impressions, not a test of learning.',
    // Names of the report's lines.
    line: {
      'about.kind': 'Kind of report', 'about.app_version': 'Application version', 'about.experiment': 'Experiment', 'about.experiment_name': 'Experiment name', 'about.note': 'Note',
      'reproduction.difficulty': 'Difficulty', 'reproduction.seed': 'Start number (seed)', 'reproduction.optics': 'Optical configuration (SI units)', 'reproduction.physics_version': 'Physics version',
      'reproduction.readings': 'What the instruments show now (by position)', 'reproduction.time_s': 'Time on the bench (s)', 'reproduction.action_log': 'Action log',
      'performance.completed': 'Finished', 'performance.active_time_s': 'Active time (s)', 'performance.adjustments': 'Adjustments', 'performance.excess_travel_turns': 'Excess travel (turns)', 'performance.reversals': 'Reversals',
      'performance.hints': 'Hints used', 'performance.final_accuracy': 'Final accuracy (0 to 1)', 'performance.stability': 'Stability (0 to 1)', 'performance.score': 'Score', 'performance.stars': 'Stars',
      'performance.difficulty': 'Difficulty', 'performance.seed': 'Start number (seed)', 'performance.optics': 'Optical configuration (SI units)', 'screenshot.picture': 'Picture'
    },
    actions: n => `${n} actions with their times`, picture: (w, h) => `PNG, ${w} × ${h} pixels, saved as a separate file and inside the JSON`,
    kindNames: { questionnaire: 'Questionnaire' }, reportTitle: 'OpticEZ feedback'
  };

  EN.about = {
    button: 'About the physics', title: 'About the physics', close: 'Close',
    statement: 'OpticEZ is an educational optical alignment simulator based on mathematical models and numerical calculations. Its optical models have been checked against independent numerical references within documented assumptions and limitations. Agreement with physical laboratory measurements and human learning effectiveness have not yet been established. Difficulty levels, par values and scoring thresholds are provisional and based on simulated performance. We welcome reports of scientific inaccuracies, experimental discrepancies and educational improvements.',
    safetyTitle: 'Laser safety', safety: 'OpticEZ does not replace the laser safety training of your institution or supervised instruction in a laboratory. Nothing here shows which eyewear, enclosures or procedures a real laser needs. Completing OpticEZ does not show that you are qualified to operate a real laser system on your own. Before you work with a real laser, complete the training your institution requires and follow its rules.',
    report: 'Report a scientific error', exam: 'An Exam is running. The models and assumptions are shown again when it is finished.',
    s: {
      models: ['Mathematical models', [
        ['Beams', 'Paraxial Gaussian beams (TEM<sub>00</sub>, M² = 1) carried by the complex parameter q through ABCD matrices. Power through a round hole from the exact integral of an off-centre Gaussian.'],
        ['Mirrors (all levels)', 'Reflection in three dimensions, d′ = d − 2(d·n)n. A tilt δ turns the beam by 2δ in the plane of incidence and by √2·δ out of it at a 45° fold.'],
        ['Level 3, lens', 'Thick plano-convex lens to first order in tilt; the back-reflection from the curved face.'],
        ['Levels 4 and 5, telescope and relay', 'ABCD matrices; shear-plate fringes turned by tan φ = s/(2nαR).'],
        ['Level 6, objective', 'Focal spot by a fast Fourier transform of the field in the back aperture, with coma and defocus.'],
        ['Level 7, fiber', 'Exact overlap of the beam with the fiber’s Gaussian mode, including offset, angle, focus and wavefront curvature.'],
        ['Levels 8 and 9, interferometers', 'Two beams added as fields, I = I<sub>1</sub> + I<sub>2</sub> + 2√(I<sub>1</sub>I<sub>2</sub>)·|γ|·cos φ, with |γ| from a Gaussian spectrum. A blocked arm removes its term.'],
        ['Level 10, spatial filter', 'Field of a rippled Gaussian at the focus, cut by the pinhole and transformed back.'],
        ['Level 11, cavity', 'Exact decomposition of the beam into the Hermite-Gauss modes of the cavity, which gives the power in each mode order. The scan draws each order as a Lorentzian line of the width the finesse gives: the exact Airy line near its top, an approximation further out.'],
        ['Level 12, polarisation', 'Jones matrices for the waveplates; a lossless splitter with a finite extinction ratio ER, leaking 1/(ER + 1) of the light into the wrong port, so both ports add up to the light that arrives. The polarimeter shows the light after both plates.'],
        ['Level 13, AOM', 'Bragg efficiency η<sub>0</sub>·sinc²(Lδ/Λ) for each pass; the cat’s eye as a ray matrix.']]],
      assumptions: ['Physical assumptions', ['Scalar, paraxial optics and an ideal, stable single-mode laser.', 'Lossless coatings and splitters unless a level says otherwise; ideal retardance of the waveplates.', 'The card and the beam block are thin, opaque and larger than the beam; nothing scatters from them.', 'Pick-offs for the cameras and the polarimeter take no light from the beam.']],
      numerics: ['Numerical methods', ['Closed formulas wherever they exist; series for the aperture integral, fast Fourier transforms for focal fields.', 'Tolerances are found by a bracketed root finder that checks its result and refuses an answer it cannot confirm.', 'A fixed time step of 0.05 s for drift, creep and the meter; the same start number always gives the same bench.']],
      rendering: ['How the instruments are drawn', ['The engine gives beam positions, sizes, powers, mode amplitudes and polarisation states. Turning them into pictures (exposure, gain, dark pattern, the fringe and focal patterns, the cavity scan) is a display model, checked against the engine but not a model of a particular camera.', 'Most cameras have a fixed exposure set for Low laser power; the focal spot of Level 6 is scaled to its own peak and the mode camera of Level 11 has a stepped gain, and both say so on the picture.']],
      approximations: ['Experimental approximations', ['Mount values (pitch, backlash 0.02 turn, crosstalk 3%, creep, drift) are typical of kinematic mounts, not of a product.', 'Meter noise is 0.5% on Bench and Hard, with a 1 nW floor; camera noise is a fixed dark pattern, without shot noise.', 'The 3D parts are generic shapes of typical size.']],
      limits: ['Known limitations', ['Diffraction rings behind iris edges are not calculated.', 'Focusing above a numerical aperture of about 0.6 would need a vector model, which is not included.', 'On the far cards of Levels 8 and 9 the light of the two beams is added without interference (an average over their phase).', 'The cavity shows the power in each mode directly; it does not simulate the light building up in time, or thermal effects.', 'The AOM uses the weak-interaction formula, which differs from the full coupled-wave result by at most 0.030 of the input inside the tolerances; both passes have the same peak efficiency.', 'No comparison with a physical bench has been made, and no study with learners.']],
      methods: ['How it was checked', ['Each optical quantity against a second calculation in NumPy or SciPy with a different formulation where one exists.', 'Every optical configuration on every difficulty solved by a simulated expert.', 'A card placed before, between and behind all components: every instrument must go dark or stay lit as the light path says.', 'The instrument pictures, both bench views and the readings compared with the engine in Chrome and Edge.']],
      results: ['Results for this version', ['35 of 35 independent reference calculations (NumPy and SciPy, most by a different formulation) agree within their tolerances.',
        'All 6,096 benches (every optics setting offered, on Guided, Bench and Hard) are solved by the simulated expert.',
        'Light paths: 128 setups, 5,504 card positions and 14,496 instrument readings, with 0 failures: every instrument goes dark or stays lit as the light path says.',
        'The engine gives the same numbers as the internal development builds 1.0.0-rc.2 to 1.0.0-rc.6.1, made before this first public version, on 1,404 benches of solver results and 468 benches played to the end; those builds changed the instrument pictures, the texts and the feedback window, not the optical model, the tolerances or the scoring.',
        'The complete automated test suite passes in Chrome and in Edge on Windows. Firefox, Safari and physical phones have not been tested.',
        'The reviews of this software so far were made with the help of AI models. They are not peer review.',
        'Not done: comparison with laboratory measurements, and any study with learners.']],
      references: ['References', ['A. E. Siegman, <i>Lasers</i>, University Science Books, 1986.', 'B. E. A. Saleh and M. C. Teich, <i>Fundamentals of Photonics</i>, 2nd ed., Wiley, 2007.', 'M. Born and E. Wolf, <i>Principles of Optics</i>, 7th ed., Cambridge University Press, 1999.', 'H. Kogelnik and T. Li, “Laser beams and resonators”, <i>Applied Optics</i> 5, 1550 (1966).', 'E. A. Donley et al., “Double-pass acousto-optic modulator system”, <i>Review of Scientific Instruments</i> 76, 063112 (2005).', 'B. Richards and E. Wolf, <i>Proceedings of the Royal Society A</i> 253, 358 (1959).']]
    },
    version: v => `OpticEZ ${v.app} (Public Preview), physics version ${v.physics}, scoring version ${v.scoring}.`,
    more: 'The full documents (SCIENTIFIC_VALIDATION.md, MODEL_LIMITATIONS.md, docs/PHYSICS_REFERENCE.md) come with the source package.'
  };
})(globalThis);
