// Signature du bailleur : on ne garde que le trait, sur fond transparent.
// Une photo ou un scan a un fond jamais tout à fait blanc (papier gris, ombre, éclairage inégal) : posé tel quel
// dans le contrat, il dessine un rectangle. Ici le fond est estimé zone par zone, puis retiré ; le trait est
// recoloré d'une seule encre et l'image est recadrée au plus près. Tout se passe sur l'appareil.
(function () {
  const LARGEUR = 1400, SORTIE = 900;
  // src : image ou canvas. Renvoie une image PNG (data URL) à fond transparent, ou '' si aucun trait n'est trouvé.
  function nettoyer(src) {
    const sw = src.naturalWidth || src.width, sh = src.naturalHeight || src.height; if (!sw || !sh) return '';
    const r = Math.min(1, LARGEUR / sw), w = Math.max(1, Math.round(sw * r)), h = Math.max(1, Math.round(sh * r));
    const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
    const cx = cv.getContext('2d'); cx.fillStyle = '#fff'; cx.fillRect(0, 0, w, h); cx.drawImage(src, 0, 0, w, h);
    const im = cx.getImageData(0, 0, w, h), px = im.data, n = w * h, L = new Float32Array(n);
    for (let i = 0; i < n; i++) L[i] = 0.299 * px[4 * i] + 0.587 * px[4 * i + 1] + 0.114 * px[4 * i + 2];
    // Fond local : dans chaque case, la luminosité des points les plus clairs (le papier), le trait étant minoritaire.
    const c = Math.max(8, Math.round(Math.max(w, h) / 28)), gw = Math.ceil(w / c), gh = Math.ceil(h / c), fond = new Float32Array(gw * gh), hist = new Uint32Array(256);
    for (let gy = 0; gy < gh; gy++) for (let gx = 0; gx < gw; gx++) {
      hist.fill(0); let tot = 0;
      for (let y = gy * c, y2 = Math.min(h, y + c); y < y2; y++) for (let x = gx * c, x2 = Math.min(w, x + c); x < x2; x++) { hist[L[y * w + x] | 0]++; tot++; }
      let k = 255, s = 0; const cible = tot * 0.2; while (k > 0 && (s += hist[k]) < cible) k--;
      fond[gy * gw + gx] = Math.max(k, 1);
    }
    const fondEn = (x, y) => { // interpolation entre les centres des cases
      const fx = Math.min(gw - 1, Math.max(0, x / c - 0.5)), fy = Math.min(gh - 1, Math.max(0, y / c - 0.5));
      const x0 = fx | 0, y0 = fy | 0, x1 = Math.min(gw - 1, x0 + 1), y1 = Math.min(gh - 1, y0 + 1), ax = fx - x0, ay = fy - y0;
      return (fond[y0 * gw + x0] * (1 - ax) + fond[y0 * gw + x1] * ax) * (1 - ay) + (fond[y1 * gw + x0] * (1 - ax) + fond[y1 * gw + x1] * ax) * ay;
    };
    // Noirceur de chaque point par rapport au papier autour de lui.
    const d = new Float32Array(n), hd = new Uint32Array(1001);
    for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i++) { const v = 1 - L[i] / fondEn(x, y); d[i] = v > 0 ? v : 0; hd[Math.min(1000, (d[i] * 1000) | 0)]++; }
    let k = 1000, s = 0; while (k > 0 && (s += hd[k]) < n * 0.004) k--;
    const ref = k / 1000; if (ref < 0.08) return ''; // rien de plus sombre que le papier
    const bas = Math.max(0.06, ref * 0.28), haut = Math.max(bas + 0.05, ref * 0.62), a = new Float32Array(n);
    let R = 0, G = 0, B = 0, m = 0;
    for (let i = 0; i < n; i++) {
      let t = (d[i] - bas) / (haut - bas); t = t < 0 ? 0 : t > 1 ? 1 : t; a[i] = t * t * (3 - 2 * t);
      if (t >= 1) { R += px[4 * i]; G += px[4 * i + 1]; B += px[4 * i + 2]; m++; }
    }
    if (!m) return '';
    // Une seule encre : la teinte moyenne du trait (un stylo bleu reste bleu), assombrie si elle est pâle.
    R /= m; G /= m; B /= m; const lum = 0.299 * R + 0.587 * G + 0.114 * B, f = lum > 70 ? 70 / lum : 1; R *= f; G *= f; B *= f;
    // Points isolés (grain du papier, poussières) : un point sans voisin marqué est effacé.
    const fort = (x, y) => x >= 0 && y >= 0 && x < w && y < h && a[y * w + x] > 0.5;
    const col = new Uint32Array(w), lig = new Uint32Array(h);
    for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i++) {
      if (a[i] <= 0) continue;
      let v = 0; for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) if (fort(x + dx, y + dy)) v++;
      if (v < 4) a[i] = 0; else if (a[i] > 0.5) { col[x]++; lig[y]++; }
    }
    let x0 = 0, x1 = w - 1, y0 = 0, y1 = h - 1;
    while (x0 < x1 && col[x0] < 2) x0++; while (x1 > x0 && col[x1] < 2) x1--; while (y0 < y1 && lig[y0] < 2) y0++; while (y1 > y0 && lig[y1] < 2) y1--;
    if (x1 - x0 < 8 || y1 - y0 < 4) return '';
    const mg = Math.round(Math.max(x1 - x0, y1 - y0) * 0.03) + 2; x0 = Math.max(0, x0 - mg); y0 = Math.max(0, y0 - mg); x1 = Math.min(w - 1, x1 + mg); y1 = Math.min(h - 1, y1 + mg);
    for (let i = 0; i < n; i++) { px[4 * i] = R; px[4 * i + 1] = G; px[4 * i + 2] = B; px[4 * i + 3] = Math.round(a[i] * 255); }
    cx.clearRect(0, 0, w, h); cx.putImageData(im, 0, 0);
    const bw = x1 - x0 + 1, bh = y1 - y0 + 1, e = Math.min(1, SORTIE / bw, 420 / bh), out = document.createElement('canvas');
    out.width = Math.max(1, Math.round(bw * e)); out.height = Math.max(1, Math.round(bh * e));
    const ox = out.getContext('2d'); ox.imageSmoothingQuality = 'high'; ox.drawImage(cv, x0, y0, bw, bh, 0, 0, out.width, out.height);
    return out.toDataURL('image/png');
  }
  function depuisUrl(url) { return new Promise((ok) => { const img = new Image(); img.onload = () => { try { ok(nettoyer(img)); } catch (e) { ok(''); } }; img.onerror = () => ok(''); img.src = url; }); }

  // Signature tracée au doigt : un trait lissé, sur un canvas blanc, nettoyé ensuite comme une image.
  function bloc(cv) {
    const cx = cv.getContext('2d'); let pts = null, vide = true;
    const taille = () => { const b = cv.getBoundingClientRect(), k = Math.max(2, window.devicePixelRatio || 1); cv.width = Math.round(b.width * k); cv.height = Math.round(b.height * k); effacer(); };
    const effacer = () => { cx.fillStyle = '#fff'; cx.fillRect(0, 0, cv.width, cv.height); vide = true; };
    const pos = (ev) => { const b = cv.getBoundingClientRect(); return { x: (ev.clientX - b.left) * cv.width / b.width, y: (ev.clientY - b.top) * cv.height / b.height }; };
    const style = () => { cx.strokeStyle = cx.fillStyle = '#16233f'; cx.lineWidth = cv.width / 150; cx.lineCap = cx.lineJoin = 'round'; };
    cv.addEventListener('pointerdown', (ev) => { ev.preventDefault(); try { cv.setPointerCapture(ev.pointerId); } catch (e) { /* sans importance */ } const p = pos(ev); pts = [p]; style(); cx.beginPath(); cx.arc(p.x, p.y, cx.lineWidth / 2, 0, 7); cx.fill(); vide = false; });
    cv.addEventListener('pointermove', (ev) => {
      if (!pts) return; ev.preventDefault(); pts.push(pos(ev)); const k = pts.length; if (k < 3) return;
      const p0 = pts[k - 3], p1 = pts[k - 2], p2 = pts[k - 1], mid = (u, v) => ({ x: (u.x + v.x) / 2, y: (u.y + v.y) / 2 }), m1 = k === 3 ? p0 : mid(p0, p1), m2 = mid(p1, p2);
      style(); cx.beginPath(); cx.moveTo(m1.x, m1.y); cx.quadraticCurveTo(p1.x, p1.y, m2.x, m2.y); cx.stroke();
    });
    const fin = () => { if (pts && pts.length > 1) { const p1 = pts[pts.length - 2], p2 = pts[pts.length - 1]; style(); cx.beginPath(); cx.moveTo((p1.x + p2.x) / 2, (p1.y + p2.y) / 2); cx.lineTo(p2.x, p2.y); cx.stroke(); } pts = null; };
    cv.addEventListener('pointerup', fin); cv.addEventListener('pointercancel', fin);
    return { taille, effacer, vide: () => vide, image: () => (vide ? '' : nettoyer(cv)) };
  }
  window.Signature = { nettoyer, depuisUrl, bloc };
})();
