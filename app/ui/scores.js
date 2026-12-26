/* How fast a graphics card or a processor is, roughly, from its name.
   Graphics: GTX 1060 6 GB is 100. Processors: Core i5-8400 is 100. They are estimates for comparing a PC with what a store asks for, not benchmarks. */
const SCORE = (() => {
  // one line per family: the name's pattern, then "model score" pairs. A longer model name wins over a shorter one.
  const GPU = [
    [/\brtx ?(pro ?)?/, '5090 780 5080 520 5070ti 455 5070 370 5060ti 290 5060 245 5050 170 4090 600 4080super 440 4080 430 4070tisuper 380 4070ti 350 4070super 320 4070 270 4060ti 220 4060 195 4050 150 3090ti 370 3090 340 3080ti 335 3080 300 3070ti 240 3070 225 3060ti 204 3060 170 3050 110 2080ti 235 2080super 200 2080 187 2070super 180 2070 158 2060super 160 2060 141 2050 85 a6000 330 a5000 260 a4000 190 a2000 110'],
    [/\bgtx ?/, '1080ti 215 1080 170 1070ti 155 1070 135 1060 100 1050ti 63 1050 50 1660super 131 1660ti 134 1660 117 1650super 104 1650 78 1630 50 980ti 145 980 115 970 96 960 60 950 45 titanx 145 titan 100 780ti 100 780 80 770 60 760 48 750ti 38 750 30 690 80 680 56 670 50 660ti 45 660 40 650ti 27 650 18 645 17 590 45 580 40 570 34 560ti 27 560 24 550ti 17 480 34 470 28 465 24 460 23 295 18 285 13 280 12 275 12 260 10 965m 40 860m 34 850m 28'],
    [/\bgts ?/, '450 14 250 9'],
    [/\bgt ?/, '1030 26 1010 14 740 12 730 9 710 5 640 10 630 6 620 4 440 7 430 5 240 4 220 3 9800 8 9600 6 8800 7 8600 3'],
    [/\bmx ?/, '570 48 550 40 450 32 350 28 330 26 250 26 230 20 150 24 130 15 110 12'],
    [/\brx ?(vega ?)?/, '9070xt 390 9070 340 9060xt 265 9060 230 7900xtx 455 7900xt 390 7900gre 330 7900 330 7800xt 300 7700xt 250 7600xt 205 7600 195 6950xt 330 6900xt 310 6800xt 285 6800 240 6750xt 215 6700xt 200 6700 180 6650xt 170 6600xt 160 6600 140 6500xt 80 6400 58 5700xt 170 5700 150 5600xt 140 5500xt 98 5500 92 590 112 580 100 570 90 560 48 550 30 480 95 470 85 460 40 64 150 56 132'],
    [/\br9 ?/, 'fury 125 nano 118 390x 105 390 97 380x 70 380 62 370 45 360 32 295 120 290x 98 290 90 285 58 280x 62 280 55 270x 45 270 42'],
    [/\br7 ?/, '370 45 360 32 260x 30 260 27 265 38 250 14 240 8'],
    [/\bhd ?(graphics ?)?/, '7990 95 7970 62 7950 52 7870 42 7850 36 7790 30 7770 22 7750 17 6990 50 6970 34 6950 30 6870 26 6850 23 6790 18 6770 15 6750 13 6670 9 6570 7 6450 3 5970 38 5870 27 5850 22 5830 18 5770 14 5750 12 5670 8 4890 12 4870 11 4850 9 4830 8 4670 5 3870 6 770 16 750 14 730 13 630 9 620 8 615 7 530 8 520 7 515 6 505 4 500 3 610 4 4600 7 4400 6 4000 5 3000 3 2500 3 2000 2'],
    [/\buhd ?(graphics ?)?/, '770 16 750 15 730 13 710 9 630 10 620 9 617 8 615 7 610 6 605 5 600 4'],
    [/\barc ?(pro ?)?/, 'b580 205 b570 175 a770 160 a750 145 a580 135 a380 62 a310 40 a730m 110 a550m 75 a370m 48 a350m 38 140v 80 130v 68 140t 75 130t 62'],
    [/\bradeon (rx )?(graphics )?/, '8060s 190 8050s 160 890m 78 880m 68 860m 48 840m 34 780m 62 760m 48 740m 30 680m 50 660m 34 vega11 24 vega10 21 vega8 19 vega7 18 vega6 15 vega3 9'],
    [/\bquadro ?(rtx ?)?/, '8000 235 6000 225 5000 190 4000 145 3000 125 p6000 220 p5000 165 p4000 125 p2200 68 p2000 55 p1000 38 p620 28 p600 24 p400 15 t2000 82 t1000 68 k4200 40 k2200 34 k620 12'],
  ];
  const OTHER = [[/iris\W*(\(r\) )?xe|xe graphics/, 27], [/arc.*graphics|intel.*arc/, 62], [/iris (plus|pro)/, 14], [/iris/, 10], [/steam deck|van ?gogh/, 48], [/z1 extreme/, 62], [/radeon.*graphics/, 22], [/vega/, 19], [/uhd/, 9], [/hd graphics/, 6]];
  // Intel Core: base of a generation for i5, and what the other tiers add
  const INTEL = [0, 38, 48, 55, 62, 62, 80, 86, 100, 104, 112, 128, 165, 190, 200];
  const TIER = { 3: .72, 5: 1, 7: 1.17, 9: 1.28 };
  const RYZEN = { 1: 76, 2: 92, 3: 122, 4: 112, 5: 146, 6: 142, 7: 178, 8: 172, 9: 205 };
  const RTIER = { 3: .78, 5: 1, 7: 1.08, 9: 1.14 };
  const flat = s => String(s || '').toLowerCase().replace(/[®™]|\((r|tm|c)\)/g, '').replace(/\s+/g, ' ').trim();
  const tables = GPU.map(([re, t]) => { const a = t.split(' '), m = []; for (let i = 0; i < a.length; i += 2) m.push([a[i], +a[i + 1]]); return [re, m.sort((x, y) => y[0].length - x[0].length)] });

  function gpu(name) {
    const n = flat(name);
    if (!n) return 0;
    // a bare "RX 580" and "580" after "or" are both common, so each name is read by its family word
    for (const [re, list] of tables) {
      const m = n.match(re);
      if (!m) continue;
      const rest = n.slice(m.index + m[0].length).replace(/[\s-]+/g, '');
      const hit = list.find(([k]) => rest.startsWith(k));
      if (hit) return laptop(n, hit[1]);
    }
    return OTHER.find(([re]) => re.test(n))?.[1] || 0;
  }
  /* the same name in a laptop is a slower part */
  const laptop = (n, s) => (/laptop|mobile|max-?q/.test(n) || /\d{3,4} ?m\b/.test(n) && !/radeon/.test(n)) && s > 30 ? Math.round(s * .82) : s;

  function cpu(name) {
    const n = flat(name).replace(/ghz.*$/, '');
    let m = n.match(/\bi([3579])[\s-]*(\d{3,5})\s?([a-z]{0,2}\d?)/);
    if (m) {
      const d = m[2], gen = d.length == 3 ? 1 : d.length == 5 ? +d.slice(0, 2) : /^1[0-4]/.test(d) && /^[ugp1-9]/.test(m[3] + '') ? +d.slice(0, 2) : +d[0];
      let s = (INTEL[gen] || INTEL.at(-1)) * TIER[m[1]];
      if (/^(u|y|g|p)/.test(m[3]) || /^1[0-4]\d\dg/.test(d + m[3])) s *= .66;
      else if (/^(h|m)/.test(m[3])) s *= .88;
      else if (/^k/.test(m[3])) s *= 1.05;
      return Math.round(s);
    }
    m = n.match(/\bultra ([579])[\s-]*(\d{3})\s?([a-z]?)/);
    if (m) return Math.round((m[2][0] == '2' ? 200 : 165) * TIER[m[1]] * (/[uv]/.test(m[3]) ? .72 : 1));
    m = n.match(/\bryzen(?: ai)?(?: ([3579]))?(?: hx| pro| max\+?)?[\s-]*(\d)(\d{2,3})\s?([a-z]{0,2}\d?[a-z]?)/);
    if (m) {
      if (/ryzen ai/.test(n)) return 185;
      const t = m[1] || (+m[3] >= 700 ? 7 : +m[3] >= 400 ? 5 : 3);
      let s = (RYZEN[m[2]] || 100) * RTIER[t];
      if (/x3d/.test(m[4])) s *= 1.16; else if (/^x/.test(m[4])) s *= 1.03; else if (/^(u|c)/.test(m[4])) s *= .74; else if (/^h/.test(m[4])) s *= .88; else if (/^g/.test(m[4])) s *= .88;
      return Math.round(s);
    }
    m = n.match(/\bryzen ([3579])/);
    if (m) return Math.round(76 * RTIER[m[1]]);
    m = n.match(/\bfx[\s-]*(\d)(\d)/);
    if (m) return { 9: 60, 8: 54, 6: 46, 4: 40 }[m[1]] || 44;
    if (/xeon/.test(n)) return /e3|e5/.test(n) ? 66 : 110;
    if (/core 2 quad|phenom ii x[46]|q\d{4}/.test(n)) return 30;
    if (/core 2|phenom|athlon|pentium|celeron|dual[ -]?core|\ba(4|6|8|10|12)\b/.test(n)) return 22;
    if (/apple m\d/.test(n)) return 180;
    if (/\bi([3579])\b/.test(n)) return { 3: 40, 5: 55, 7: 68, 9: 120 }[n.match(/\bi([3579])\b/)[1]];
    return 0;
  }
  /* "this, or that": either one is enough, so the slower of the named ones is what the game asks for */
  const any = (f, text) => { const a = String(text || '').split(/ or |\/|,|\||;|\band\b|\bor\b| - /i).map(f).filter(Boolean); return a.length ? Math.round(Math.exp(a.reduce((n, x) => n + Math.log(x), 0) / a.length)) : 0 };
  return { gpu, cpu, any };
})();
if (typeof module != 'undefined') module.exports = SCORE;
