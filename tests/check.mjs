import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

class Element {
  constructor() {
    this.listeners = new Map();
    this.children = [];
    this.attributes = new Map();
    this.properties = new Map();
    this.animations = [];
    this.style = { setProperty: (key, value) => this.properties.set(key, value) };
    this.classList = new Set();
    this.classList.remove = name => this.classList.delete(name);
    this.offsetWidth = 268;
    this.value = '';
  }
  addEventListener(type, listener) { this.listeners.set(type, listener); }
  emit(type, settings = {}) { this.listeners.get(type)?.({ type, preventDefault() {}, ...settings }); }
  setAttribute(key, value) { this.attributes.set(key, value); }
  append(...children) { this.children.push(...children); }
  replaceChildren(...children) { this.children = children; }
  contains(child) { return this.children.includes(child); }
  setPointerCapture(id) { this.captured = id; }
  focus() { document.activeElement = this; }
  animate(keyframes, timing) {
    const animation = { keyframes, timing, cancel() { this.cancelled = true; } };
    this.animations.push(animation);
    return animation;
  }
}

const html = readFileSync(new URL('../docs/index.html', import.meta.url), 'utf8');
assert.doesNotMatch(html, /受検デモ|あとで解く|mark-question/);
const elements = new Map([...html.matchAll(/\bid="([^"]+)"/g)].map(([, id]) => [id, new Element()]));
const get = id => {
  assert.ok(elements.has(id), `Missing element ${id}`);
  return elements.get(id);
};
const document = Object.assign(new Element(), { getElementById: get, createElement: () => new Element() });
let reduceMotion = false;
const window = Object.assign(new Element(), { scrollTo() {}, setInterval() { return 1; }, confirm() { return true; }, matchMedia() { return { matches: reduceMotion }; } });
let now = 0;
const context = vm.createContext({
  document, window, performance: { now: () => now }, Date: { now: () => now }, clearInterval() {}
});
vm.runInContext(html.match(/<script>([\s\S]+)<\/script>/)[1], context);
const normalize = vm.runInContext('normalize', context);
for (const spelling of ['ひかり', 'ヒカリ', 'ﾋｶﾘ']) {
  assert.equal(normalize(spelling), 'ひかり');
}
assert.equal(normalize('ﾄﾞｲﾂ'), normalize('どいつ'));

function selection(name, minutes, count) {
  const centered = get('stage').children.filter(card => card.attributes.get('aria-pressed') === 'true');
  assert.equal(centered.length, 1);
  assert.equal(centered[0].properties.get('--scale'), 1);
  assert.match(centered[0].innerHTML, new RegExp(name));
  const comingSoon = minutes === undefined;
  assert.equal(get('details').hidden, comingSoon);
  assert.equal(get('start').disabled, comingSoon);
  if (comingSoon) {
    assert.match(centered[0].innerHTML, /Coming Soon/);
    assert.doesNotMatch(centered[0].innerHTML, /card-meta/);
    get('start').emit('click');
    assert.ok(!get('home').hidden);
  } else {
    assert.equal(get('detail-title').textContent, name);
    assert.equal(get('duration').textContent, minutes);
    assert.equal(get('total').textContent, count);
    assert.match(centered[0].innerHTML, /悩んでる時間は無い/);
    assert.match(centered[0].innerHTML, /stat-icon clock/);
    assert.match(centered[0].innerHTML, /stat-icon questions/);
    assert.doesNotMatch(centered[0].innerHTML, /仮仕様|card-kind/);
  }
}

function swipe(pointerType, dx) {
  const pointer = { pointerId: 2, isPrimary: true, button: 0, clientY: 40, pointerType };
  get('stage').emit('pointerdown', { ...pointer, clientX: 160 });
  window.emit('pointermove', { ...pointer, clientX: 160 + dx });
  assert.equal(get('stage').captured, pointer.pointerId);
  window.emit('pointerup', { ...pointer, clientX: 160 + dx });
}

selection('Speed', 5, 41);
get('next').emit('click');
selection('Deep');
window.emit('keydown', { key: 'ArrowRight' });
selection('Order');
swipe('mouse', -105);
selection('Speed', 5, 41);
swipe('touch', 105);
selection('Order');
get('stage').children[0].emit('click');
selection('Speed', 5, 41);

get('start').emit('click');
assert.equal(get('timer').textContent, '05:00');
assert.equal(get('confirm-answer').disabled, true);
const questionButtons = () => get('question-list').children;
assert.equal(questionButtons().length, 41);
for (const [index, button] of questionButtons().entries()) {
  const filename = `images/speed-${String(index === 40 ? 50 : index + 1).padStart(2, '0')}.png`;
  assert.equal(button.children[2].src, filename);
  assert.ok(readFileSync(new URL(`../docs/${filename}`, import.meta.url)).length > 0);
}
assert.equal(questionButtons()[0].attributes.get('aria-current'), 'step');
assert.equal(questionButtons()[0].attributes.get('data-answered'), 'false');
assert.equal(get('question-image').src, 'images/speed-01.png');
assert.equal(questionButtons()[0].children[2].src, 'images/speed-01.png');
assert.equal(get('previous-question').disabled, true);
assert.equal(get('next-question').disabled, false);
get('answer').value = 'カイシ';
get('answer').emit('input');
assert.equal(get('confirm-answer').disabled, false);
assert.equal(questionButtons()[0].attributes.get('data-answered'), 'false');
assert.doesNotMatch(questionButtons()[0].attributes.get('aria-label'), /カイシ|未入力/);
get('next-question').emit('click');
assert.equal(questionButtons()[1].attributes.get('aria-current'), 'step');
const outgoingImage = get('outgoing-question-image');
const mainImage = get('question-image');
const outgoingFrames = () => outgoingImage.animations.at(-1).keyframes;
const incomingFrames = () => mainImage.animations.at(-1).keyframes;
assert.equal(outgoingImage.src, 'images/speed-01.png');
assert.match(outgoingFrames()[1].transform, /\(-32px\)/);
assert.match(incomingFrames()[0].transform, /\(32px\)/);
const interruptedAnimation = mainImage.animations.at(-1);
get('previous-question').emit('click');
assert.equal(interruptedAnimation.cancelled, true);
assert.match(outgoingFrames()[1].transform, /\(32px\)/);
assert.match(incomingFrames()[0].transform, /\(-32px\)/);
mainImage.animations.at(-1).onfinish();
assert.equal(outgoingImage.hidden, true);
reduceMotion = true;
const animationCount = mainImage.animations.length;
get('next-question').emit('click');
get('previous-question').emit('click');
assert.equal(mainImage.animations.length, animationCount);
reduceMotion = false;
assert.equal(get('answer').value, '');
get('answer').value = 'ＡｂCdカイシ１２！';
get('answer').emit('input');
assert.equal(get('answer').value, 'ＡｂCdカイシ１２！');
get('confirm-answer').emit('click');
assert.equal(get('answer').value, 'abcdカイシ１２！');
assert.match(questionButtons()[0].attributes.get('aria-label'), /abcdカイシ１２！/);
assert.equal(get('answer').disabled, true);
assert.equal(get('confirm-answer').textContent, 'リセット');
assert.equal(get('question-image').src, 'images/speed-01.png');
const answerAnimation = () => get('answer-line').animations.at(-1);
const resetAnimation = answerAnimation();
get('confirm-answer').emit('click');
assert.equal(resetAnimation.cancelled, true);
resetAnimation.onfinish();
assert.equal(get('question-image').src, 'images/speed-01.png');
assert.equal(get('answer').disabled, false);
assert.equal(get('answer').value, '');
assert.equal(get('confirm-answer').disabled, true);
assert.equal(questionButtons()[0].attributes.get('data-answered'), 'false');
get('answer').value = 'カイシ';
get('confirm-answer').emit('click');
assert.equal(questionButtons()[0].attributes.get('data-answered'), 'true');
assert.match(questionButtons()[0].attributes.get('aria-label'), /配点2点.*カイシ/);
answerAnimation().onfinish();
assert.equal(get('question-image').src, 'images/speed-02.png');
get('answer').value = 'ｶﾌｪ';
get('confirm-answer').emit('click');
answerAnimation().onfinish();
assert.equal(get('question-image').src, 'images/speed-03.png');
assert.equal(get('next-question').disabled, false);
get('answer').value = 'はら';
get('answer').emit('input');
assert.equal(questionButtons()[2].attributes.get('data-answered'), 'false');
get('confirm-answer').emit('click');
answerAnimation().onfinish();
for (const response of ['宝籍', 'トケイ', '二駆', '昊', 'ドイツ', '小鰭', 'キロク']) {
  get('answer').value = response;
  get('confirm-answer').emit('click');
  answerAnimation().onfinish();
}
const question24 = questionButtons()[23];
question24.emit('click');
const radios = () => get('choice-options').children.map(option => option.children[0]);
assert.equal(question24.attributes.get('aria-label'), '第24問 配点2点');
assert.equal(get('question-image').src, 'images/speed-24.png');
assert.equal(get('text-answer').hidden, true);
assert.equal(get('answer-choices').hidden, false);
assert.deepEqual(radios().map(radio => radio.value), ['アフィリエイト', 'シリアルナンバー', 'シンクロナイズ', 'リレーショナル']);
assert.equal(get('confirm-answer').disabled, true);
radios()[0].checked = true;
get('answer-choices').emit('change');
assert.equal(get('confirm-answer').disabled, false);
assert.equal(question24.attributes.get('data-answered'), 'false');
get('previous-question').emit('click');
assert.equal(get('answer-choices').hidden, true);
question24.emit('click');
assert.equal(radios().some(radio => radio.checked), false);
radios()[1].checked = true;
get('answer-choices').emit('change');
get('confirm-answer').emit('click');
assert.equal(get('answer-choices').disabled, true);
get('confirm-answer').emit('click');
assert.equal(radios()[1].checked, false);
assert.equal(get('answer-choices').disabled, false);
radios()[1].checked = true;
get('answer-choices').emit('change');
get('confirm-answer').emit('click');
answerAnimation().onfinish();
assert.match(question24.attributes.get('aria-label'), /解答 シリアルナンバー/);
assert.equal(get('quiz').hidden, false);
assert.equal(get('question-image').src, 'images/speed-25.png');
for (const [index, response] of [
  [10, '闘い'], [11, '2進数'], [12, '掻器'], [13, 'さいと'], [14, 'ＩＤＥＡ'],
  [15, 'ラベル'], [16, '痛心'], [17, '鳥居'], [18, '転回'], [19, '餘論'],
  [20, '韜晦'], [21, '腸整'], [22, '課目'], [24, 'りれー'], [25, 'こゝろ'],
  [26, 'ＬＩＯＮ'], [27, '安心感'], [28, 'ワイン'], [29, '右中'], [30, 'フイルム'],
  [31, '鴾'], [32, '折合'], [33, '精緻'], [34, 'ディープ'], [35, 'tomato'],
  [36, '蠟燭'], [37, '広遠'], [39, '甜菜'], [40, 'きょうてき'],
]) {
  questionButtons()[index].emit('click');
  get('answer').value = response;
  get('confirm-answer').emit('click');
}
assert.equal(get('question-title').textContent, '第50問');
assert.equal(get('next-question').disabled, true);
questionButtons()[38].emit('click');
assert.deepEqual(radios().map(radio => radio.value), ['剣', '冠', '花', '星']);
assert.deepEqual(get('choice-options').children.map(option => option.children[1].textContent), ['①', '②', '③', '④']);
radios()[0].checked = true;
get('answer-choices').emit('change');
get('confirm-answer').emit('click');
questionButtons()[0].emit('click');
assert.equal(get('answer').value, 'カイシ');
assert.equal(get('answer').disabled, true);
get('answer').value = '未確定の変更';
get('end-exam').emit('click');
assert.equal(get('score').textContent, '41 / 41 問正解');
assert.equal(get('points-score').textContent, '82 / 82 点');
const canonicalAnswers = [
  'かいし', 'かふぇ', '腹', 'ほうせき', '時計', 'にく', '空', 'ドイツ', 'こはだ', '記録',
  'たたかい', '二進数', 'そうき', 'サイト', 'IDEA', 'らべる', 'ツウシン', 'とりい', 'てんかい', 'ヨロン',
  'トウカイ', 'ちょうせい', 'かもく', 'シリアルナンバー', 'リレー', 'ココロ', 'ライオン', 'アンシンカン', 'WINE', 'うちゅう',
  'Film', 'トキ', 'おりあい', 'せいち', 'Deep', 'TOMATO', 'ろうそく', 'コウエン', '剣', 'てんさい', 'きょうてき',
];
assert.deepEqual(get('review').children.map(row => row.children[1].textContent.split(' ／ 正答 ')[1]), canonicalAnswers);
assert.deepEqual(get('review').children.map(row => row.children[0].textContent), Array.from({ length: 41 }, (_, index) => `第${index === 40 ? 50 : index + 1}問　正解（2 / 2点）`));
get('return').emit('click');
selection('Speed', 5, 41);

for (const response of ['何奴', '独逸']) {
  get('start').emit('click');
  questionButtons()[7].emit('click');
  get('answer').value = response;
  get('confirm-answer').emit('click');
  get('end-exam').emit('click');
  assert.equal(get('review').children[7].children[0].textContent, '第8問　不正解（0 / 2点）');
  get('return').emit('click');
}

// Exercise the existing Order flow with its release flag enabled only for this test.
vm.runInContext('exams[2].comingSoon = false', context);
get('previous').emit('click');
get('start').emit('click');
assert.equal(questionButtons()[1].disabled, false);
assert.equal(questionButtons()[2].disabled, true);
questionButtons()[2].emit('click');
assert.match(get('question-title').textContent, /第1問/);
get('answer').value = 'こね';
get('confirm-answer').emit('click');
answerAnimation().onfinish();
assert.equal(get('previous-question').disabled, true);
get('previous-question').emit('click');
questionButtons()[0].emit('click');
assert.match(get('question-title').textContent, /第2問/);
get('answer').value = 'お';
get('answer').emit('input');
now += 90_000;
document.emit('visibilitychange');
assert.match(get('result-message').textContent, /自動で提出/);
assert.equal(get('score').textContent, '1 / 3 問正解');
console.log('Pass: card selection, pointer and keyboard handling, central snap state, content synchronization, answer retention, scoring, forward-only navigation, and timed submission.');
