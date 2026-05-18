/* Be The Best — статическая логика на LocalStorage */

const LS = {
  user: "btb:user",
  users: "btb:users",
  attempts: "btb:attempts",
  activeAttempt: "btb:activeAttempt",
  theme: "btb:theme",
};
function getTheme() {
  return localStorage.getItem(LS.theme) || "day";
}

function applyTheme(theme) {
  document.documentElement.setAttribute("data-theme", theme);
}

function setTheme(theme) {
  localStorage.setItem(LS.theme, theme);
  applyTheme(theme);
}

function initTheme() {
  // применяем тему сразу при загрузке страницы
  applyTheme(getTheme());

  const btn = document.getElementById("themeToggle");
  if (!btn) return;

  const syncLabel = () => {
    const t = getTheme();
    btn.textContent = t === "day" ? "Ночная тема" : "Дневная тема";
    btn.setAttribute("aria-label", btn.textContent);
  };

  syncLabel();

  btn.addEventListener("click", () => {
    const next = getTheme() === "day" ? "night" : "day";
    setTheme(next);
    syncLabel();
    // баннеры переключатся CSS-ом автоматически
  });
}
// + тема
LS.theme = "btb:theme";
function getTheme() {
  return localStorage.getItem(LS.theme) || "day";
}
function setTheme(theme) {
  localStorage.setItem(LS.theme, theme);
  document.documentElement.setAttribute("data-theme", theme);
}

function initTheme() {
  // применяем тему при загрузке
  setTheme(getTheme());

  // кнопка в шапке (если есть)
  const btn = document.getElementById("themeToggle");
  if (btn) {
    const syncLabel = () => {
      const t = getTheme();
      btn.textContent = t === "day" ? "Ночная тема" : "Дневная тема";
      btn.setAttribute("aria-label", btn.textContent);
    };
    syncLabel();

    btn.addEventListener("click", () => {
      const next = getTheme() === "day" ? "night" : "day";
      setTheme(next);
      syncLabel();
      // баннер переключится автоматически через CSS (display:none)
    });
  }
}

function read(key, fallback) {
  try {
    const v = localStorage.getItem(key);
    return v ? JSON.parse(v) : fallback;
  } catch {
    return fallback;
  }
}
function write(key, value) {
  localStorage.setItem(key, JSON.stringify(value));
}

function $(sel, root = document) {
  return root.querySelector(sel);
}
function $all(sel, root = document) {
  return Array.from(root.querySelectorAll(sel));
}

function nowISO() {
  return new Date().toISOString();
}

function difficultyLabel(d) {
  return d === "easy" ? "Лёгкий" : d === "medium" ? "Средний" : "Сложный";
}

function categoryById(id) {
  return (window.BTB_DATA?.categories || []).find(c => c.id === id);
}
function testById(id) {
  return (window.BTB_DATA?.tests || []).find(t => t.id === id);
}
function testBySlug(slug) {
  return (window.BTB_DATA?.tests || []).find(t => t.slug === slug);
}

function currentUser() {
  return read(LS.user, null);
}

function setHeaderAuth() {
  const user = currentUser();
  const slot = $("#authSlot");
  if (!slot) return;

  if (user) {
    slot.innerHTML = `
      <a href="profile.html">ЛК</a>
      <form id="logoutForm" style="display:inline">
        <button class="btn btn--ghost" type="submit">Выйти</button>
      </form>
    `;
    $("#logoutForm").addEventListener("submit", (e) => {
      e.preventDefault();
      localStorage.removeItem(LS.user);
      // не удаляем users/attempts
      location.href = "index.html";
    });
  } else {
    slot.innerHTML = `
      <a href="login.html">Вход</a>
      <a class="btn" href="register.html">Регистрация</a>
    `;
  }
}

function seedDemoUserIfEmpty() {
  const users = read(LS.users, []);
  if (users.length === 0) {
    users.push({
      id: "u_admin",
      name: "Админ",
      email: "admin@example.com",
      password: "admin",
    });
    write(LS.users, users);
  }
}

function registerUser({ name, email, password }) {
  const users = read(LS.users, []);
  if (users.some(u => u.email.toLowerCase() === email.toLowerCase())) {
    return { ok: false, error: "Этот e-mail уже зарегистрирован." };
  }
  const user = { id: "u_" + Math.random().toString(16).slice(2), name, email, password };
  users.push(user);
  write(LS.users, users);
  write(LS.user, { id: user.id, name: user.name, email: user.email });
  return { ok: true };
}

