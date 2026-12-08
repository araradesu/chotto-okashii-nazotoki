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
const elements = new Map([...html.matchAll(/\bid="([^"]+)"/g)].map(([, id]) => [id, new Element()]));
const get = id => {
  assert.ok(elements.has(id), `Missing element ${id}`);
  return elements.get(id);
};
const document = Object.assign(new Element(), { getElementById: get, createElement: () => new Element() });
let reduceMotion = false;
const window = Object.assign(new Element(), { scrollTo() {}, setInterval() { return 1; }, confirm() { return true; }, matchMedia() { return { matches: reduceMotion }; } });
let now = 0;
vm.runInNewContext(html.match(/<script>([\s\S]+)<\/script>/)[1], {
  document, window, performance: { now: () => now }, Date: { now: () => now }, clearInterval() {}
});

function selection(name, minutes, count) {
  assert.equal(get('detail-title').textContent, name);
  assert.equal(get('duration').textContent, minutes);
  assert.equal(get('total').textContent, count);
  const centered = get('stage').children.filter(card => card.attributes.get('aria-pressed') === 'true');
  assert.equal(centered.length, 1);
  assert.equal(centered[0].properties.get('--scale'), 1);
  assert.match(centered[0].innerHTML, new RegExp(name));
}

function swipe(pointerType, dx) {
  const pointer = { pointerId: 2, isPrimary: true, button: 0, clientY: 40, pointerType };
  get('stage').emit('pointerdown', { ...pointer, clientX: 160 });
  window.emit('pointermove', { ...pointer, clientX: 160 + dx });
  assert.equal(get('stage').captured, pointer.pointerId);
  window.emit('pointerup', { ...pointer, clientX: 160 + dx });
}

selection('Speed', 5, 30);
get('next').emit('click');
selection('Deep', 30, 5);
window.emit('keydown', { key: 'ArrowRight' });
selection('Order', 12, 10);
swipe('mouse', -105);
selection('Speed', 5, 30);
swipe('touch', 105);
selection('Order', 12, 10);
get('stage').children[0].emit('click');
selection('Speed', 5, 30);

get('start').emit('click');
assert.equal(get('timer').textContent, '01:00');
const questionButtons = () => get('question-list').children;
assert.equal(questionButtons().length, 3);
assert.equal(questionButtons()[0].attributes.get('aria-current'), 'step');
assert.equal(questionButtons()[0].attributes.get('data-answered'), 'false');
assert.equal(get('question-image').src, 'images/speed-01.png');
assert.equal(questionButtons()[0].children[2].src, 'images/speed-01.png');
assert.equal(get('previous-question').disabled, true);
assert.equal(get('next-question').disabled, false);
get('mark-question').emit('click');
assert.equal(get('mark-question').attributes.get('aria-pressed'), 'true');
get('answer').value = 'カイシ';
get('answer').emit('input');
assert.equal(questionButtons()[0].attributes.get('data-answered'), 'false');
assert.doesNotMatch(questionButtons()[0].attributes.get('aria-label'), /カイシ|未入力/);
get('next-question').emit('click');
assert.equal(questionButtons()[1].attributes.get('aria-current'), 'step');
const outgoingImage = get('outgoing-question-image');
const mainImage = get('question-image');
const outgoingFrames = () => outgoingImage.animations.at(-1).keyframes;
const incomingFrames = () => mainImage.animations.at(-1).keyframes;
assert.equal(outgoingImage.src, 'images/speed-01.png');
assert.match(outgoingFrames()[1].transform, /\(32px\)/);
assert.match(incomingFrames()[0].transform, /\(32px\)/);
const interruptedAnimation = mainImage.animations.at(-1);
get('previous-question').emit('click');
assert.equal(interruptedAnimation.cancelled, true);
assert.match(outgoingFrames()[1].transform, /\(-32px\)/);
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
get('answer').value = 'カイシ';
get('confirm-answer').emit('click');
assert.equal(questionButtons()[0].attributes.get('data-answered'), 'true');
assert.match(questionButtons()[0].attributes.get('aria-label'), /配点2点.*カイシ.*あとで解く/);
assert.equal(get('mark-question').attributes.get('aria-pressed'), 'false');
assert.equal(get('question-image').src, 'images/speed-02.png');
get('answer').value = 'かふぇ';
get('confirm-answer').emit('click');
assert.equal(get('question-image').src, 'images/speed-03.png');
assert.equal(get('next-question').disabled, true);
get('answer').value = 'はら';
get('answer').emit('input');
assert.equal(questionButtons()[2].attributes.get('data-answered'), 'false');
get('confirm-answer').emit('click');
assert.equal(get('quiz').hidden, false);
questionButtons()[0].emit('click');
assert.equal(get('answer').value, 'カイシ');
assert.equal(get('mark-question').attributes.get('aria-pressed'), 'true');
get('mark-question').emit('click');
assert.equal(get('mark-question').attributes.get('aria-pressed'), 'false');
get('answer').value = '未確定の変更';
get('end-exam').emit('click');
assert.equal(get('score').textContent, '3 / 3 問正解');
assert.equal(get('points-score').textContent, '6 / 6 点');
assert.deepEqual(get('review').children.map(row => row.children[0].textContent), ['第1問　正解（2 / 2点）', '第2問　正解（2 / 2点）', '第3問　正解（2 / 2点）']);
get('return').emit('click');
selection('Speed', 5, 30);

get('previous').emit('click');
get('start').emit('click');
assert.equal(get('mark-question').hidden, true);
assert.equal(questionButtons()[1].disabled, false);
assert.equal(questionButtons()[2].disabled, true);
questionButtons()[2].emit('click');
assert.match(get('question-title').textContent, /第1問/);
get('answer').value = 'こね';
get('confirm-answer').emit('click');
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
