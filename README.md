# Solar System HD

An interactive wallpaper for [Lively Wallpaper](https://github.com/lively-community/lively) on Windows. Watch all eight planets orbit the Sun, then click Earth to see its clouds, city lights and Moon up close. The wallpaper runs offline.

![Solar System HD showing the Sun, all eight planets and the asteroid belt against the Milky Way](Solar-System-HD.png)

## Install

1. Download [Solar-System-HD.zip](https://github.com/bes1252/solar-system-hd/releases/latest/download/Solar-System-HD.zip).
2. Drag the ZIP directly into Lively Wallpaper.
3. Select **Solar System HD** in your library.

## Explore

| Action | Result |
| --- | --- |
| Click the Sun or a planet | Open a close-up with facts about the object. |
| Drag the sky | Rotate and tilt the orbital plane. |
| Drag a planet in close-up | Spin the globe and tilt its axis. |
| Scroll or use the plus and minus buttons | Zoom in or out. |
| Click empty space in a close-up | Return to the full system. |
| Move the pointer to the bottom center | Show playback speed, pause, orbit lines, labels and the calendar. |

Use **Customize** in Lively to choose a starting view, switch the asteroid belt on or off, or set a frame rate limit. The default is 30 FPS.

## How the positions work

The animated view starts with the planets spread out and speeds up their orbits. The calendar switches to **Today**, which uses the device clock and [NASA/JPL orbital elements](https://ssd.jpl.nasa.gov/planets/approx_pos.html) to estimate each planet's direction from the Sun. Both views enlarge the planets and compress distances for visibility.

## Source and credits

Open [wallpaper/index.html](wallpaper/index.html) locally to preview the wallpaper in a browser. The WebGL renderer, controls and texture data are included in the [wallpaper folder](wallpaper/).

Planet, Sun, Moon, ring and Milky Way textures come from [Solar System Scope / INOVE](https://www.solarsystemscope.com/textures/) under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). The renderer combines layers and adjusts lighting, color and orientation. See [Credits.txt](wallpaper/Credits.txt) for the full asset list and astronomy references.
