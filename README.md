<div align="center">

<img src="docs/images/mark.svg" width="72" height="72" alt="">

# Gridfinity Organizer Builder

Lay out boxes on a base, fill them with click-in inserts, and save a ready Bambu Studio project.<br>
In the browser. Nothing to install.

**[Open the builder](https://edignot.github.io/gridfinity-organizer-builder/)**

[Quick start](#quick-start) · [What you can build](#what-you-can-build) · [Printers and filaments](#printers-and-filaments) · [Status](#status) · [Development](#development) · [License](#license)

<br>

<picture>
  <source media="(prefers-reduced-motion: reduce)" srcset="docs/images/builder.webp">
  <img src="docs/images/demo.webp" width="100%" alt="Boxes are drawn on a base and pulled larger at a corner, filled with red inserts and built with light walls; the base is pulled larger and prints in parts, and the print window opens.">
</picture>

</div>

[Gridfinity](https://gridfinity.xyz) is a free storage system: boxes stand on a base with a grid of 42 × 42 mm cells, and can be rearranged at any time. This builder makes the boxes, the base, and inserts that click into the boxes.

## Quick start

You need a computer with Chrome, [Bambu Studio](https://bambulab.com/en/download/studio) 2.9 or newer or another slicer, and a 3D printer.

1. **[Open the builder](https://edignot.github.io/gridfinity-organizer-builder/)** in Chrome. To use it offline, download [`index.html`](index.html) and open that file.
2. **Choose your printer**, its nozzle and the filament, on the left. It starts with PETG.
3. **Press Start empty** to clear the example. Drag over free cells to make a box, and choose its height on the right.
4. **Click a space in the box** and choose what goes in, for example a grid or lanes. For pliers and other long tools, click a wall first to take it out.
5. **Press Print…**, choose the pieces, and save the file. Open it in Bambu Studio, check that the filament is the one in your printer, and slice. On a Mac, if a double-click does nothing while Bambu Studio is open, use **File > Open** there or drop the file into its window: macOS holds back files from a browser.

> [!TIP]
> This is an early version, so print one box with one insert first: press **None** in the print window, then **+** at the two pieces. It takes a few hours instead of days, and shows whether the insert holds firmly in the box.

## What you can build

<table>
<tr>
<td width="50%" valign="top">
<img src="docs/images/desk.webp" alt="Black boxes with red inserts on a desk with a monitor"><br>
<b>Boxes of any shape.</b> Three heights, 35, 70 and 105 mm. Walls inside the box come out all at once, several in one go, or one by one.
</td>
<td width="50%" valign="top">
<img src="docs/images/drawer.webp" alt="The same boxes in the open drawer of a red tool chest"><br>
<b>In its place.</b> Look at the set in the drawer of a tool chest, on a desk or on a metal shelf, from every side. Type in the size of your drawer or shelf, and choose the colours.
</td>
</tr>
<tr>
<td width="50%" valign="top">
<img src="docs/images/base-parts.webp" alt="A base of 9 by 7 cells cut into four parts on three plates"><br>
<b>Bases up to 50 × 50 cells.</b> A base larger than the print bed is cut into parts, by itself or where you want it. Every part has a red frame, and small connection pins hold them together.
</td>
<td width="50%" valign="top">
<img src="docs/images/print.webp" alt="The print window with a list of pieces, the choice of plates and every plate from above"><br>
<b>Plates that are ready.</b> Every piece is placed, with time and weight, and the screws or magnets to buy are counted. Print all of it, or only what is missing.
</td>
</tr>
</table>

All sizes can be shown in millimetres or in inches: the switch is at the top. The print files are always in millimetres.

### Boxes

The settings on the left count for all boxes. To change a single one, choose it and press **Own** at the end of the right panel; **As all boxes** takes it back.

<img src="docs/images/light.webp" width="100%" alt="A standard box and a light box, cut open. The light one has thinner walls and a hollow foot with ribs.">

| Walls | What it is |
|---|---|
| 0.8 Light | Thicker only around the click and at the floor. With ribs under the inserts it takes about 30 % less filament: a box of 2 × 2 cells, 70 mm high, with one insert, 35 g instead of 50 g; an empty one 43 g. |
| 1.0 Medium | Between the two |
| 1.2 Standard | 2.9 mm between two spaces |
| 1.6 Heavy | Four lines, only around spaces without an insert. Such a space takes no insert later: it needs the room. |

The first three take the same inserts, and all four fit the same bases, so you can mix them. Thinner walls give way more: an insert holds a little less firmly in a light box, most of all in large boxes without walls inside.

**Box bottom** sets what is below the floor:

<img src="docs/images/floors.webp" width="100%" alt="Four boxes from above: closed floor with holes, closed floor without holes, ribs, and the classic hollow bottom.">

| Setting | Choices |
|---|---|
| Floor | **Closed**: flat, on feet with infill. **Ribs under inserts**, **Ribs everywhere**: hollow feet with ribs. **Classic hollow**: the bottom follows the feet, as in many Gridfinity boxes; a space with an insert gets ribs, so the insert stands on something. |
| Solid layers | 3, 4 or 5 |
| Push-out holes | None, under inserts, or all. An insert is pushed out through them from below. |
| Infill | 10 to 50 %, for the closed feet and the thick walls between two spaces |
| Holes below | For M3 screws or for magnets of 6 × 2 mm, at the outer corners or in every cell, or none |

**Stackable** gives a box the usual Gridfinity rim, so another box of the same outline stands in it. The box gets 3.8 mm higher. The rim makes the opening smaller, so a stackable box takes no inserts; a box with inserts keeps its plain rim.

<img src="docs/images/stack.webp" width="100%" alt="Two stackable boxes on top of each other, cut open: the feet of the upper one stand in the rim of the lower one.">

### Bases

| Base | What it is |
|---|---|
| Screws | Boxes stand in it and can be screwed on from below with M3 × 6 countersunk screws |
| Magnets | Takes magnets of 6 × 2 mm, glued in from above, one under each magnet of a box |
| Open frame | A light frame; the boxes only stand in it |
| No base | For a Gridfinity base you already have |

Choosing screws or magnets for the boxes sets the base to the same. Changing only the base leaves the boxes as they are, and the page says when the two don't match.

**Connections: Built in** gives every edge pockets for connection pins, pushed in from below. A base in several parts gets as many pins as it needs; to join another base later, tick **Connection pin, to join another base** in the print window.

### Inserts

| Insert | Made for |
|---|---|
| 5 × 5 grid | Short screwdrivers, hex keys |
| 4 × 4 grid | Hooks, pencils, fineliners |
| 3 × 3 grid | Pens, tweezers, long screwdrivers |
| 2 × 2 grid | Markers, zip ties |
| 5 lanes, 3 lanes | Rulers, scissors, paper knives |
| Half and half | Pencils on one side, a ruler or knife on the other. Set columns and rows of each half, and pull the wall between them |
| Pliers saddle | Pliers and cutters, hung over a ridge. Needs at least two cells without a wall between them; 2 × 2 cells hold up to 5 pairs. |
| Own fields | 1 to 12 columns and rows; 1 × 1 is an open tray |

A grid keeps its number of slots when the space is larger: a 5 × 5 grid in 2 × 2 cells has 25 wide slots. Choose **per cell** for 5 × 5 narrow slots in every cell. Every size is shown in cells and in millimetres or inches.

**Sturdiness** sets how an insert is built. In a large space the walls of an insert are long, and their free ends give way under a finger.

<img src="docs/images/sturdy.webp" width="100%" alt="The same insert four times, seen from the side: open wall ends, T-shaped ends, joined ends with pointed windows, closed all around.">

| | Walls | Wall ends | Floor |
|---|---|---|---|
| Light | 1.2 mm, 0.84 mm between narrow slots | Open | 4 layers |
| Strong | The same | Joined: they widen upwards and meet below the rim, printed without support | 5 layers |
| Heavy | 1.6 mm, 1.2 mm between narrow slots | Closed all around | 5 layers |

**Automatic** takes the lightest one whose walls move no more than about 2.5 mm at the top under a push of half a kilo. That is a calculation, not a measurement. Under **Details** you can set walls, ends and floor one by one.

Inserts click into the box and can be exchanged later. To take one out, push it up from below with a finger, through the hole in the floor; that needs a box with push-out holes.

### Plates

The print window opens with everything chosen, and shows every plate before you save. What you leave out counts for that one time. Three ways to fill the plates:

| Way | What it does |
|---|---|
| Fewest | One filament on each plate, and each as full as possible. The usual choice. |
| By height | Bases, boxes of one height and inserts apart, no plate over about 10 hours unless one piece alone takes longer. More plates, but less is lost if a print fails. |
| All on one | Different filaments on one plate. The printer then changes filament in every layer that has more than one, which usually takes much longer and wastes filament; the builder shows how much before you save. For Bambu Lab printers with an AMS or a second nozzle, and filaments with similar temperatures (not PETG with PLA). When it can't be done, the builder uses the fewest plates and says why. |

### Controls

| To change | Add or enlarge | Remove |
|---|---|---|
| Box | Drag over free cells | Click ×, press <kbd>Delete</kbd>, or drag it off the base |
| Size of a box | Pull a white bar or corner outward | Push it inward |
| One cell of a box, for L shapes | Choose a cell, click the round + beside it | Click the round − on it |
| Wall inside a box | Click the dotted line | Click the wall |
| Base | Pull a grey bar or corner, on any side, or use + | Push it back, or use − |
| Cut in the base | Drag over cells under **Base parts** | Click the red line |

<kbd>Ctrl</kbd> <kbd>Z</kbd> or <kbd>⌘</kbd> <kbd>Z</kbd> takes back any step of the design, as long as the page is open.

## Printers and filaments

| Choice | What the builder offers |
|---|---|
| **Bambu Lab** | X1, X1 Carbon, X1E, X2D, P1P, P1S, P2S, P3C, A1, A1 mini, A2L, H2S, H2D, H2D Pro, H2C, H3C. You get one Bambu Studio project with all plates, or several in a ZIP file if there are more than 36 plates. |
| **Other brands** | Enter the size of the bed. You get a ZIP file with one 3MF file per plate, for any slicer, and `settings.txt` with the settings to type in. |
| **Nozzles** | 0.4 and 0.6 mm |
| **Filaments** | PETG, PETG with fibres, PLA, ASA, ABS, or your own with the temperatures from its label |
| **Settings** | 0.20 mm layers, no supports. For Bambu Lab printers they are saved in the project. |
| **Print speed** | Standard, Fast or Fastest, see below |

Boxes, inserts and base can each have their own filament and colour. ASA and ABS need a closed chamber: they are left out for the open Bambu Lab printers (P1P, A1, A1 mini, A2L), and for other brands you decide.

**Print speed** changes how fast walls and infill are printed. Layers and line widths stay the same, so pieces of every speed fit each other, and the times on the page follow.

| Speed | Time, by the slicer | What it does |
|---|---|---|
| Standard | A box of 6 × 3 cells, 105 mm high, without inner walls: 7.2 h on an X1 Carbon | Calm walls, the best surface |
| Fast | The same box: 5.4 h | Faster walls, still within the limit of the filament |
| Fastest | The same box: 5.3 h. Shortens inserts more than boxes | Melts plain PETG faster than the preset of Bambu Lab allows. Rough spots are possible, and walls can be weaker. |

On the open printers (A1, A1 mini, A2L) the gain is smaller. Fast and Fastest are new and not tested on every printer: print one small piece first, and try to bend and split its walls.

The sizes follow the [Gridfinity specification](https://gridfinity.xyz/specification/), so the pieces are meant to work with Gridfinity bases and boxes from other makers.

## Status

This is an early version. The files are checked by calculation; only some pieces have been printed so far.

| Piece | State |
|---|---|
| Box, 2 × 2 cells, 105 mm high | Printed in PETG with glass fibre on an X1 Carbon with the 0.4 mm nozzle and on an A1 mini with the 0.6 mm nozzle; both good |
| Inserts | Two earlier versions, printed in PETG, fit: the click of the first was too gentle, that of the second too hard to push out. The one used here lies between them: printed in PETG with the 0.4 mm nozzle for spaces of 6 × 3 and 6 × 2 cells, 105 mm high, and the click is right. |
| Boxes without walls inside | Printed in PETG with the 0.6 mm nozzle, 70 mm high; the long walls are stiff enough |
| Light and heavy walls, classic hollow bottom, stackable rim, holes for magnets | Not printed yet. Print one small box first. |
| Sturdier inserts | Heavy: the two large ones above, good. Strong: calculated and sliced, not printed yet |
| Print speed Fast and Fastest | Sliced for every printer, not printed yet with exactly these settings. A print with similar ones on an X1 Carbon was good, but the outer walls were rough for the first 20 mm after every start of a line, so Fastest prints them more slowly. |
| Wider lines (0.50 mm with the 0.4 mm nozzle, 0.73 mm with the 0.6 mm nozzle) and no infill where there was only a dot, both since 1 January 2027 | Sliced for every printer, not printed yet. The prints named here had lines of 0.42 and 0.62 mm. Print one small piece first. |
| Bases, connection pins, pliers saddle | Not judged yet. For a base in several parts, print the small test under **Base parts** first. |
| Inserts with the 0.6 mm nozzle, all other printers | Settings come from Bambu Studio; no finished print yet |
| Browser | Tested in Chrome, on a computer. Not made for phones. |

## Privacy

The builder works without a server and without an account. Nothing is uploaded, and there is no tracking. Your design, and the printers and filaments you add, are saved in your browser after every change. The design is also written into the address of the page, after the `#`: a bookmark keeps that version, and a link shares it. Opening a link does not lose your own design: Undo brings it back.

## Development

`index.html` is built from the files in this repository. There are no packages to install; [Node.js](https://nodejs.org) 18 or newer is enough.

```sh
npm run build   # puts everything together into index.html
npm test        # checks shapes, base parts, plates and the print file
```

| File | Purpose |
|---|---|
| `src/page.html` | The page: layout, plan, 3D view, print window |
| `src/shapes.js` | Geometry of boxes, inserts, bases and connection pins |
| `src/design.js` | The design, base parts, plates, time and weight |
| `src/project.js` | Writes the Bambu Studio project and the plain 3MF files |
| `src/scenes.js` | The drawer of the tool chest, the desk and the shelf |
| `src/data/` | Sizes, printers, filaments and print settings |
| `build.mjs`, `test/` | Puts `index.html` together; the tests |
| `vendor/` | three.js and Manifold, unchanged |

Run both commands after a change and commit `index.html` with it; the tests fail if it is out of date.

## Credits

[Gridfinity](https://gridfinity.xyz) was invented by Zack Freedman. The builder uses [three.js](https://threejs.org) for the 3D view and [Manifold](https://github.com/elalish/manifold) for the solids; the print settings were written with [Bambu Studio](https://github.com/bambulab/BambuStudio). This project is not connected with Bambu Lab.

## License

[GNU AGPL v3](LICENSE). You may use, change and share the builder. If you share a changed version or put it online, its source code has to be available under the same license. The parts of others keep their own licenses, listed in [third-party notices](THIRD_PARTY_NOTICES.md).
