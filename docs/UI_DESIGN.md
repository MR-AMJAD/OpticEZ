# OpticEZ RC.3 interface design

## Reading order

1. Identification (header): brand, the experiment (a button that opens the list of all 13 with one line
   each on what they teach), the mode (Guided, Bench, Hard, Exam), moves and time, restart and progress.
2. Learning objective: the bench panel heading names the experiment and its purpose in one line.
3. The bench: the 3D view (or the diagram), with the camera buttons on it.
4. The current task: one line under the bench (the goal or the coach), with Hint where hints are allowed.
5. Adjustments: the screws grouped by the mount they sit on.
6. Instruments and status on the right: the instrument pictures, the power reading with its history,
   laser and card.
7. Help on demand: "Scale, exposure and noise", Explain, the Display menu, the part chip.

What can be turned is only what is in the Adjustments panel and the black knobs on the bench; what success
looks like is in the goal line and in the target marks of the instruments. Guided, Bench, Hard and Exam
keep their rc.2 purposes: the coach speaks only in Guided, hints cost points in Bench and Hard, the Exam
draws no beam, no light spots on the bench and no see-through housing.

## 3D view

* One set of view controls on the bench: Whole bench, Top, Side, a Close-up list (mirror mounts, key
  component, adjustment screws from behind, lens close-up, fiber close-up, instrument, then every part by
  name) and Reset. The 3D / Diagram switch above chooses between the 3D bench and the 2D diagram; the
  old duplicated "3D / Top" and "Bench / Top / Side" pair is gone.
* Every view is framed from what is on the bench of that experiment and the shape of the window: the
  points of the parts are fitted into the picture (closed form, then centred), so a narrow phone screen
  gets a steeper view and the bench stays as large as it can be without clipping.
* Moves between views take 0.75 s, eased; with "reduce motion" they are instant.
* Labels are page text, 13 px, on a dark plate with a thin leader line to the part, placed so that they
  never overlap (a label that cannot be placed is left out), switchable in Display. The whole bench shows
  part names; a close-up shows the names of that part's details and screws.
* A screw under the pointer gets a thin light ring; the chosen screw a brighter ring; the chosen part a
  faint ring on the table. The black knobs keep their colour. Pointing at a control in the Adjustments
  panel rings its screw on the bench, and pointing at a screw on the bench lights its control.
* A screw partly hidden behind its mount can still be taken when the pointer is within 14 px of it
  (24 px for touch).

## Adjustments

Black knurled dials with a white pointer and a fixed scale of 20 marks a turn (long marks each quarter
turn); the turn count in mono under each; a travel bar. Step size 1/8, 1/100 or 1/1000 turn is chosen once
for all knobs. Keyboard: 1 to 5 picks a knob, arrows turn it, Shift for 1/1000. Each mount block is named
(Mirror 1, Mirror 2, Fiber coupler, Lens mount, ...) and its knobs carry short names (Horizontal,
Vertical, Axial focus, ...).

## Instruments

Dark neutral backgrounds (the card, iris plates and camera fields are dark grey-blue, not olive grey),
so the laser light keeps its contrast and noise; light grey crosshairs and scale ticks; titles and units on
every picture. The power history shows the last 30 s on a labelled axis, log (decades of the laser
power) or linear. Nothing in the instruments shows hidden engine values; restricted modes keep the rc.2
rules.

## Responsive

Above 1180 px: bench and adjustments on the left, instruments on the right, the page fits the window.
Below 1180 px: one column, bench first, instruments in a grid. Below 760 px: compact header, mode
buttons on their own row, the bench up to 110 % of the width tall, 44 x 48 px step buttons, the camera
buttons scroll sideways, the current reading stays at the bottom of the screen.
