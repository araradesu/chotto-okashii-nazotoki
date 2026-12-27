import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

class Element {
  constructor() {
    this.listeners = new Map();
    this.children = [];
    this.attributes = new Map();
    this.properties = new Map();
    this.dataset = {};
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
  showModal() { this.open = true; }
  close() { this.open = false; }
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
const intervals = new Map();
const timeouts = new Map();
let nextInterval = 0;
function advance(ms) {
  now += ms;
  for (const callback of [...intervals.values()]) callback();
  for (const [callback, deadline] of timeouts) {
    if (now < deadline) continue;
    timeouts.delete(callback);
    callback();
  }
}
const window = Object.assign(new Element(), { scrollTo() {}, setTimeout(callback, delay) { timeouts.set(callback, now + delay); }, setInterval(callback) { intervals.set(++nextInterval, callback); return nextInterval; }, confirm() { return true; }, matchMedia() { return { matches: reduceMotion }; } });
const savedResults = new Map();
window.localStorage = {
  getItem: key => savedResults.get(key) ?? null,
  setItem: (key, value) => savedResults.set(key, value),
};
const linkReleaseAt = Date.parse('2026-12-27T12:00:00+09:00');
let now = linkReleaseAt;
const context = vm.createContext({
  document, window, performance: { now: () => now }, Date: { now: () => now, parse: Date.parse }, clearInterval(id) { intervals.delete(id); }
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
  const comingSoon = minutes === undefined;
  assert.ok(!get('details').open);
  assert.equal(get('open-overview').disabled, comingSoon);
  assert.equal(get('start').disabled, comingSoon);
  if (comingSoon) {
    assert.match(centered[0].innerHTML, /Coming Soon/);
    assert.doesNotMatch(centered[0].innerHTML, /Deep|Order/);
    assert.doesNotMatch(get('selection-status').textContent, /Deep|Order/);
    get('open-overview').emit('click');
    assert.ok(!get('details').open);
    assert.doesNotMatch(centered[0].innerHTML, /card-meta/);
    get('start').emit('click');
    assert.ok(!get('home').hidden);
  } else {
    assert.match(centered[0].innerHTML, new RegExp(name));
    assert.equal(get('detail-title').textContent, name);
    assert.equal(get('duration').textContent, minutes);
    assert.equal(get('total').textContent, count);
    assert.match(centered[0].innerHTML, name === 'Link' ? /全部繋がってる/ : /悩んでる時間は無い/);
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

selection('Speed', 10, 50);
get('next').emit('click');
selection('Link', 25, 20);
window.emit('keydown', { key: 'ArrowRight' });
selection('Order');
swipe('mouse', -105);
selection('Speed', 10, 50);
swipe('touch', 105);
selection('Order');
get('stage').children[0].emit('click');
selection('Speed', 10, 50);

get('open-overview').emit('click');
assert.equal(get('open-question-gallery').hidden, true);
assert.equal(get('details').open, true);
window.emit('keydown', { key: 'ArrowRight' });
assert.equal(get('detail-title').textContent, 'Speed');
get('close-overview').emit('click');
assert.equal(get('details').open, false);
get('open-overview').emit('click');
get('start').emit('click');
assert.equal(get('details').open, false);
assert.equal(get('session').inert, true);
assert.equal(get('exam-countdown').textContent, '3');
advance(1000);
assert.equal(get('exam-countdown').textContent, '2');
advance(1000);
assert.equal(get('exam-countdown').textContent, '1');
advance(999);
assert.equal(get('session').inert, true);
assert.equal(get('timer').textContent, '10:00');
advance(1);
assert.equal(get('session').inert, false);
assert.equal(get('exam-countdown').textContent, '試験開始');
assert.equal(get('timer').textContent, '10:00');
advance(1000);
assert.equal(get('timer').textContent, '09:59');
assert.equal(get('confirm-answer').disabled, true);
const questionButtons = () => get('question-list').children;
assert.equal(questionButtons().length, 50);
for (const [index, button] of questionButtons().entries()) {
  const filename = `images/speed-${String(index + 1).padStart(2, '0')}${index === 28 ? "-v3" : ""}.png`;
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
  [31, '鴾'], [32, 'oriai'], [33, '精緻'], [34, 'ディープ'], [35, 'tomato'],
  [36, '蠟燭'], [37, '広遠'], [39, '甜菜'], [40, 'ＬＥＦＴ'], [41, '夏'],
  [42, 'ｽﾄﾗｲｷ'], [43, '懐中電灯'], [44, '道傍'], [45, 'ショップ'],
  [46, 'タコ焼き'], [47, 'ＮＯＴＥ'], [48, 'ﾈｯｸﾚｽ'], [49, '強敵'],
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
advance(64_000);
get('end-exam').emit('click');
assert.equal(get('end-confirmation').open, true);
advance(2000);
assert.equal(get('confirmation-time').textContent, '08:53');
get('confirm-end').emit('click');
assert.equal(get('exam-countdown').textContent, '試験終了');
assert.equal(get('session').inert, true);
assert.equal(get('quiz').hidden, false);
advance(2999);
assert.equal(get('results').hidden, true);
advance(1);
assert.equal(get('exam-intro').hidden, true);
assert.equal(get('session').inert, false);
assert.equal(get('points-score').textContent, '100点');
assert.equal(get('results').dataset.reveal, 'heading');
assert.equal(get('score-roll').hidden, true);
advance(150);
assert.equal(get('results').dataset.reveal, 'rolling');
assert.match(get('score-roll').textContent, /^\d+点$/);
advance(1999);
assert.equal(get('results').dataset.reveal, 'rolling');
advance(1);
assert.equal(get('results').dataset.reveal, 'impact');
assert.equal(get('score-roll').hidden, true);
advance(750);
assert.equal(get('results').dataset.reveal, 'complete');

assert.equal(get('share-participation').hidden, false);
const participationUrl = new URL(get('share-participation').href);
assert.equal(participationUrl.origin + participationUrl.pathname, 'https://twitter.com/intent/tweet');
assert.equal(participationUrl.searchParams.get('text'), `#ちょっとおかしい謎解き模擬試験
時間が短すぎる試験「Speed」を受験した！

受験はコチラから↓
https://araradesu.github.io/chotto-okashii-nazotoki/share/speed/participation.html`);
assert.equal(get('share-result').hidden, false);
const shareUrl = new URL(get('share-result').href);
assert.equal(shareUrl.origin + shareUrl.pathname, 'https://twitter.com/intent/tweet');
assert.equal(shareUrl.searchParams.get('text'), `#ちょっとおかしい謎解き模擬試験
時間が短すぎる試験「Speed」を受験した！

＜受験結果＞
得点：100点
【１級】認定！

受験はコチラから↓
https://araradesu.github.io/chotto-okashii-nazotoki/share/speed/1.html`);
assert.equal(get('rank-number').textContent, '1');
assert.equal(get('rank-prefix').textContent, '');
assert.equal(get('rank-label').dataset.rank, '１級');
assert.equal(get('score').dataset.distinction, 'true');
assert.equal(get('answer-time').textContent, '1分05秒');
const canonicalAnswers = [
  'かいし', 'かふぇ', '腹', 'ほうせき', '時計', 'にく', '空', 'ドイツ', 'こはだ', '記録',
  'たたかい', '二進数', 'そうき', 'サイト', 'IDEA', 'らべる', 'ツウシン', 'とりい', 'てんかい', 'ヨロン',
  'トウカイ', 'ちょうせい', 'かもく', 'シリアルナンバー', 'リレー', 'ココロ', 'ライオン', 'アンシンカン', 'WINE', 'うちゅう',
  'Film', 'トキ', 'おりあい', 'せいち', 'Deep', 'TOMATO', 'ろうそく', 'コウエン', '剣', 'てんさい',
  'レフト', 'なつ', 'ストライキ', 'かいちゅうでんとう', 'みちばた', 'SHOP', 'takoyaki', 'NOTE', 'ネックレス', 'きょうてき',
];
assert.deepEqual(get('review').children.map(row => row.children[4].children[0].textContent), canonicalAnswers);
assert.deepEqual(get('review').children.map(row => row.children[0].children[0].textContent), Array.from({ length: 50 }, (_, index) => String(index + 1).padStart(2, '0')));
assert.ok(get('review').children.every(row => row.children[3].children[0].textContent === '○'));
assert.equal(get('review').children[0].children[1].textContent, '2点');
assert.equal(get('review').children[0].children[4].children[0].className, 'review-answer-text');
get('review').children[32].children[0].children[0].emit('click');
assert.equal(get('review-preview').open, true);
assert.equal(get('review-preview-title').textContent, '第33問');
assert.equal(get('review-preview-image').src, 'images/speed-33.png');
const explanationToggle = get('toggle-review-explanation');
explanationToggle.emit('click');
assert.equal(get('review-preview-image').src, 'images/explanations/speed-33.jpg');
assert.equal(explanationToggle.textContent, '問題を見る');
explanationToggle.emit('click');
assert.equal(get('review-preview-image').src, 'images/speed-33.png');
get('close-review-preview').emit('click');
assert.equal(get('review-preview').open, false);
const rankForScore = vm.runInContext('rankForScore', context);
for (const [minimum, maximum, rank] of [
  [0, 19, '８級'], [20, 29, '７級'], [30, 39, '６級'], [40, 49, '５級'], [50, 59, '４級'],
  [60, 69, '３級'], [70, 79, '準２級'], [80, 89, '２級'], [90, 99, '準１級'], [100, 100, '１級'],
]) {
  assert.equal(rankForScore(minimum), rank);
  assert.equal(rankForScore(maximum), rank);
}
get('return').emit('click');
const savedSpeedResult = JSON.parse(savedResults.get('chotto-nazotoki:last-result:Speed'));
assert.equal(savedSpeedResult.rank, '１級');
assert.equal(savedSpeedResult.score, 100);
// Simulate reopening the site with only the stored result available.
vm.runInContext('completedExams.clear()', context);
get('open-overview').emit('click');
assert.equal(get('open-question-gallery').hidden, false);
get('open-question-gallery').emit('click');
assert.equal(get('question-gallery').open, true);
const galleryQuestions = get('question-gallery-grid').children;
assert.equal(galleryQuestions.length, 50);
for (const [index, button] of galleryQuestions.entries()) {
  button.emit('click');
  assert.equal(get('review-preview-image').src, questionButtons()[index].children[2].src);
  explanationToggle.emit('click');
  const explanation = `images/explanations/speed-${String(index + 1).padStart(2, '0')}.jpg`;
  assert.equal(get('review-preview-image').src, index === 24 ? `${explanation}?v=2` : explanation);
  assert.ok(readFileSync(new URL(`../docs/${explanation}`, import.meta.url)).length > 0);
  get('close-review-preview').emit('click');
}
get('close-question-gallery').emit('click');
get('close-overview').emit('click');
selection('Speed', 10, 50);

for (const response of ['何奴', '独逸']) {
  get('open-overview').emit('click');
  get('start').emit('click');
  advance(3000);
  questionButtons()[7].emit('click');
  get('answer').value = response;
  get('confirm-answer').emit('click');
  get('end-exam').emit('click');
  get('confirm-end').emit('click');
  advance(3000);
  assert.equal(get('review').children[7].children[3].children[0].textContent, '×');
  assert.equal(get('review').children[7].children[1].textContent, '2点');
  assert.equal(get('review').children[0].children[3].children[1].textContent, '未解答');
  assert.equal(get('answer-time').textContent, '10分00秒');
  assert.equal(get('score').dataset.distinction, 'false');
  assert.equal(get('rank-label').dataset.rank, '８級');
  get('return').emit('click');
}

// Carry the timed result into overtime without changing its answers or score.
reduceMotion = true;
get('open-overview').emit('click');
get('start').emit('click');
advance(3000);
get('answer').value = '開始';
get('confirm-answer').emit('click');
get('answer').value = '違う';
get('confirm-answer').emit('click');
questionButtons()[23].emit('click');
radios()[0].checked = true;
get('confirm-answer').emit('click');
get('end-exam').emit('click');
get('confirm-end').emit('click');
advance(3000);
assert.equal(get('points-score').textContent, '2点');
const wrongAnswerCell = get('review').children[1].children[4];
assert.equal(wrongAnswerCell.textContent, undefined);
assert.equal(wrongAnswerCell.children[0].textContent, '正答を表示');
const blankAnswerCell = get('review').children[2].children[4];
assert.equal(blankAnswerCell.children[0].textContent, '正答を表示');
get('extend-exam').emit('click');
advance(600_000);
document.emit('visibilitychange');
assert.equal(get('quiz').hidden, false);
assert.equal(get('extension-clock').hidden, false);
assert.equal(get('clock').hidden, true);
assert.equal(get('end-exam').textContent, '採点する');
assert.equal(get('answer').value, '違う');
assert.equal(get('answer').disabled, false);
questionButtons()[0].emit('click');
assert.equal(get('confirm-answer').textContent, '正解済み');
assert.equal(get('confirm-answer').disabled, true);
get('confirm-answer').emit('click');
assert.equal(get('answer').value, '開始');
assert.equal(questionButtons()[0].attributes.get('data-extension-state'), 'correct');
questionButtons()[23].emit('click');
assert.equal(radios()[0].checked, true);
assert.equal(get('answer-choices').disabled, false);
questionButtons()[1].emit('click');
get('answer').value = 'CAFE';
get('confirm-answer').emit('click');
assert.equal(questionButtons()[1].attributes.get('data-extension-state'), 'confirmed');
get('end-exam').emit('click');
assert.equal(get('result-heading').textContent, '延長戦の結果');
assert.equal(get('share-participation').hidden, true);
assert.equal(get('share-result').hidden, true);
assert.equal(get('points-score').textContent, '4点');
assert.equal(get('exam-rank').hidden, true);
assert.equal(get('result-time').hidden, true);
get('switch-result').emit('click');
assert.equal(get('result-heading').textContent, '試験結果');
assert.equal(get('points-score').textContent, '2点');
assert.equal(get('answer-time').textContent, '10分00秒');
assert.equal(get('review').children[1].children[2].textContent, '違う');
const officialAnswer = get('review').children[1].children[4];
officialAnswer.children[0].emit('click');
assert.equal(officialAnswer.children[0].textContent, 'かふぇ');
get('switch-result').emit('click');
assert.equal(get('points-score').textContent, '4点');
get('switch-result').emit('click');
assert.equal(get('review').children[1].children[4].children[0].textContent, 'かふぇ');
get('extend-exam').emit('click');
assert.equal(questionButtons()[1].attributes.get('data-extension-state'), 'correct');
get('end-exam').emit('click');
get('return').emit('click');
reduceMotion = false;

// Exercise the existing Order flow with its release flag enabled only for this test.
vm.runInContext('exams[2].comingSoon = false', context);
get('previous').emit('click');
get('open-overview').emit('click');
get('start').emit('click');
advance(3000);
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
get('end-exam').emit('click');
assert.equal(get('end-confirmation').open, true);
now += 90_000;
document.emit('visibilitychange');
assert.equal(get('end-confirmation').open, false);
assert.equal(get('exam-countdown').textContent, '試験終了');
assert.equal(get('results').hidden, true);
advance(3000);
assert.equal(get('points-score').textContent, '1点');
assert.equal(get('answer-time').textContent, '1分30秒');
// Open the Link title from a share link and verify its free navigation and scoring.
get('return').emit('click');
window.location = { search: '?exam=link' };
const linkContext = vm.createContext({
  document, window, performance: { now: () => now }, Date: { now: () => now, parse: Date.parse },
  clearInterval(id) { intervals.delete(id); }
});
vm.runInContext(html.match(/<script>([\s\S]+)<\/script>/)[1], linkContext);
assert.equal(get('detail-title').textContent, 'Link');
assert.equal(get('duration').textContent, 25);
assert.equal(get('total').textContent, 20);
get('open-overview').emit('click');
get('start').emit('click');
advance(3000);
assert.equal(get('timer').textContent, '25:00');
assert.equal(questionButtons().length, 20);
assert.equal(questionButtons()[2].disabled, false);
questionButtons()[2].emit('click');
assert.equal(get('question-image').src, 'images/link-03.jpg');
assert.equal(get('question-title').textContent, '第3問');
questionButtons()[0].emit('click');
assert.equal(get('question-title').textContent, '第1問');
assert.equal(vm.runInContext('attempt.exam.questions.reduce((sum, question) => sum + question.points, 0)', linkContext), 100);
for (const [index, answer] of ['甕', '茸', '布'].entries()) {
  assert.ok(vm.runInContext(`attempt.exam.questions[${index}].answers.includes('${answer}')`, linkContext));
}
const bookmarkButton = get('question-bookmark');
bookmarkButton.emit('click');
assert.equal(bookmarkButton.attributes.get('aria-pressed'), 'true');
assert.equal(questionButtons()[0].attributes.get('data-bookmarked'), 'true');
assert.match(questionButtons()[0].attributes.get('aria-label'), /ブックマーク済み/);
questionButtons()[2].emit('click');
assert.equal(bookmarkButton.attributes.get('aria-pressed'), 'false');
questionButtons()[0].emit('click');
assert.equal(bookmarkButton.attributes.get('aria-pressed'), 'true');
bookmarkButton.emit('click');
assert.equal(questionButtons()[0].attributes.get('data-bookmarked'), 'false');
vm.runInContext('openQuestionPreview(attempt.exam, 19)', linkContext);
get('toggle-review-explanation').emit('click');
assert.equal(get('review-preview-image').src, 'images/link-explanations/20.png?v=2');
assert.equal(get('review-preview').dataset.scrollable, 'true');
assert.equal(get('review-preview-media').tabIndex, 0);
get('toggle-review-explanation').emit('click');
assert.equal(get('review-preview-image').src, 'images/link-20-v2.jpg');
assert.equal(get('review-preview').dataset.scrollable, 'false');
for (let number = 1; number <= 20; number++) {
  const filename = `../docs/images/link-explanations/${String(number).padStart(2, '0')}.png`;
  assert.ok(readFileSync(new URL(filename, import.meta.url)).length > 0);
}
// Links opened before noon cannot start Link and reload at the release time.
now = linkReleaseAt - 1000;
let reloaded = false;
window.location = { search: '?exam=link', reload() { reloaded = true; } };
const beforeReleaseContext = vm.createContext({
  document, window, performance: { now: () => now }, Date: { now: () => now, parse: Date.parse },
  clearInterval(id) { intervals.delete(id); }
});
vm.runInContext(html.match(/<script>([\s\S]+)<\/script>/)[1], beforeReleaseContext);
assert.equal(get('start').disabled, true);
assert.match(vm.runInContext('cards[1].innerHTML', beforeReleaseContext), /2026\/12\/27 12:00 Start/);
advance(999);
assert.equal(reloaded, false);
advance(1);
assert.equal(reloaded, true);
console.log('Pass: card selection, pointer and keyboard handling, central snap state, content synchronization, answer retention, scoring, forward-only navigation, and timed submission.');
