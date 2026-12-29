# OpticEZ RC.3: mechanical models of the 3D bench

The 3D bench is drawn from code only: `src/ui/hardware.js` (mirror mounts, posts, post holders and
clamping forks, the breadboard, the laser, the fiber launch, the meter console, the viewing card) and
`src/ui/optomech.js` (everything else). No model files and no vendor CAD are used. Every part is
original generic geometry. Sizes follow the ranges of common catalogue parts so that a student who
later stands at a real bench recognises them; they are not copies of any one product.

All sizes are in millimetres. Local frame of every part: origin on the beam axis, +z towards the
incoming light, +x to the engine's "right" (u), +y up. The beam is 100 mm above the table.

## What moves, and why it is never a hint

The drawing only follows the knobs. A screw turns by `turns x 360 degrees`; a fine screw also advances
by `turns x pitch`; a plate, stage or ring moves by the engine's own gain per turn (table below). The
hidden start error of an attempt is never drawn on the hardware, so looking at a mount tells nothing
that the instruments do not. A labelled teaching option draws screw-driven movement 3 times larger
(off by default). In the Exam the beam, the light spots on mirrors and irises and the see-through
housing are switched off.

| Knob | Drawn as | Drawn movement per turn | Engine gain per turn |
|---|---|---|---|
| m1h m1v m2h m2v mh mv mbh mbv bsh bsv cmh cmv lh lv oh ov | 100 TPI screw on a kinematic mount, 25 mm arm (50 mm for the 2 inch option) | plate tilt pitch/arm = 10.16 mrad | 10.16 mrad mirror tilt |
| lx ly l2x l2y phx phy | lead screw of a two-axis translation mount | cell shift 0.254 mm | 0.254 mm |
| fz | side screw of the fiber launch slide | 0.254 mm along the beam | 0.254 mm |
| sp l1z l2z arm | micrometer of a crossed-roller stage | engine gain (0.5 mm, 50 um) | same |
| lz | fine screw of the spatial-filter lens slide | 0.254 mm | 0.254 mm |
| rz cz | pinion knob of a dovetail rail carriage | engine gain (25 mm, 5 mm), never magnified | same |
| qwp hwp | worm screw of a rotation mount, engraved degree ring | 5 degrees | 5 degrees |
| aomt | tangent-arm screw of the AOM turntable, 25 mm arm | pitch/arm = 10.16 mrad | 10.16 mrad |

Positive turns are clockwise seen from the knob's handle, as on a real bench.

## Kinematic mirror mount (all levels)

Two black-anodised plates, 8 mm (moving) and 9 mm (fixed), 3 mm gap; two springs between them; a
steel pivot ball in one top corner, the H screw in the other top corner and the V screw below the
pivot, 25 mm from it (the arm). Black knurled knobs with metal collars and hex sockets on 100 TPI
screws in bronze bushings. The mirror is a 1 inch (or 2 inch) disc, 6 mm thick, held by a nylon-tip
setscrew. Variants: `optic: 'splitter'` (a coated plate, the fixed plate cut away where the light passes
at 45 degrees; Level 9 BS2) and `optic: 'open'` (square plates with a free bore for a lens or an
objective; Levels 3 and 6).

### Pivot: drawn mount against the engine

The engine tilts each mirror about the centre of its surface. A real corner-pivot mount, as drawn, tilts
it about the ball: the mirror centre then also moves. With the ball at x = 12.5 mm, y = 12.5 mm and
7.9 mm behind the surface (1 inch mount, 25 mm arm; the 2 inch mount scales x and y to 25 mm):

* a tilt t moves the centre by t x 12.5 mm along the mirror normal and t x 7.9 mm sideways, per axis;
* at the full screw travel of 3 turns (t = 30.5 mrad for the 25 mm arm, 15.2 mrad for the 50 mm arm)
  this is at most 0.38 mm along the normal and 0.24 mm (0.12 mm) sideways per axis, 0.76 mm along the
  normal with both axes at full travel;
* on a fold mirror at 45 degrees that normal shift would move the reflected beam sideways by up to
  1.41 x 0.38 = 0.54 mm per axis. The engine leaves this out (its beam turns about the mirror centre).

