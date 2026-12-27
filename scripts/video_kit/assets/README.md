# 3D model library

Free models the 3D videos can place in a scene with a script line's `"show"` option, by the names in
`manifest.json` (e.g. `{"show": [{"m": "coin", "n": 8, "layout": "stack"}]}`). Layouts: `row`, `stack`, `grid`,
`ring`. `h` sets the height in metres; `at` the [x, z] spot (the stage is at about [-0.25, 1.25]).

| folder | source | license |
|---|---|---|
| kenney-platformer | Kenney, Starter Kit 3D Platformer (github.com/KenneyNL/Starter-Kit-3D-Platformer) | models CC0; kit MIT (LICENSE.txt) |
| kenney-city | Kenney, Starter Kit City Builder (github.com/KenneyNL/Starter-Kit-City-Builder) | models CC0; kit MIT (LICENSE.txt) |
| robot | RobotExpressive by Tomás Laulhé, from the three.js examples | CC0 |

To add a model: put a .glb (with any textures it names, kept beside it) in a folder here, add a manifest entry
with its file, default height and what it can stand for, and note its license in this table. Only add CC0 or
similarly free models: this kit is published openly.
