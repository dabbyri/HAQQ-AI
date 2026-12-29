"use strict";
// Locally drawn brass balance. No web fonts, trackers or image services.
(() => {
  const ctx = document.getElementById("balance").getContext("2d");
  if (ctx) {
    ctx.scale(2, 2);
    ctx.translate(200, 176);
    const line = (points, color = "#ebcb90", width = 1.4, fill = null) => {
      const p = new Path2D(points);
      ctx.strokeStyle = color;
      ctx.lineWidth = width;
      if (fill) {
        ctx.fillStyle = fill;
        ctx.fill(p);
      }
      ctx.stroke(p);
    };
    const circle = (x, y, r, c, w = 1, fill) => {
      ctx.beginPath();
      ctx.arc(x, y, r, 0, 2 * Math.PI);
      if (fill) {
        ctx.fillStyle = fill;
        ctx.fill();
      }
      ctx.strokeStyle = c;
      ctx.lineWidth = w;
      ctx.stroke();
    };
    const gold = "#f4d49c",
      low = "#b39462",
      dark = "#12453d",
      soft = "#b3d5c330";
    for (const r of [121, 148, 153, 180]) circle(0, 0, r, soft);
    for (let i = 0; i < 96; i++) {
      ctx.rotate(Math.PI / 48);
      line(i % 4 ? "M0 -149V-152" : "M0 -145V-156", "#e5d4a87d", 0.8);
    }
    for (const [x, y, s] of [
      [-114, -96, 6],
      [130, -80, 4],
      [-133, 78, 3],
      [116, 104, 6],
      [0, -152, 5],
    ]) {
      ctx.save();
      ctx.translate(x, y);
      ctx.scale(s, s);
      line("M0 -1.6 Q.06 -.1 1 0 Q.06 .1 0 1.6 Q-.06 .1 -1 0 Q-.06 -.1 0 -1.6", gold, 0.1, gold);
      ctx.restore();
    }
    line("M-69 116H69M-51 121H51M-21 126H21", low, 1);
    line("M0 -113Q-16 -92 0 -86Q16 -92 0 -113Z", gold, 1.4, low);
    for (const sign of [1, -1]) {
      ctx.save();
      ctx.scale(sign, 1);
      line("M0 -86H4L3 58Q3 86 23 95L30 99H0", gold, 1.2, sign === 1 ? low : gold);
      line(
        "M0 -68 C40 -68 77 -42 102 -59 Q115 -67 110 -74 Q99 -84 94 -70 Q70 -61 33 -79 0 -78",
        gold,
        1.6,
        dark,
      );
      line("M13 -73 Q78 -51 100 -66", low, 1);
      circle(103, -69, 3, gold);
      line("M103 -65L59 28M103 -65V28M103 -65L147 28", gold, 1.1);
      line("M54 28H152Q103 78 54 28Z", gold, 1.7, dark);
      line("M60 33H146Q103 66 60 33", low, 1.2, low);
      line("M70 36Q103 56 136 36", gold, 1);
      circle(103, 55, 2, gold, 1, gold);
      ctx.restore();
    }
    for (const [r, f] of [
      [13, dark],
      [9, low],
      [5, gold],
    ])
      circle(0, -72, r, gold, 1.5, f);
    for (const [y, w] of [
      [-49, 9],
      [68, 9],
      [77, 11],
      [97, 32],
      [103, 42],
      [109, 54],
    ])
      line("M-" + w + " " + y + "H" + w, gold, 3.4);
  }
  const paths = [
    "M12 5v14M5 12h14",
    "M3 6h18v15H3zM7 6V3h10v3M9 13h6M12 10v6",
    "M12 6Q7 3 2 5v14q5-2 10 1q5-3 10-1V5q-5-2-10 1v14",
    "M5 10H19V21H5zM8 10V7a4 4 0 0 1 8 0v3M12 14v3",
    "M7 2H17Q19 2 19 4V20Q19 22 17 22H7Q5 22 5 20V4Q5 2 7 2ZM10 18h4",
    "M2 9L12 3L22 9H2ZM5 12v6m5-6v6m4-6v6m5-6v6M2 21h20",
    "M4 16V6Q4 3 8 3H16Q20 3 20 6V16Q20 19 17 19H7Q4 19 4 16ZM4 12H20M5 7H19M7 19v2m10-2v2M8 15h.2m7.6 0h.2",
  ];
  document.querySelectorAll(".nav-icon,.privacy-lock,.chip-emoji").forEach((n, i) => {
    n.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="' + paths[i] + '"/></svg>';
  });
})();
