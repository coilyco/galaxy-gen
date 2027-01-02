# Simulation probes

Native probes that run the same kernel as the site, with no browser in the loop.

## Radial light profile

`just radial-profile [ticks] [size] [seed] [scenario 0-3] [fade_end]` prints the resolved star
layer's light per ring of `disk_r`, weighted the way `drawStars` weights it, plus the 99th and
99.9th percentile star radius. Use it to check the outer edge of the star layer before changing
the star fade, rather than sampling screenshots by hand (COI-621). `fade_end` tries a candidate
fade without a browser.
