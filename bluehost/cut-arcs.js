// Millimetres in sheet coordinates, independent of artwork rotation and bleed.
function drawCutArcs(ctx, jig, unit, feed = 0) {
  if (!['round-35-a4', 'round-55-a4', 'circle-130-strip-mix'].includes(jig?.id)) return;
  const circles = jig.cells.filter(c => c.shape === 'circle');
  const left = Math.min(...circles.map(c => c.x));
  ctx.save();
  ctx.scale(unit, unit);
  ctx.setLineDash([]);
  ctx.strokeStyle = '#ffff00';
  ctx.lineWidth = 0.25;
  ctx.lineCap = 'butt';
  for (const c of circles) {
    if (c.x !== left) continue;
    const r = c.width / 2, halfAngle = 5 / r;
    ctx.beginPath();
    ctx.arc(c.x + r, c.y + r + feed, r, Math.PI - halfAngle, Math.PI + halfAngle);
    ctx.stroke();
  }
  ctx.restore();
}

function printNameText(recipient, orderer) {
  const names = [recipient, orderer].map(s => s.normalize('NFC').trim());
  if (names.some(s => Array.from(s).length > 32 || /[\u0000-\u001f\u007f]/.test(s)))
    throw Error('이름은 각각 32자 이내로 입력해 주세요.');
  return [...new Set(names.filter(Boolean))].join('·');
}

// Keep the printed ink inboard. Test every chunk in the same translated
// coordinate system, including when the name spans two 32-character boxes.
function rightLabelBox(rust, rows, width, height, text, mixed = false) {
  const count = Array.from(text).length, data = new Float32Array(rows);
  const p = rust.ccwork_alloc(Math.max(1, data.byteLength)), q = rust.ccwork_alloc(24);
  try {
    if (!p || !q) throw Error('이름을 표시할 공간을 확인할 수 없습니다.');
    function check(n, length) {
      if (rust.ccwork_label_box(width, height, n, p, length, q) !== 24) return null;
      return Array.from(new Float32Array(rust.memory.buffer, q, 6));
    }
    const base = check(Math.min(32, count), 0);
    if (!base) throw Error('이름을 표시할 수 없습니다.');
    const topEdge = Math.max(8, base[1]);
    // Use the gap between the circle and the short strip on mixed sheets.
    for (const top of [topEdge, topEdge+6]) for (const center of mixed ? [145] : [width - 8]) {
      const dx = center - base[0] - base[2]/2;
      if (center + base[2]/2 > width - 5) continue;
      let clear = true;
      for (let start = 0; start < count; start += 32) {
        const dy = top - base[1] + start * base[5];
        for (let i = 0; i < data.length; i += 5) {
          data[i+1] = rows[i+1] - dx;
          data[i+2] = rows[i+2] - dy;
        }
        new Float32Array(rust.memory.buffer, p, data.length).set(data);
        const part = check(Math.min(32, count - start), data.byteLength);
        if (!part || part[1] + dy + part[3] > height - 5) { clear = false; break; }
      }
      if (clear) return [base[0]+dx,top,...base.slice(2)];
    }
    throw Error('이름과 그림·재단 영역이 겹칩니다. 오른쪽 상단에 여백을 확보해 주세요.');
  } finally {
    if (q) rust.ccwork_free(q);
    if (p) rust.ccwork_free(p);
  }
}
