/* Each landmark uses the original renderer's box, beam and facade primitives. */
window.MidnightArchitecture = function ({ block, beam, facade, front }, landmarks) {
  const stone = [.12, .17, .25];
  const glass = [.052, .090, .15];
  const casing = [.21, .27, .34];
  const dark = [.026, .041, .063];

  for (const site of landmarks) {
    const { x, z, color, screen } = site;
    const box = (dx, y, dz, ...rest) => block(x + dx, y, z + dz, ...rest);
    const strip = (dx, y, dz, ...rest) => front(x + dx, y, z + dz, ...rest);
    const girder = (a, b, ...rest) => beam(
      [x + a[0], a[1], z + a[2]], [x + b[0], b[1], z + b[2]], ...rest,
    );
    function slab(base, height, width, depth, dx = 0, dz = 0, finish = glass) {
      box(dx, base + height / 2, dz, width, height, depth, finish, 1);
    }

    function floors(dx, bottom, top, width, dz) {
      for (let y = bottom; y <= top; y += .95) {
        strip(dx, y, dz, width, .045, casing, 1);
        for (let k = 0; k < 6; k++) {
          if ((Math.round(y * 9) + k * 3) % 7 > 3) continue;
          const tone = (k + Math.round(y)) % 7 === 0 ? [.84, .72, .53] : color;
          strip(dx + (k - 2.5) * width / 6, y + .27, dz + .015, width * .1, .15, tone, 2);
        }
      }
    }

    // Luminous vertical fins on the street-facing side, plus front mullions.
    function fins(width, depth, top) {
      for (let i = -2; i <= 2; i++) {
        box(i * width / 5, top / 2, depth / 2 + .105, .095, top, .23, stone, 1);
        if (i % 2 === 0) strip(i * width / 5, top / 2, depth / 2 + .233, .035, top, color, 3);
      }
      const side = Math.sign(x);
      for (let i = -2; i <= 2; i++) {
        facade(x - side * (width / 2 + .035), top * .52, z + i * depth / 5,
          .055, top * .9, color, i % 2 ? 2 : 3, side);
      }
    }

    switch (site.form) {
      case 'spire':
        slab(0, 29, 10.4, 8.7, 0, 0, stone);
        floors(0, 3, 29, 9.4, 4.37);
        fins(10.4, 8.7, 29);
        for (let tier = 0; tier < 5; tier++) {
          const y = 29 + tier * 2.48;
          const w = 8.7 - tier * 1.38;
          const d = 7.6 - tier * 1.24;
          slab(y, 2.5, w, d, 0, 0, tier % 2 ? glass : casing);
          strip(0, y + .2, d / 2 + .03, w * .93, .085, color, 3);
        }
        girder([0, 41, 0], [0, 51, 0], .13, .13, casing, 1);
        box(0, 50.8, 0, .23, .18, .23, [.91, .52, .54], 2);
        break;

      case 'terraces':
        slab(0, 26, 10.2, 8.6, 0, 0, stone);
        floors(0, 2, 26, 9.3, 4.32);
        fins(10.2, 8.6, 26);
        for (let tier = 0; tier < 4; tier++) {
          const y = 26 + tier * 2.52;
          const w = 10.2 - tier * 1.68;
          const d = 7.8 - tier * 1.1;
          slab(y, 2.52, w, d, -.42 * tier, -.48 * tier);
          slab(y, .36, w + .58, d + .34, -.42 * tier, -.48 * tier, casing);
          strip(-.42 * tier, y + .08, (d + .34) / 2 - .48 * tier + .02, w + .28, .07, color, 3);
          floors(-.42 * tier, y + .7, y + 2.15, w * .91, d / 2 - .48 * tier + .025);
        }
        break;

      case 'split':
        slab(0, 23, 10.4, 8.7);
        floors(0, 2, 22, 9.7, 4.37);
        for (const [dx, top] of [[-2.9, 39], [2.75, 33.8]]) {
          slab(17, top - 17, 4.65, 7.5, dx, -.4, stone);
          floors(dx, 19, top - 1, 4.2, 3.38);
          for (const edge of [-2.15, 2.15]) {
            strip(dx + edge, (top + 17) / 2, 3.41, .075, top - 17, color, 3);
          }
          box(dx, top, -.4, 4.75, .23, 7.58, casing, 1);
        }
        for (const y of [27.1, 31.7]) {
          box(0, y, .2, 3.2, 1.2, 4.9, casing, 1);
          strip(0, y, 2.67, 3, .43, color, 2);
        }
        break;

      case 'cantilever':
        slab(0, 32, 7.5, 8, 0, 0, stone);
        floors(0, 2, 28, 7.2, 4.02);
        fins(7.5, 8, 22);
        slab(21.4, 6.8, 10.7, 8.7);
        slab(29, 5.1, 12.2, 7.8, -.7, -.4);
        slab(34.1, 5.1, 12.2, 7.8, 1.45, -.4, stone);
        slab(39.2, 2.9, 8.9, 6.3, 3, -.85);
        for (const [dx, y, w] of [[-.7, 29, 12.2], [1.45, 34.1, 12.2], [3, 39.2, 8.9]]) {
          strip(dx, y + .35, y === 39.2 ? 2.34 : 3.57, w, .095, color, 3);
          floors(dx, y + .75, y + (y === 39.2 ? 2.1 : 4.8), w * .92, y === 39.2 ? 2.32 : 3.53);
        }
        for (const side of [-1, 1]) {
          girder([side * 3.4, 13, 3.9], [side * 5.15, 22, 4.27], .23, .25, casing, 1);
          girder([side * 3.4, 13, 4.07], [side * 5.15, 22, 4.44], .06, .06, color, 3);
        }
        break;
    }

    if (screen) {
      const { y, front: depth, w, h } = screen;
      box(0, y, depth - .15, w + .45, h + .47, .29, dark, 1);
      strip(0, y, depth - .002, w, h, glass, 1);
      for (const edge of [-1, 1]) {
        strip(0, y + edge * (h / 2 + .085), depth + .009, w + .26, .045, color, 3);
        strip(edge * (w / 2 + .10), y, depth + .009, .045, h + .14, color, 3);
      }
    }
  }
};