function loginUser({ email, password }) {
  const users = read(LS.users, []);
  const u = users.find(x => x.email.toLowerCase() === email.toLowerCase() && x.password === password);
  if (!u) return { ok: false, error: "Неверный e-mail или пароль." };
  write(LS.user, { id: u.id, name: u.name, email: u.email });
  return { ok: true };
}

function saveAttempt(attempt) {
  const attempts = read(LS.attempts, []);
  attempts.push(attempt);
  write(LS.attempts, attempts);
}

function userAttempts(userId) {
  const attempts = read(LS.attempts, []);
  return attempts.filter(a => a.userId === userId).sort((a,b) => (b.finishedAt || "").localeCompare(a.finishedAt || ""));
}

function allAttempts() {
  return read(LS.attempts, []);
}

function computeScore(test, answersByQid) {
  let score = 0;
  let maxScore = 0;

  const details = test.questions.map(q => {
    maxScore += q.points;

    const selected = (answersByQid[q.id] || []).slice().sort();
    const correct = q.answers.filter(a => a.correct).map(a => a.id).sort();

    const isRight = JSON.stringify(selected) === JSON.stringify(correct);
    if (isRight) score += q.points;

    return {
      qid: q.id,
      text: q.text,
      points: q.points,
      type: q.type,
      selected,
      correct,
      explanation: q.explanation || "",
      isRight
    };
  });

  const percent = maxScore ? Math.round((score * 100) / maxScore) : 0;
  return { score, maxScore, percent, details };
}

function renderHome() {
  const grid = $("#popularGrid");
  if (!grid) return;

  const tests = window.BTB_DATA.tests.slice();
  // "популярность" в статике — по числу попыток
  const attempts = allAttempts();
  const passesByTest = attempts.reduce((acc, a) => {
    acc[a.testId] = (acc[a.testId] || 0) + 1;
    return acc;
  }, {});

  tests.sort((a,b) => (passesByTest[b.id] || 0) - (passesByTest[a.id] || 0));

  grid.innerHTML = tests.slice(0,6).map(t => {
    const cat = categoryById(t.categoryId);
    const passes = passesByTest[t.id] || 0;
    return `
      <div class="card">
        <div class="meta">
          <span class="pill">${cat?.name || "Тема"}</span>
          <span class="pill pill--diff">${difficultyLabel(t.difficulty)}</span>
        </div>
        <h3>${t.title}</h3>
        <p>${t.description || ""}</p>
        <div class="hr"></div>
        <div class="muted">Проходили: <b>${passes}</b></div>
        <div class="actions">
          <a class="btn" href="test.html?test=${encodeURIComponent(t.id)}">Начать</a>
          <a class="btn btn--ghost" href="catalog.html">В каталог</a>
        </div>
      </div>
    `;
  }).join("");

  const cats = $("#categoriesGrid");
  if (cats) {
    cats.innerHTML = window.BTB_DATA.categories.map(c => `
      <a class="card" href="catalog.html?category=${encodeURIComponent(c.id)}">
        <h3>${c.name}</h3>
        <p>${c.description || ""}</p>
      </a>
    `).join("");
  }
}

function renderCatalog() {
  const list = $("#catalogGrid");
  if (!list) return;

  const q = ($("#f_q")?.value || "").trim().toLowerCase();
  const category = $("#f_category")?.value || "";
  const difficulty = $("#f_difficulty")?.value || "";
  const sort = $("#f_sort")?.value || "popular";

  const attempts = allAttempts();
  const passesByTest = attempts.reduce((acc, a) => {
    acc[a.testId] = (acc[a.testId] || 0) + 1;
    return acc;
  }, {});

  let tests = window.BTB_DATA.tests.slice();

  if (q) tests = tests.filter(t => (t.title + " " + (t.description||"")).toLowerCase().includes(q));
  if (category) tests = tests.filter(t => t.categoryId === category);
  if (difficulty) tests = tests.filter(t => t.difficulty === difficulty);

  if (sort === "popular") tests.sort((a,b) => (passesByTest[b.id]||0) - (passesByTest[a.id]||0));
  if (sort === "new") tests.sort((a,b) => (a.id < b.id ? 1 : -1)); // условно

  list.innerHTML = tests.map(t => {
    const cat = categoryById(t.categoryId);
    const passes = passesByTest[t.id] || 0;
    const time = t.timeLimitSec ? `${Math.ceil(t.timeLimitSec/60)} мин` : "без таймера";
    return `
      <div class="card">
        <div class="meta">
          <span class="pill">${cat?.name || "Тема"}</span>
          <span class="pill pill--diff">${difficultyLabel(t.difficulty)}</span>
          <span class="pill">${t.questions.length} вопр.</span>
          <span class="pill">${time}</span>
        </div>
        <h3>${t.title}</h3>
        <p>${t.description || ""}</p>
        <div class="hr"></div>
        <div class="muted">Проходили: <b>${passes}</b></div>
        <div class="actions">
          <a class="btn" href="test.html?test=${encodeURIComponent(t.id)}">Начать</a>
        </div>
      </div>
    `;
  }).join("") || `<div class="card"><b>Ничего не найдено</b><p class="muted">Попробуйте изменить фильтры.</p></div>`;
}

