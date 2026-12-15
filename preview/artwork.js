// Original vector miniatures. All paint servers are scoped to one rendering.
const paint = {
  pearl: 'fff e9ffff 94bfff 5377c0 f2ffff 739bf1 2a3f86',
  gold: 'fffde0 ffea84 ffa027 b94e0b ffbe40 fff6b4 d77211',
  sapphire: 'ffffff 82edff 169dff 3d54fd 15178e 02093b',
  rose: 'ffffdc ffcbca ff526a c30837 78012e 350521',
  jade: 'fff9c1 6affcb 00d5a5 0c716e 012c45',
  violet: 'ffeaff ffb7fb c679ff 7d31ec 412098 210c4e',
  black: '53608f 242040 070b28',
  honey: 'ffffbf fff457 ffa600 f06c00 b13700',
  ice: 'ffffff b7fdff 63cdff 4b64ef 29147c',
  blush: 'fff8db ffbabb ff5398 ae165f 5a1149'
};
const motifs = {
  Star: 'M0 -10 Q1 -1 9 0 Q1 1 0 10 Q-1 1 -9 0 Q-1 -1 0 -10',
  Heart: 'M0 8 C-18 -5 -5 -12 0 -5 C5 -12 18 -5 0 8',
  Diamond: 'M-10 -3 L-5 -8 H5 L10 -3 L0 9Z M-6 -2 L-1 5 L-3 -2Z',
  Moon: 'M2 -9 A9 9 0 1 0 9 3 Q-4 5 2 -9',
  Petal: 'M0 0 C-22 8 -8 -12 0 0 C-8 -22 12 -8 0 0 C22 -8 8 12 0 0 C8 22 -12 8 0 0',
  Sun: 'M0 -11 L3 -6 L8 -8 L6 -3 L11 0 L6 3 L8 8 L3 6 L0 11 L-3 6 L-8 8 L-6 3 L-11 0 L-6 -3 L-8 -8 L-3 -6Z'
};
let instance = 0;
function artwork(gift) {
  const id = 'art' + instance++ + '-';
  const fill = key => key[0] === '#' || key === 'none' ? key : 'url(#'+id+key+')';
  function gradient(name, colors, round) {
    const stops = colors.split(' ').map((color,i,arr) =>
      `<stop offset="${i/(arr.length-1)}" stop-color="#${color}"/>`).join('');
    return round ? `<radialGradient id="${id+name}" cx="34%" cy="20%" r="83%">${stops}</radialGradient>`
      : `<linearGradient id="${id+name}" x2="35%" y2="100%">${stops}</linearGradient>`;
  }
  const path = (d,c,s='none',w=1,o=1) => `<path d="${d}" fill="${fill(c)}" stroke="${fill(s)}" stroke-width="${w}" opacity="${o}"/>`;
  const line = (d,s,w=2,o=1) => path(d,'none',s,w,o);
  const oval = (x,y,rx,ry,c,o=1) => `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${fill(c)}" opacity="${o}"/>`;
  const group = (t,inner) => `<g transform="${t}">${inner}</g>`;
  const pair = inner => inner + group('translate(200 0) scale(-1 1)',inner);
  const star = (x,y,s=1) => group(`translate(${x} ${y}) scale(${s})`,path(motifs.Star,'#fff'));
  const ball = (x,y,r,key) => oval(x,y,r,r,key+'R') + oval(x-r*.32,y-r*.46,r*.22,r*.13,'#fff',.87);
  const jewel = (x,y,s) => group(`translate(${x} ${y}) scale(${s})`,
    path('M0 -23 L16 -4 L13 9 L0 22 L-13 9 L-16 -4Z','gold','#71340e',2)+
    path('M0 -19 L13 -3 L10 8 L0 18 L-11 7 L-13 -4Z','sapphireR','#ffef94',1.4)+
    path('M0 -19 L3 -5 L-11 7Z','#e7ffff','none',0,.52)+
    path('M0 18 L3 -5 L10 8Z','#54dcff')+line('M-9 -5 L-1 -15','#fff',1.8));
  function crown() {
    return group('rotate(-10 100 100)',
      path('M43 69 L63 42 L104 88 L145 43 L168 91 L139 130 L53 117Z','gold','#763308',3)+
      pair(ball(62,43,7,'gold'))+
      path('M34 84 Q96 43 166 84 L149 130 H46Z','sapphireR','#78340b',3)+
      path('M43 146 L21 68 Q68 124 100 39 Q132 124 179 68 L157 146 Q98 166 43 146Z','gold','#8a450a',4)+
      path('M45 138 L29 82 Q70 128 100 56 Q130 128 171 82 L155 138 Q106 161 45 138Z','honeyR')+
      pair(path('M29 82 L51 111 L61 140 L47 137Z','#fffcaf','none',0,.8)+
      line('M24 70 Q67 125 99 40','#fff7a4',3)+ball(22,67,10,'gold')+jewel(49,112,.49)+
      ball(69,118,5,'gold'))+
      ball(100,38,12,'gold') + ball(100,38,7,'sapphire')+
      path('M41 131 Q98 150 159 131 L154 154 Q99 176 46 154Z','gold','#a45512',3)+
      line('M42 133 Q96 153 158 133','#fff7b5',4)+line('M47 151 Q99 170 153 151','#854218',3)+
      pair([54,66,79].map((x,i)=>ball(x,145+i*3,4,'sapphire')).join(''))+
      jewel(100,111,1.35)+star(91,96,1.2)+star(154,88,.78)+star(41,143,.7));
  }
  function cherry(x,y,r) {
    return group(`translate(${x} ${y}) scale(${r/40})`,
      path('M-1 -34 C31 -50 53 -16 34 17 C14 55 -34 39 -40 3 C-47 -27 -22 -46 -1 -34Z','roseR','#590925',2.5)+
      path('M-38 -11 C-34 -43 -6 -37 4 -29 Q-17 -32 -23 -4 Q-34 7 -38 -11Z','#ffd4da','none',0,.45)+
      line('M-31 -13 Q-28 -22 -20 -24','#fff',5)+oval(-32,-3,2.4,2.7,'#fff')+
      line('M0 33 Q26 33 35 6','#ff2951',3,.85)+
      line('M-9 -26 Q1 -20 11 -28','#690725',4));
  }
  function cherries() {
    return group('rotate(7 100 100)',cherry(62,131,43)+cherry(139,119,42)+
      line('M62 104 Q104 75 110 26 Q142 66 138 93','#263416',8)+
      line('M62 104 Q104 75 110 26 Q142 66 138 93','gold',5)+
      path('M109 37 Q80 -4 32 52 Q85 79 109 37Z','jadeR','#122b2c',2)+
      path('M108 38 Q81 67 34 52 Q68 49 108 38Z','#005b45')+
      line('M39 52 Q68 39 105 38','#c2ff9f',2)+
      path('M109 39 Q150 11 171 51 Q131 69 109 39Z','jadeR','#063431',2)+
      line('M113 40 Q142 37 167 50','#f8ff9e',2)+
      line('M108 36 L114 23','#56291f',9)+line('M107 35 L113 23','gold',5)+
      star(35,116,1.05)+star(156,139,.8)+star(88,42,.65));
  }
  function butterfly() {
    return group('rotate(-12 100 100)',pair(
      path('M98 109 C25 70 23 146 52 153 L45 174 Q62 171 71 158 Q95 159 98 109Z','black','#101625',3)+
      path('M95 110 C34 81 32 158 64 145 Q85 145 95 110Z','jadeR','gold',2)+
      path('M98 112 Q46 119 28 82 Q-18 -16 73 49 Q99 69 98 112Z','black','#122829',3)+
      path('M95 105 Q54 97 38 79 Q3 6 69 55 Q91 72 95 105Z','jadeR','gold',2.6)+
      line('M96 105 L40 54 M78 87 L66 54 M68 78 L39 75 M96 109 L55 140 M73 126 L51 118','#113d44',2)+
      path('M95 101 Q68 110 44 87Z','jade')+
      [0,1,2,3,4].map(i=>ball(26+i*7,41-i*2+i*i*.74,2.4,'gold')).join('')+
      ball(63,132,9,'black')+ball(63,132,6,'ice')+
      line('M100 92 Q99 66 84 54','#1a1826',3)+ball(83,54,3.8,'gold'))+
      oval(100,108,6,30,'gold')+ball(100,84,7,'gold')+oval(100,108,4,19,'jadeR')+
      star(51,62)+star(136,137,.7)+star(164,45,.8));
  }
  function perfume() {
    const heart = 'M100 173 C-44 97 60 41 100 85 C140 41 244 97 100 173Z';
    return group('rotate(10 100 100)',
      path('M93 57 L66 34 L80 20 H120 L134 34 L107 57Z','violetR','#452169',3)+
      line('M69 34 H132 M82 21 L90 34 L100 54 L111 34 L119 21 M90 34 L100 20 L111 34','#ffe9ff',2)+
      path('M80 53 H120 V97 H80Z','gold','#59283b',3)+
      path(heart,'violetR','#40135b',4)+
      path('M100 161 C65 143 43 115 49 97 Q71 83 105 105 Q131 117 151 98 C159 118 130 146 100 161Z','blushR','#ff9af8',3)+
      line('M100 166 C-23 96 60 51 98 92 M104 91 Q136 63 154 94','#ffe2ff',3)+
      line('M48 105 Q44 84 68 82','#fff',6)+
      line('M107 155 Q143 128 145 118','#ffcafb',4)+
      path('M76 53 Q100 58 124 53 V69 Q100 75 76 69Z','gold','#753610',2)+
      line('M79 65 Q100 134 122 67','gold',2.5)+
      group('translate(100 118) scale(1.7)',path(motifs.Star,'gold','#ffeab1',1.5))+
      star(77,32,.8)+star(148,89,1.12)+star(66,130,.51));
  }
  function planet() {
    return group('rotate(-26 100 100)',
      oval(100,102,95,24,'gold')+oval(100,102,85,18,'#211664')+
      ball(100,100,64,'ice')+
      path('M39 79 Q103 112 162 89 Q165 97 163 110 Q99 129 36 95Z','violet','none',0,.64)+
      line('M45 70 Q100 103 159 80 M61 50 Q93 70 145 61','#ebffff',3,.68)+
      line('M60 67 Q75 48 98 47','#fff',6)+
      path('M8 96 C10 129 187 129 192 96 C216 136 -12 136 8 96Z','gold','#f9d38c',2)+
      line('M13 105 C32 130 177 128 189 104','#ffffef',2.5)+
      ball(40,32,12,'gold')+ball(150,160,8,'rose')+star(31,111)+star(156,77,.7)+star(121,117,.65));
  }
  function sun() {
    return Array.from({length:12},(_,i)=>group('rotate('+i*30+' 100 100)',
      path('M83 51 Q104 35 98 12 Q123 34 113 55Z','gold','#853816',2)+
      path('M98 49 L101 20 Q116 39 110 52Z','honey'))).join('')+
      ball(100,100,58,'gold')+ball(100,100,50,'honey')+
      oval(100,100,45,45,'honeyR')+
      pair(line('M69 94 Q79 104 89 94','#763817',5)+oval(77,109,8,4,'#ff7b32'))+
      line('M91 117 Q100 124 109 117','#934110',4)+
      line('M69 77 Q83 58 105 61','#fff8b6',4)+star(65,66)+star(153,129,.8);
  }
  const figures = {crown,cherries,butterfly,perfume,planet,sun};
  const stamps = [[24,25,1],[73,15,.61],[135,21,.94],[188,13,.59],[181,63,1],[17,77,.72],[20,137,.91],[179,134,.8],[50,176,1],[105,185,.81],[162,176,1],[14,188,.59],[191,191,.52]];
  return `<svg viewBox="0 0 200 200" aria-hidden="true" stroke-linecap="round" stroke-linejoin="round">
    <defs>${Object.entries(paint).map(([k,v])=>gradient(k,v)+gradient(k+'R',v,true)).join('')}
    <radialGradient id="${id}bg" cy="41%" r="74%"><stop stop-color="#${gift.colors[0]}"/><stop offset="1" stop-color="#${gift.colors[1]}"/></radialGradient>
    </defs><rect width="200" height="200" fill="${fill('bg')}"/>
    <g opacity=".19">${stamps.map(([x,y,a],i)=>group(`translate(${x} ${y}) rotate(${(i%4-2)*14}) scale(${a})`,path(motifs[gift.symbol],'#fff'))).join('')}</g>
    <g class="figure"><g transform="translate(21 23) scale(.79)">${figures[gift.art]()}</g></g></svg>`;
}
