/* Rulează cu: node tests/difficulties.cjs */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const root = path.join(__dirname, '..');
const storage = new Map();
global.window = global;
global.document = { readyState: 'loading', addEventListener() {} };
global.addEventListener = () => {};
global.requestAnimationFrame = () => {};
global.localStorage = { getItem: key => storage.get(key) || null, setItem: (key, value) => storage.set(key, value) };
function load(name) { vm.runInThisContext(fs.readFileSync(path.join(root, 'js', name + '.js'), 'utf8'), { filename: name + '.js' }); }
load('util');
BIP.util.sleep = async () => {};
BIP.Sound.play = () => {};
['blocks', 'maze', 'art', 'levels', 'missions', 'difficulties', 'app'].forEach(load);
const editor = { highlight() {}, setBadge() {} };
const canvas = { getContext: () => ({}) };

async function validateSolutions() {
  let variants = 0;
  for (const [difficulty, worlds] of Object.entries(BIP.CAMPAIGNS)) {
    const levels = worlds.flatMap(w => w.levels);
    assert.equal(levels.length, 70, difficulty + ': exact 70 levels');
    assert.equal(new Set(levels.map(l => l.id)).size, 70, difficulty + ': unique IDs');
    for (const world of worlds) for (const level of world.levels) {
      assert.equal(level.world, world.id);
      assert.equal(level.type, world.type);
      if (world.type === 'studio') {
        assert.ok(level.steps.every(step => typeof step.check === 'function' || step.runtime));
        continue;
      }
      const blocks = BIP.blocks.build(level.sol);
      const count = BIP.blocks.countBlocks(blocks);
      assert.ok(!level.maxBlocks || count <= level.maxBlocks, level.id + ': solution fits block limit');
      const walk = list => list.forEach(block => {
        assert.ok(level.blocks.includes(block.type), level.id + ': solution block available: ' + block.type);
        walk(block.body || []); walk(block.body2 || []);
      });
      walk(blocks);
      const instance = world.type === 'maze' ? new BIP.MazeWorld(canvas, level) : new BIP.ArtWorld(canvas, level);
      instance.tween = async function (to) { Object.assign(this.disp, to); };
      for (let v = 0; v < instance.variantCount; v++) {
        instance.loadVariant(v);
        const runner = new BIP.Runner(instance, editor);
        runner.wait = async () => {};
        let won = false;
        try { await runner.list(blocks); } catch (error) {
          if (error.win) won = true;
          else throw new Error(difficulty + '/' + level.id + '/variant-' + v + ': ' + JSON.stringify(error));
        }
        assert.ok(won || instance.finalCheck().ok, difficulty + '/' + level.id + '/variant-' + v + ': solution wins');
        if (world.type === 'art') for (const segment of instance.target) {
          assert.ok(Math.max(Math.abs(segment.x1), Math.abs(segment.y1), Math.abs(segment.x2), Math.abs(segment.y2)) <= 195,
            difficulty + '/' + level.id + ': drawing visible on paper');
        }
        variants++;
      }
      instance.destroy();
    }
    console.log(difficulty + ': 70 levels, solutions and available blocks validated');
  }
  console.log(variants + ' playable maze/drawing variants validated with the actual game runner');
}

function validateProgress() {
  const legacy = { id: 'legacy', name: 'Bip', avatar: '🤖', levels: {}, codes: { 'w2-1': [{ old: true }] } };
  for (let n = 1; n <= 4; n++) legacy.levels['w1-' + n] = { done: true, stars: 3 };
  BIP.Store.data = { profiles: { legacy }, order: ['legacy'], current: 'legacy', settings: {} };
  BIP.Store.save();
  BIP.Store.load();
  const P = BIP.Progress;
  assert.equal(P.worldUnlocked(1), true, 'legacy open world remains open after expansion');
  assert.equal(P.totalDone(), 4, 'legacy completion survives migration');
  assert.ok(P.state().codes['w2-1'][0].old, 'legacy code survives migration');
  assert.equal(P.worldUnlocked(2), false, 'migration does not unlock unearned worlds');
  // Schimbarea dificultății în test folosește aceleași campanii ca ruta aplicației.
  BIP.App.go = () => BIP.WORLDS.splice(0, BIP.WORLDS.length, ...P.worlds());
  const id = P.create('Ana', '🦊');
  const profile = P.cur();
  assert.equal(P.difficulty().id, 'easy');
  P.setDone('w1-1', 3);
  profile.codes['w1-1'] = [{ legacy: true }];
  profile.game = { legacy: 'game' }; profile.free = { legacy: 'free' };
  P.setDifficulty('medium');
  assert.equal(P.totalDone(), 0);
  assert.equal(P.levelUnlocked(0, 0), true);
  assert.equal(P.levelUnlocked(0, 1), false);
  P.setDone('w1-1', 2);
  const medium = P.state();
  medium.codes['w1-1'] = [{ medium: true }];
  medium.game = { medium: 'game' }; medium.free = { medium: 'free' };
  P.setDifficulty('hard');
  assert.equal(P.totalDone(), 0);
  assert.equal(P.state().game, null);
  assert.equal(P.state().free, null);
  P.setDone('w1-1', 1);
  P.setDifficulty('easy');
  assert.equal(P.totalStars(), 3);
  assert.equal(P.totalDone(), 1);
  assert.ok(P.state().codes['w1-1'][0].legacy);
  assert.equal(P.state().game.legacy, 'game');
  assert.equal(P.state().free.legacy, 'free');
  P.setDifficulty('medium');
  assert.equal(P.totalStars(), 2);
  assert.ok(P.state().codes['w1-1'][0].medium);
  assert.equal(P.state().game.medium, 'game');
  assert.equal(P.state().free.medium, 'free');
  BIP.Store.save(); BIP.Store.load();
  assert.equal(P.difficulty().id, 'medium');
  assert.equal(P.totalStars(), 2);
  for (const difficulty of BIP.DIFFICULTIES) {
    P.setDifficulty(difficulty.id);
    for (let wi = 0; wi < BIP.WORLDS.length; wi++) {
      assert.equal(P.worldUnlocked(wi), true, 'world is reachable');
      BIP.WORLDS[wi].levels.forEach((level, li) => {
        assert.equal(P.levelUnlocked(wi, li), true, difficulty.id + '/' + level.id + ' reachable');
        P.setDone(level.id, 3);
        const next = P.next(level.id);
        if (next) assert.equal(P.levelUnlocked(next.wi, next.li), true, 'next level reachable');
      });
    }
    assert.equal(P.totalDone(), 70);
    assert.equal(P.totalStars(), 210);
    assert.equal(P.badges().length, 5);
    assert.equal(P.currentId(), null);
  }
  P.create('Dan', '🐼');
  assert.equal(P.totalDone(), 0, 'new player has independent progress');
  assert.equal(P.totalDone(BIP.Store.data.profiles[id]), 70, 'other profile stats use its own difficulty');
  const completed = BIP.Store.data.profiles[id];
  P.reset(completed);
  for (const d of BIP.DIFFICULTIES) {
    completed.difficulty = d.id;
    assert.equal(P.totalDone(completed), 0, 'reset clears all difficulties');
  }
  console.log('Progress, legacy saves, code/projects, reload, unlocking and all 210 levels validated');
}

validateSolutions().then(validateProgress).catch(error => { console.error(error); process.exitCode = 1; });