function initCatalogFiltersFromQuery() {
  const url = new URL(location.href);
  const cat = url.searchParams.get("category") || "";
  const q = url.searchParams.get("q") || "";
  if ($("#f_category")) $("#f_category").value = cat;
  if ($("#f_q")) $("#f_q").value = q;
}

function initTestPage() {
  const root = $("#testRoot");
  if (!root) return;

  const url = new URL(location.href);
  const testId = url.searchParams.get("test");
  const test = testById(testId) || testBySlug(testId);
  if (!test) {
    root.innerHTML = `<div class="card"><b>Тест не найден</b></div>`;
    return;
  }

  // активная попытка (прогресс) — в localStorage
  let active = read(LS.activeAttempt, null);
  if (!active || active.testId !== test.id) {
    active = {
      id: "att_" + Math.random().toString(16).slice(2),
      testId: test.id,
      startedAt: nowISO(),
      userId: currentUser()?.id || null,
      qIndex: 0,
      answersByQid: {},
      timeLeft: test.timeLimitSec ?? null
    };
    write(LS.activeAttempt, active);
  }

  let timerId = null;

  function stopTimer() {
    if (timerId) clearInterval(timerId);
    timerId = null;
  }

  function finishAttempt(auto = false) {
    stopTimer();

    const calc = computeScore(test, active.answersByQid);
    const attempt = {
      id: active.id,
      testId: test.id,
      testTitle: test.title,
      userId: active.userId,
      userName: currentUser()?.name || "Гость",
      startedAt: active.startedAt,
      finishedAt: nowISO(),
      score: calc.score,
      maxScore: calc.maxScore,
      percent: calc.percent,
      details: calc.details,
      autoFinished: auto
    };
    saveAttempt(attempt);
    localStorage.removeItem(LS.activeAttempt);

    location.href = `result.html?attempt=${encodeURIComponent(attempt.id)}`;
  }

  function render() {
    const q = test.questions[active.qIndex];

    const cat = categoryById(test.categoryId);
    const progressText = `Вопрос ${active.qIndex + 1} / ${test.questions.length}`;

    root.innerHTML = `
      <div class="card">
        <div class="test-top">
          <div>
            <div class="meta">
              <span class="pill">${cat?.name || "Тема"}</span>
              <span class="pill pill--diff">${difficultyLabel(test.difficulty)}</span>
            </div>
            <h1 style="margin:6px 0 0 0">${test.title}</h1>
            <div class="progress">${progressText}</div>
          </div>
          ${test.timeLimitSec ? `<div class="timer" id="timer"></div>` : `<div class="badge">Без таймера</div>`}
        </div>

        <div class="hr"></div>

        <h3 style="margin:0 0 6px 0">${q.text}</h3>
        <div class="muted">Баллы за вопрос: <b>${q.points}</b></div>

        <div class="options" id="options"></div>

        <div class="actions">
          <button class="btn btn--ghost" id="prevBtn" ${active.qIndex === 0 ? "disabled" : ""}>Назад</button>
          <div class="spacer"></div>
          <button class="btn btn--blue" id="nextBtn">${active.qIndex === test.questions.length - 1 ? "Завершить" : "Далее"}</button>
        </div>

        <p class="hint" style="margin-top:10px">
          ${q.type === "single" ? "Один правильный ответ." : "Можно выбрать несколько вариантов."}
        </p>
      </div>
    `;

    const options = $("#options");
    const saved = active.answersByQid[q.id] || [];

    options.innerHTML = q.answers.map(a => {
      const checked = saved.includes(a.id);
      const inputType = q.type === "single" ? "radio" : "checkbox";
      return `
        <label class="opt">
          <input type="${inputType}" name="ans" value="${a.id}" ${checked ? "checked" : ""}>
          <span>${a.text}</span>
        </label>
      `;
    }).join("");

    $all('input[name="ans"]', options).forEach(inp => {
      inp.addEventListener("change", () => {
        const selected = $all('input[name="ans"]:checked', options).map(x => x.value);
        active.answersByQid[q.id] = selected;
        write(LS.activeAttempt, active);
      });
    });

    $("#prevBtn").addEventListener("click", () => {
      active.qIndex = Math.max(0, active.qIndex - 1);
      write(LS.activeAttempt, active);
      render();
    });

    $("#nextBtn").addEventListener("click", () => {
      // требование: ответ обязателен
      const selected = active.answersByQid[q.id] || [];
      if (selected.length === 0) {
        alert("Выберите вариант ответа.");
        return;
      }
      if (active.qIndex === test.questions.length - 1) {
        finishAttempt(false);
      } else {
        active.qIndex += 1;
        write(LS.activeAttempt, active);
        render();
      }
    });

    // timer
    if (test.timeLimitSec) {
      const el = $("#timer");
      const tick = () => {
        if (active.timeLeft == null) return;
        const m = Math.floor(active.timeLeft / 60);
        const s = active.timeLeft % 60;
        el.textContent = `⏱ ${String(m).padStart(2,"0")}:${String(s).padStart(2,"0")}`;
        el.classList.toggle("timer--danger", active.timeLeft <= 10);

        if (active.timeLeft <= 0) {
          finishAttempt(true);
          return;
        }
        active.timeLeft -= 1;
        write(LS.activeAttempt, active);
      };
      stopTimer();
      tick();
      timerId = setInterval(tick, 1000);
    }
  }

  render();
}

