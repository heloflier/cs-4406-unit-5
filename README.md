# Smart Campus 3D Visualization

Unit 5 assignment for CS 4406 Computer Graphics (University of the People).
A small three.js scene that builds on the Unit 3 campus: a library, a curved walkway, a rotunda, an entrance arch, a heliport, a glass passenger shelter and lamp posts.


## Run it

The scene uses three.js r160, loaded from esm.sh, so it needs an internet connection.

- **CodePen:** put `index.html` markup (the `#app` div and the `#hud` pre) in the HTML panel, `style.css` in the CSS panel and `main.js` in the JS panel.
- **Locally:** browsers do not load modules from `file://`, so serve the folder, for example `python -m http.server`, and open `http://localhost:8000`.

The project is a single `main.js` because a CodePen JS panel is one file, and each pen has to be self-contained.

## Files

| File | Purpose |
|---|---|
| `index.html` | the canvas container and the on-screen text box |
| `style.css` | page and text box styling |
| `main.js` | the whole scene, in numbered sections 1 to 8 |
| `screenshots/` | the output of each task, taken at the step that added it |

## Tasks and where to find them

| Task | What it shows | Section in `main.js` | Keys |
|---|---|---|---|
| 1a | Library as a polygonal mesh (hand-built triangles, deliberate winding flaw) | 5b | B, G |
| 1b | Walkway as two joined quadratic Bezier curves | 5c | K, C |
| 1c | Smooth, flat and flipped surface normals on a rotunda (mesh) and an arch (curve) | 5d | N, V |
| 2a | Canvas textures: brick, paving and the heliport marking | 5e | T |
| 2b | Transparency with `opacity` on a glass shelter | 5f | O, F |
| 2c | Brick and paving relief (bump maps) and frosted glass | 5g | R |
| 3a to 3c | Low-poly (6 sides) and high-poly (48 sides) lamp posts, drawn with instancing | 5h | H |

## Controls

| Key | Action |
|---|---|
| Drag, wheel | orbit and zoom |
| W A S D, Q E | walk, and move down or up |
| 0 to 8 | jump to a view: overview, library, walkway, rotunda, arch, heliport, shelter, shelter and path, lamps |
| B | library view: solid, solid and mesh lines, mesh lines only |
| G | switch a deliberate mesh flaw on or off |
| K | walkway detail: 2, 4, 8 or 64 pieces per curve |
| C | show or hide the Bezier control points |
| N | normals: smooth, flat, flipped |
| V | show or hide the normal arrows |
| T | textures or plain colors |
| O | step the shelter glass opacity |
| F | turn the `transparent` flag on or off |
| R | brick and paving relief and frosted glass on or off |
| H | low-poly or high-poly lamp posts |

The text box in the corner shows the current state of every toggle, the mesh counts, and for Task 3 the triangles and draw calls the renderer reports and the time per frame.

## Notes

- All textures are drawn on a canvas by code, so the project has no image files.
- Each screenshot was taken at the step that added its feature. Some show rotated views, and key 4 is a fixed camera that frames the rotunda, library, arch and walkway together.
- The relief in 2c changes the shading only. It does not add triangles.