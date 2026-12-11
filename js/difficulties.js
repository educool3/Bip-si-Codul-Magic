/* Trei aventuri de câte 70 de niveluri: 20 + 20 + 15 + 10 + 5. */
(function () {
  'use strict';
  const BIP = window.BIP;
  const originals = BIP.WORLDS.slice();
  const copy = value => JSON.parse(JSON.stringify(value));
  const difficulties = [
    { id: 'easy', title: 'Ușor', icon: '🌱', description: 'Pași mici, trasee scurte și exerciții de început.' },
    { id: 'medium', title: 'Mediu', icon: '🌿', description: 'Mai multe cotituri, diamante și bucle combinate.' },
    { id: 'hard', title: 'Greu', icon: '🌳', description: 'Trasee lungi, bucle în bucle și desene complexe.' }
  ];

  // Construiește harta și soluția împreună, ca fiecare traseu să fie rezolvabil.
  function pathLevel(wi, i, rank) {
    const horizontal = 2 + i % 3;
    const vertical = 2 + Math.floor(i / 3) % 2;
    const turns = 1 + rank + Math.floor(i / 7);
    const points = [[0, 0]];
    const sol = [];
    let x = 0, y = 0;
    const gems = wi === 1 ? rank > 0 : (rank > 0 || i > 5);
    const step = (n, dx, dy) => {
      for (let k = 0; k < n; k++) {
        x += dx; y += dy;
        points.push([x, y]); sol.push('F');
        if (gems) sol.push('C');
      }
    };
    for (let k = 0; k < turns; k++) {
      step(horizontal, 1, 0); sol.push('R');
      step(vertical, 0, 1); sol.push('L');
    }
    // Ultimul pătrățel este bateria, fără diamant și fără întoarcere finală.
    sol.pop();
    if (gems) sol.pop();
    const grid = Array.from({ length: y + 3 }, () => Array(x + 3).fill(' '));
    points.forEach(([px, py], n) => { grid[py + 1][px + 1] = n === 0 ? 'R' : n === points.length - 1 ? 'B' : gems ? 'G' : '.'; });
    let map = grid.map(row => row.join(''));
    const rotation = (i + rank) % 4;
    for (let k = 0; k < rotation; k++) map = rotate(map);
    let solution = sol;
    const blocks = ['move', 'turnLeft', 'turnRight'];
    if (gems) blocks.push('collect');
    if (wi === 1) {
      blocks.push('repeat');
      const walk = n => ['rep', n, gems ? ['F', 'C'] : ['F']];
      // La baterie jocul oprește programul înainte de culegerea/rotirea finală.
      solution = [['rep', turns, [walk(horizontal), 'R', walk(vertical), 'L']]];
    }
    if (wi === 3) {
      blocks.push('untilGoal', 'if', 'ifElse');
      solution = [['until', (gems ? [['if', 'gemHere', ['C']]] : []).concat([
        ['ife', 'pathAhead', ['F'], [['ife', 'pathLeft', ['L'], ['R']]]]
      ])]];
    }
    const level = {
      title: (wi === 0 ? 'Poteca' : wi === 1 ? 'Scara cu bucle' : 'Drumul isteț') + ' ' + (i + 1),
      map, dir: ['E', 'S', 'W', 'N'][rotation], blocks, sol: solution,
      text: wi === 0 ? 'Condu-l pe Bip până la baterie. Urmărește săgeata și pune pașii și întoarcerile în ordine.' :
        wi === 1 ? 'Găsește treapta care se repetă și construiește o buclă. Poți pune bucle mici în bucla mare!' :
          'Scrie un program care alege singur drumul: înainte dacă se poate, altfel la stânga sau la dreapta.',
      hints: [
        'Pe fiecare treaptă sunt ' + horizontal + ' pași pe o latură și ' + vertical + ' pe cealaltă.',
        'Sunt ' + turns + ' trepte. ' + (gems ? 'Culege fiecare diamant înainte să pleci de pe el.' : 'Privește încotro este întors Bip înainte de fiecare colț.'),
        wi === 3 ? 'Folosește «repetă până ajungi», apoi «dacă / altfel» pentru drum și diamante.' : 'Împarte drumul în bucăți și construiește programul pentru fiecare bucată.'
      ]
    };
    if (gems) level.text += ' Culege toate diamantele! 💎';
    if (wi === 1 || (wi === 3 && rank > 0)) level.maxBlocks = BIP.blocks.countBlocks(BIP.blocks.build(solution)) + (2 - rank);
    if (wi === 3) {
      const variants = Array.from({ length: rank + 1 }, (_, v) => v === 0 ? level : pathLevel(0, i + v, rank));
      level.maps = variants.map(variant => variant.map);
      level.dirs = variants.map(variant => variant.dir);
      level.conds = ['pathAhead', 'pathLeft', 'pathRight', 'gemHere'];
      level.text += ' Același program trebuie să meargă pe toate cele ' + level.maps.length + ' trasee.';
    }
    return level;
  }

  function rotate(map) {
    return Array.from({ length: map[0].length }, (_, x) => map.map(row => row[x]).reverse().join(''));
  }

  function artLevel(i, rank) {
    const sides = [3, 4, 5, 6, 8][i % 5];
    const length = 35 + Math.floor(i / 5) * 10 + rank * 5;
    const petals = rank === 0 ? 1 : (rank === 1 ? 2 + Math.floor(i / 5) : 5 + Math.floor(i / 5));
    const polygon = ['rep', sides, [['mv', length], ['rt', 360 / sides]]];
    const sol = petals === 1 ? [polygon] : [['rep', petals, [polygon, ['rt', 360 / petals]]]];
    // Centrează modelul fără să micșorezi desenul sau să schimbi numerele.
    let x = 0, y = 0, angle = 0;
    const points = [[0, 0]];
    function trace(list) {
      list.forEach(b => {
        if (b[0] === 'rep') for (let k = 0; k < b[1]; k++) trace(b[2]);
        else if (b[0] === 'rt') angle += b[1];
        else if (b[0] === 'mv') { x += Math.sin(angle * Math.PI / 180) * b[1]; y += Math.cos(angle * Math.PI / 180) * b[1]; points.push([x, y]); }
      });
    }
    trace(sol);
    const xs = points.map(p => p[0]), ys = points.map(p => p[1]);
    return {
      title: (petals === 1 ? 'Poligonul' : 'Rozeta') + ' ' + (i + 1),
      start: { x: -(Math.min(...xs) + Math.max(...xs)) / 2, y: -(Math.min(...ys) + Math.max(...ys)) / 2, h: 0 },
      blocks: ['artMove', 'artRight', 'artLeft', 'repeat', 'penColor'], sol,
      maxBlocks: BIP.blocks.countBlocks(BIP.blocks.build(sol)) + (2 - rank),
      text: 'Desenează modelul gri: ' + sides + ' laturi de ' + length + ' pași, cu întoarceri de 360 ÷ ' + sides + ' grade.' +
        (petals > 1 ? ' Repetă poligonul de ' + petals + ' ori, rotindu-l cu 360 ÷ ' + petals + ' grade între desene.' : ''),
      hints: ['O tură completă are 360°. Împarte 360 la numărul de laturi.',
        'În bucla poligonului pune «mergi ' + length + '» și «dreapta ' + (360 / sides) + '°».',
        petals > 1 ? 'Pune bucla poligonului într-o altă buclă de ' + petals + ' ori; după poligon, întoarce-te cu ' + (360 / petals) + '°.' : 'Repetă perechea mers–întoarcere de ' + sides + ' ori.']
    };
  }

  const counts = [20, 20, 15, 10];
  BIP.CAMPAIGNS = {};
  difficulties.forEach((difficulty, rank) => {
    BIP.CAMPAIGNS[difficulty.id] = originals.map((world, wi) => {
      if (wi === 4) return world; // Cele cinci misiuni construiesc jocul final în fiecare aventură.
      const levels = rank === 0 ? copy(world.levels) : [];
      while (levels.length < counts[wi]) {
        const i = levels.length;
        levels.push(wi === 2 ? artLevel(i, rank) : pathLevel(wi, i, rank));
      }
      levels.forEach((level, i) => {
        Object.assign(level, { id: world.id + '-' + (i + 1), world: world.id, type: world.type, theme: world.theme, index: i });
        level.optimal = BIP.blocks.countBlocks(BIP.blocks.build(level.sol));
      });
      return Object.assign({}, world, { levels });
    });
  });
  BIP.DIFFICULTIES = difficulties;
  BIP.WORLDS.splice(0, BIP.WORLDS.length, ...BIP.CAMPAIGNS.easy);
})();