function renderResult() {
  const root = $("#resultRoot");
  if (!root) return;

  const url = new URL(location.href);
  const id = url.searchParams.get("attempt");
  const attempt = allAttempts().find(a => a.id === id);

  if (!attempt) {
    root.innerHTML = `<div class="card"><b>Результат не найден</b></div>`;
    return;
  }

  const percent = attempt.percent;
  const pill = percent >= 80 ? "pill--ok" : percent < 50 ? "pill--bad" : "pill--diff";

  root.innerHTML = `
    <div class="card">
      <h1 style="margin:0 0 6px 0">Результат</h1>
      <div class="meta">
        <span class="pill">${attempt.testTitle}</span>
        <span class="pill ${pill}">${attempt.score}/${attempt.maxScore} (${attempt.percent}%)</span>
        ${attempt.autoFinished ? `<span class="pill pill--bad">время вышло</span>` : ""}
      </div>
      <div class="actions">
        <a class="btn" href="test.html?test=${encodeURIComponent(attempt.testId)}">Пройти ещё</a>
        <a class="btn btn--ghost" href="catalog.html">К каталогу</a>
        <a class="btn btn--ghost" href="rating.html">Рейтинги</a>
      </div>
    </div>

    <h2 class="section-title">Разбор</h2>
    <div id="breakdown"></div>
  `;

  const breakdown = $("#breakdown");
  breakdown.innerHTML = attempt.details.map((d, idx) => `
    <div class="card">
      <div class="meta">
        <span class="pill">Вопрос ${idx + 1}</span>
        <span class="pill ${d.isRight ? "pill--ok" : "pill--bad"}">${d.isRight ? "Верно" : "Неверно"}</span>
        <span class="pill">${d.points} балл(ов)</span>
      </div>
      <b>${d.text}</b>
      <div class="hr"></div>
      <div class="muted">${d.explanation || ""}</div>
    </div>
  `).join("");
}