So the drawing and the engine differ by at most 0.76 mm at the mirror surface, only at the ends of the
travel. Near alignment (a few tenths of a turn) the difference is below 0.05 mm, which is below what the
3D view can show. The Michelson mount (Level 8) already has the 12.5 mm lever in the engine; the lens
tilt of Level 3 pivots about the lens middle in the engine; the objective of Level 6 pivots 30 mm behind
the back aperture in the engine; the drawn plates pivot at their corner ball. These are drawing
approximations, not physics changes.

## Posts and table

12.7 mm stainless posts in 25 mm black post holders with a quarter-turn lock knob; a clamping fork
with a 24 to 53 mm slot. The fork arm is always turned towards a real M6 hole of the 25 mm grid 29 to
50 mm from the post, and its cap screw stands in that hole. The breadboard is drawn with countersunk
tapped holes on the 25 mm grid and is sized to what is on it.

## The other parts

| Part | Levels | Drawn as | Reference class |
|---|---|---|---|
| Iris | 1, 2, 3 | ring-actuated diaphragm, 10 overlapping leaves leaving the engine's hole, lever | 25 mm iris diaphragms |
| Power sensor | 1, 10, 11, 12, 13 | 9.5 mm aperture head, cable to the console | photodiode power sensors |
| Rail and carriage | 2, 11, 13 | 40 mm dovetail rail with rack and scale, carriage with pinion knob and lock | dovetail optical rails |
| Lens holder | 4, 5, 10, 11, 13 | cell with a true plano-convex lens (front radius (n-1)f, engine thickness), retaining ring with two spanner slots, locking setscrew | fixed lens mounts, SM1 cells |
| XY translation mount | 3, 4 | floating cell in a square frame, two lead screws on the right and top, spring caps opposite | two-axis lens translators |
| Linear stage | 4, 5, 8 | crossed-roller stage with micrometer (graduated barrel and thimble) | 1 inch travel micrometer stages |
| Camera | 3, 4, 5 | C-mount body with cooling fins and a visible sensor | machine-vision cameras |
| Shear plate | 4, 5 | wedged plate at 45 degrees in an open box, diffusing screen with a line on top | shearing interferometers |
| Galvo | 5 | mirror on the motor shaft, motor in a clamp, cable | single-axis galvanometer scanners |
| Objective | 6 | RMS-thread objective with colour band, knurled ring and front lens, in an open kinematic plate; slide at the focus | finite / infinite conjugate objectives |
| Fiber launch | 7 | cage plates and rods, coupling lens with retaining ring, FC/PC connector on a slide with a side focus screw, yellow patch cable to the console | fiber ports and launch systems |
| Beam splitter cube | 8, 9, 12, 13 | cube with the coating diagonal on a platform with a clamp arm | cube mounts |
| Viewing screen | 2, 8, 9 | white card with a millimetre cross on a clamp | alignment targets |
| Spatial filter | 10 | small lens on a slide with a fine focus screw; pinhole foil in a two-axis mount | spatial filter systems |
| Fabry-Perot cavity | 11 | two concave mirrors (engine radius) on three rods, piezo ring on the exit, cables | scanning Fabry-Perot interferometers |
| Rotation mount | 12, 13 | worm-driven ring with a 360 degree scale, fast-axis marks on the plate | precision rotation mounts |
| AOM | 13 | housing with crystal window, SMA input and RF cable, on a tangent-arm turntable | free-space AOMs |
| Cat's eye | 13 | lens and mirror mount on one rail carriage | - |

## See-through housing (teaching aid)

In the Display menu. It makes the metal round the optics of the coupler, lenses and filters a faint
outline so that the lens, the fiber facet and the light path inside can be seen. It shows only what is
already drawn (no hidden values) and is switched off in the Exam.

## Reflections

Each mirror is drawn from a camera reflected in its own plane, with the near plane laid in the mirror,
cropped to the mirror (128 to 1024 pixels by its size on the screen) and brought up to date when the view
or a part moves: at most one mirror a frame while moving (every third frame on Medium), all once it
rests. The beam, the light spots and the labels are left out of the reflections, so a mirror never
shows a beam path of its own. Low quality uses the studio environment only. Limits: one bounce (a mirror
seen in a mirror shows the environment); the glass of lenses and splitters reflects the environment, not
the bench; light passing through glass is not bent in the drawing.
