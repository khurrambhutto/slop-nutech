// Original screen prints for the framed west walls.
export function hills(paint, tea = false) {
  return paint(1024, 576, (c, w, h) => {
    c.fillStyle = "#f3dfb4";
    c.fillRect(0, 0, w, h);
    c.fillStyle = "#dc7741";
    c.beginPath();
    c.arc(730, 204, 108, 0, Math.PI * 2);
    c.fill();
    for (const [i, col] of [
      "#d2aa74",
      "#7d9485",
      "#40736c",
      "#124b46",
      "#123338",
    ].entries()) {
      c.fillStyle = col;
      c.beginPath();
      c.moveTo(0, h);
      for (let x = 0; x <= w; x += 4) {
        const k = x * 0.005 + i * 1.331;
        c.lineTo(
          x,
          233 +
            62 * i +
            Math.sin(k) * 69 +
            Math.sin(k * 3) * 25 +
            Math.sin(k * 9) * 7 +
            Math.sin(k * 31) * 2,
        );
      }
      c.lineTo(w, h);
      c.fill();
    }
    c.fillStyle = "#123338";
    c.font = "bold 52px Georgia";
    c.fillText(tea ? "Tea on campus" : "Margalla Hills", 60, 92);
    c.font = "24px Arial";
    c.fillText("I S L A M A B A D", 61, 140);
    if (tea) {
      c.fillStyle = "#f3dfb4";
      c.beginPath();
      c.ellipse(736, 502, 145, 17, 0, 0, Math.PI * 2);
      c.fill();
      c.beginPath();
      c.arc(736, 378, 117, 0, Math.PI);
      c.fill();
      c.lineWidth = 13;
      c.strokeStyle = "#f3dfb4";
      c.beginPath();
      c.arc(852, 413, 39, 0, Math.PI * 2);
      c.stroke();
      c.lineCap = "round";
      c.lineWidth = 7;
      for (let x of [703, 735, 767]) {
        c.beginPath();
        c.moveTo(x, 351);
        c.bezierCurveTo(x + 38, 323, x - 36, 316, x, 274);
        c.stroke();
      }
    }
    c.strokeStyle = "#fffbed76";
    c.lineWidth = 3;
    c.strokeRect(18, 18, w - 36, h - 36);
  });
}