function renderRating() {
  const root = $("#ratingRoot");
  if (!root) return;

  // фильтры (демо): период/категория — для статической версии период не режем, категория режем по попыткам
  const categoryId = $("#r_category")?.value || "";
  const period = $("#r_period")?.value || "all";

  const attempts = allAttempts().filter(a => a.userId); // только авторизованные
  const tests = window.BTB_DATA.tests;

  const filtered = attempts.filter(a => {
    if (!categoryId) return true;
    const t = tests.find(x => x.id === a.testId);
    return t?.categoryId === categoryId;
  }).filter(a => {
    if (period === "all") return true;
    const dt = new Date(a.finishedAt);
    const now = new Date();
    const days = (now - dt) / (1000*60*60*24);
    if (period === "day") return days <= 1;
    if (period === "week") return days <= 7;
    if (period === "month") return days <= 30;
    return true;
  });

  // агрегируем по userId
  const map = new Map();
  for (const a of filtered) {
    const key = a.userId;
    const cur = map.get(key) || { userId: key, name: a.userName, points: 0, tests: 0 };
    cur.points += a.score;
    cur.tests += 1;
    map.set(key, cur);
  }

  let rows = Array.from(map.values());

  // добавим демо-лидерборд как "фон", если мало данных
  if (rows.length < 3) {
    for (const d of window.BTB_DATA.demoLeaderboard) {
      rows.push({ userId: "demo_" + d.name, name: d.name, points: d.points, tests: d.tests });
    }
  }

  rows.sort((a,b) => b.points - a.points || b.tests - a.tests);

  const me = currentUser();

  root.innerHTML = `
    <table class="table">
      <thead><tr><th>#</th><th>Ник</th><th>Баллы</th><th>Пройдено</th></tr></thead>
      <tbody>
        ${rows.map((r,i) => `
          <tr ${me && r.userId === me.id ? 'style="background:#fff7f3"' : ""}>
            <td>${i+1}</td>
            <td>${r.name}</td>
            <td><b>${r.points}</b></td>
            <td>${r.tests}</td>
          </tr>
        `).join("")}
      </tbody>
    </table>
  `;
}

function renderProfile() {
  const root = $("#profileRoot");
  if (!root) return;

  const user = currentUser();
  if (!user) {
    root.innerHTML = `
      <div class="card">
        <b>Нужна авторизация</b>
        <p class="muted">Войдите, чтобы видеть историю и рейтинг.</p>
        <div class="actions">
          <a class="btn" href="login.html">Вход</a>
          <a class="btn btn--ghost" href="register.html">Регистрация</a>
        </div>
      </div>
    `;
    return;
  }

  root.innerHTML = `
    <div class="grid">
      <div class="card">
        <h3>Профиль</h3>
        <div class="muted">${user.name}<br>${user.email}</div>
        <div class="actions">
          <a class="btn" href="profile-data.html">Личные данные</a>
        </div>
      </div>
      <div class="card">
        <h3>Рейтинг</h3>
        <p class="muted">Посмотреть своё место и очки.</p>
        <div class="actions">
          <a class="btn" href="profile-rating.html">Мой рейтинг</a>
        </div>
      </div>
      <div class="card">
        <h3>История</h3>
        <p class="muted">Результаты прохождений и разбор.</p>
        <div class="actions">
          <a class="btn" href="profile-history.html">История</a>
        </div>
      </div>
    </div>
  `;
}

function renderProfileData() {
  const root = $("#profileDataRoot");
  if (!root) return;

  const user = currentUser();
  if (!user) { location.href = "login.html"; return; }

  root.innerHTML = `
    <div class="card">
      <h1 style="margin:0 0 10px 0">Личные данные</h1>
      <form class="form" id="profileDataForm">
        <label>Имя
          <input name="name" value="${user.name}" required>
        </label>
        <label>E-mail
          <input value="${user.email}" disabled>
        </label>
        <div class="actions">
          <button class="btn" type="submit">Сохранить</button>
          <a class="btn btn--ghost" href="profile.html">Назад</a>
        </div>
      </form>
    </div>
  `;

  $("#profileDataForm").addEventListener("submit", (e) => {
    e.preventDefault();
    const name = e.target.name.value.trim();
    if (!name) return;

    // обновим пользователя
    write(LS.user, { ...user, name });

    // обновим в users
    const users = read(LS.users, []);
    const idx = users.findIndex(u => u.id === user.id);
    if (idx >= 0) {
      users[idx].name = name;
      write(LS.users, users);
    }

    location.reload();
  });
}

