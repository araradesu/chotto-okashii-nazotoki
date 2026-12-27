const statusMessage = document.getElementById('status');
const login = document.getElementById('login');
const dashboard = document.getElementById('dashboard');
const exam = document.getElementById('exam');
const count = document.getElementById('count');
const average = document.getElementById('average');
const questions = document.getElementById('questions');
const refresh = document.getElementById('refresh');
const logout = document.getElementById('logout');
const stats = window.examStats;
let accessToken;

function clearResults() {
  count.textContent = '—';
  average.textContent = '—';
  questions.replaceChildren();
}

async function loadStats() {
  exam.disabled = refresh.disabled = logout.disabled = true;
  clearResults();
  statusMessage.textContent = '読み込み中…';
  try {
    const result = await stats.read(exam.value, accessToken);
    count.textContent = result.count.toLocaleString('ja-JP') + '件';
    average.textContent = result.average === null ? '—' : result.average + '点';
    const rate = value => (100 * value / result.count).toFixed(1) + '%';
    for (const question of result.questions) {
      const row = questions.insertRow();
      const number = document.createElement('th');
      number.scope = 'row';
      number.textContent = String(question.number).padStart(2, '0');
      row.append(number);
      row.insertCell().textContent = rate(question.correct);
      row.insertCell().textContent = rate(question.unanswered);
    }
    statusMessage.textContent = result.count ? '' : '提出された受験結果はまだありません。';
    return true;
  } catch (error) {
    statusMessage.textContent = error.message;
    return false;
  } finally {
    exam.disabled = refresh.disabled = logout.disabled = false;
  }
}

login.addEventListener('submit', async event => {
  event.preventDefault();
  const submit = login.querySelector('button');
  const password = document.getElementById('password');
  submit.disabled = true;
  statusMessage.textContent = 'ログイン中…';
  try {
    accessToken = await stats.signIn(document.getElementById('email').value, password.value);
    if (await loadStats()) {
      login.hidden = true;
      dashboard.hidden = false;
      exam.focus();
    } else {
      accessToken = undefined;
    }
  } catch (error) {
    statusMessage.textContent = error.message;
  } finally {
    password.value = '';
    submit.disabled = false;
  }
});

exam.addEventListener('change', loadStats);
refresh.addEventListener('click', loadStats);
logout.addEventListener('click', () => {
  accessToken = undefined;
  dashboard.hidden = true;
  login.hidden = false;
  clearResults();
  statusMessage.textContent = 'ログアウトしました。';
});

login.hidden = !stats.configured;
if (!stats.configured) statusMessage.textContent = 'Supabaseが未設定です。';