function renderProfileHistory() {
  const root = $("#profileHistoryRoot");
  if (!root) return;

  const user = currentUser();
  if (!user) { location.href = "login.html"; return; }

  const attempts = userAttempts(user.id);

  root.innerHTML = `
    <div class="card">
      <h1 style="margin:0 0 6px 0">История прохождений</h1>
      <p class="muted">Всего: <b>${attempts.length}</b></p>
    </div>

    ${attempts.length ? `
      <table class="table" style="margin-top:12px">
        <thead><tr><th>Дата</th><th>Тест</th><th>Результат</th><th></th></tr></thead>
        <tbody>
          ${attempts.map(a => `
            <tr>
              <td>${new Date(a.finishedAt).toLocaleString()}</td>
              <td>${a.testTitle}</td>
              <td><b>${a.score}</b>/${a.maxScore} (${a.percent}%)</td>
              <td><a href="result.html?attempt=${encodeURIComponent(a.id)}">Открыть</a></td>
            </tr>
          `).join("")}
        </tbody>
      </table>
    ` : `
      <div class="card" style="margin-top:12px">
        <b>Пока нет прохождений</b>
        <p class="muted">Перейдите в каталог и начните первый тест.</p>
        <div class="actions">
          <a class="btn" href="catalog.html">Каталог</a>
        </div>
      </div>
    `}
  `;
}

function renderProfileRating() {
  const root = $("#profileRatingRoot");
  if (!root) return;

  const user = currentUser();
  if (!user) { location.href = "login.html"; return; }

  const attempts = userAttempts(user.id);
  const points = attempts.reduce((s,a) => s + a.score, 0);
  const best = attempts.length ? Math.max(...attempts.map(a => a.percent)) : 0;

  root.innerHTML = `
    <div class="card">
      <h1 style="margin:0 0 6px 0">Мой рейтинг</h1>
      <div class="meta">
        <span class="pill">Очки: <b>${points}</b></span>
        <span class="pill">Тестов: <b>${attempts.length}</b></span>
        <span class="pill">Лучший %: <b>${best}</b></span>
      </div>
      <div class="actions">
        <a class="btn" href="rating.html">Открыть общий рейтинг</a>
        <a class="btn btn--ghost" href="profile.html">Назад</a>
      </div>
      <p class="hint">Очки суммируются по набранным баллам во всех прохождениях.</p>
    </div>
  `;
}

function initAuthPages() {
  const loginForm = $("#loginForm");
  if (loginForm) {
    loginForm.addEventListener("submit", (e) => {
      e.preventDefault();
      const email = e.target.email.value.trim();
      const password = e.target.password.value;

      const res = loginUser({ email, password });
      if (!res.ok) {
        $("#authError").textContent = res.error;
        return;
      }
      location.href = "profile.html";
    });
  }

  const regForm = $("#registerForm");
  if (regForm) {
    regForm.addEventListener("submit", (e) => {
      e.preventDefault();
      const name = e.target.name.value.trim();
      const email = e.target.email.value.trim();
      const password = e.target.password.value;
      const password2 = e.target.password2.value;

      if (!name || !email || !password || password !== password2) {
        $("#regError").textContent = "Проверьте поля (пароли должны совпадать).";
        return;
      }

      const res = registerUser({ name, email, password });
      if (!res.ok) {
        $("#regError").textContent = res.error;
        return;
      }
      location.href = "profile.html";
    });
  }
}

function initRatingFilters() {
  const form = $("#ratingFilters");
  if (!form) return;
  form.addEventListener("input", () => renderRating());
}

function fillSelects() {
  // Категории в каталоге
  const catSelect = $("#f_category");
  if (catSelect) {
    catSelect.innerHTML = `<option value="">Все темы</option>` + window.BTB_DATA.categories
      .map(c => `<option value="${c.id}">${c.name}</option>`).join("");
  }

  // Категории в рейтинге
  const rCat = $("#r_category");
  if (rCat) {
    rCat.innerHTML = `<option value="">Все темы</option>` + window.BTB_DATA.categories
      .map(c => `<option value="${c.id}">${c.name}</option>`).join("");
  }
}

document.addEventListener("DOMContentLoaded", () => {
  seedDemoUserIfEmpty();
  initTheme();          // <-- обязательно
  setHeaderAuth();
  fillSelects();

  renderHome();

  initCatalogFiltersFromQuery();
  const catalogFilters = $("#catalogFilters");
  if (catalogFilters) {
    catalogFilters.addEventListener("input", () => renderCatalog());
    catalogFilters.addEventListener("submit", (e) => { e.preventDefault(); renderCatalog(); });
    renderCatalog();
  }

  initTestPage();
  renderResult();

  initRatingFilters();
  renderRating();

  renderProfile();
  renderProfileData();
  renderProfileHistory();
  renderProfileRating();

  initAuthPages();
});