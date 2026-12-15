(() => {
  'use strict';

  // البيانات المعتمدة للفرق الأربعة
  const TEAMS = [
    {
      id: 'fath-elite-u15',
      name: 'نخبة الفتح U15',
      grade: 'الثاني والثالث متوسط',
      matchesCount: 12,
      theme: 'green',
      badge: 'الفئة الأولى'
    },
    {
      id: 'fath-heroes-u13',
      name: 'أبطال الفتح U13',
      grade: 'الأول متوسط',
      matchesCount: 12,
      theme: 'navy',
      badge: 'الفئة الثانية'
    },
    {
      id: 'fath-cubs1-u12',
      name: 'أشبال الفتح 1 U12',
      grade: 'سادس ابتدائي',
      matchesCount: 12,
      theme: 'gold',
      badge: 'الفئة الثالثة'
    },
    {
      id: 'fath-cubs2-u12',
      name: 'أشبال الفتح 2 U12',
      grade: 'خامس ابتدائي',
      matchesCount: 9,
      theme: 'teal',
      badge: 'الفئة الرابعة'
    }
  ];

  const STORAGE_KEY = 'alfath_school_league_v1';

  // حالة التطبيق
  let selectedTeamId = null;
  let isAdminMode = false;
  let isEditing = false;
  let leagueData = {};

  // عناصر الواجهة
  const teamsSection = document.getElementById('teams-section');
  const teamsGrid = document.getElementById('teams-grid');
  const scheduleSection = document.getElementById('schedule-section');
  const backToTeamsBtn = document.getElementById('back-to-teams-btn');
  const selectedTeamNameEl = document.getElementById('selected-team-name');
  const selectedTeamGradeEl = document.getElementById('selected-team-grade');
  const selectedTeamMatchesCountEl = document.getElementById('selected-team-matches-count');
  const matchesTbody = document.getElementById('matches-tbody');

  const toggleAdminBtn = document.getElementById('toggle-admin-btn');
  const adminToolbar = document.getElementById('admin-toolbar');
  const adminModeHint = document.getElementById('admin-mode-hint');
  const saveChangesBtn = document.getElementById('save-changes-btn');
  const editAgainBtn = document.getElementById('edit-again-btn');
  const exportDataBtn = document.getElementById('export-data-btn');
  const importDataInput = document.getElementById('import-data-input');
  const feedbackBanner = document.getElementById('feedback-banner');
  const currentYearEl = document.getElementById('current-year');

  // إنشاء صفوف فارغة افتراضية لفريق محدد
  function createEmptyMatchesForTeam(team) {
    const rows = [];
    for (let i = 1; i <= team.matchesCount; i++) {
      rows.push({
        matchNumber: i,
        opponent: '',
        dateTimeDay: '',
        time: '',
        score: '',
        winner: ''
      });
    }
    return rows;
  }

  // التحقق من سلامة هيكل البيانات وضمان تطابق أعداد المباريات المعتمدة
  function sanitizeAndEnsureStructure(rawData) {
    const cleanData = {};
    TEAMS.forEach((team) => {
      const savedMatches = Array.isArray(rawData?.[team.id]) ? rawData[team.id] : [];
      const rows = [];
      for (let i = 1; i <= team.matchesCount; i++) {
        const existing = savedMatches.find((m) => Number(m.matchNumber) === i) || savedMatches[i - 1] || {};
        rows.push({
          matchNumber: i,
          opponent: typeof existing.opponent === 'string' ? existing.opponent.trim() : '',
          dateTimeDay: typeof existing.dateTimeDay === 'string' ? existing.dateTimeDay.trim() : '',
          time: typeof existing.time === 'string' ? existing.time.trim() : '',
          score: typeof existing.score === 'string' ? existing.score.trim() : '',
          winner: typeof existing.winner === 'string' ? existing.winner.trim() : ''
        });
      }
      cleanData[team.id] = rows;
    });
    return cleanData;
  }

  // تحميل البيانات من localStorage
  function loadLeagueData() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) {
        return sanitizeAndEnsureStructure({});
      }
      const parsed = JSON.parse(raw);
      return sanitizeAndEnsureStructure(parsed);
    } catch (error) {
      console.error('تعذر قراءة البيانات المحفوظة:', error);
      return sanitizeAndEnsureStructure({});
    }
  }

  // حفظ البيانات في localStorage
  function persistLeagueData() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(leagueData));
      return true;
    } catch (error) {
      console.error('تعذر حفظ البيانات محليًا:', error);
      return false;
    }
  }

  // إظهار رسالة تنبيه للمسؤول
  function showFeedback(message, type = 'success') {
    feedbackBanner.textContent = message;
    feedbackBanner.className = `feedback-banner ${type}`;
    feedbackBanner.classList.remove('hidden');
    window.clearTimeout(showFeedback._timer);
    showFeedback._timer = window.setTimeout(() => {
      feedbackBanner.classList.add('hidden');
    }, 4500);
  }

  // عرض بطاقات الفرق الأربعة في الصفحة الرئيسية
  function renderTeamCards() {
    teamsGrid.innerHTML = '';

    TEAMS.forEach((team) => {
      const card = document.createElement('button');
      card.type = 'button';
      card.className = 'team-card';
      card.dataset.theme = team.theme;
      card.setAttribute('aria-label', `${team.name} - ${team.grade} - ${team.matchesCount} مباراة`);

      card.innerHTML = `
        <div>
          <div class="card-top-row">
            <span class="team-category-tag">${team.badge}</span>
            <span class="team-matches-badge">${team.matchesCount} مباراة</span>
          </div>
          <h3 class="team-card-title">${team.name}</h3>
          <p class="team-card-grade">المرحلة الدراسية: ${team.grade}</p>
        </div>
        <div class="team-card-footer">
          <span>عرض جدول المباريات</span>
          <span class="card-arrow" aria-hidden="true">&#8592;</span>
        </div>
      `;

      card.addEventListener('click', () => openTeamSchedule(team.id));
      teamsGrid.appendChild(card);
    });
  }

  // فتح جدول فريق محدد وإخفاء الصفحة الرئيسية
  function openTeamSchedule(teamId) {
    const team = TEAMS.find((t) => t.id === teamId);
    if (!team) return;

    selectedTeamId = team.id;
    selectedTeamNameEl.textContent = team.name;
    selectedTeamGradeEl.textContent = `المرحلة الدراسية: ${team.grade}`;
    selectedTeamMatchesCountEl.textContent = `عدد المباريات: ${team.matchesCount} مباراة`;

    // إذا كان وضع المسؤول مفعلاً مسبقاً، نبدأ بوضع التحرير أو العرض حسب الحالة
    if (isAdminMode) {
      isEditing = true;
    }

    updateAdminUI();
    renderScheduleTable(team);

    teamsSection.classList.add('hidden');
    scheduleSection.classList.remove('hidden');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  // العودة إلى قائمة الفرق
  function returnToTeamsList() {
    // إذا كان هناك تعديلات غير محفوظة أثناء التحرير، نحفظها تلقائياً قبل الانتقال حتى لا تضيع
    if (isAdminMode && isEditing && selectedTeamId) {
      collectTableInputsToState(selectedTeamId, true);
    }

    selectedTeamId = null;
    feedbackBanner.classList.add('hidden');
    scheduleSection.classList.add('hidden');
    teamsSection.classList.remove('hidden');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  // بناء صفوف الجدول للفريق المختار فقط
  function renderScheduleTable(team) {
    const matches = leagueData[team.id] || createEmptyMatchesForTeam(team);
    matchesTbody.innerHTML = '';

    const editable = isAdminMode && isEditing;

    matches.forEach((match) => {
      const tr = document.createElement('tr');
      tr.dataset.matchNumber = String(match.matchNumber);

      // 1. رقم المباراة (ثابت لا يتكرر ولا يُعدّل)
      const tdNum = document.createElement('td');
      tdNum.innerHTML = `<span class="match-number-badge">${match.matchNumber}</span>`;
      tr.appendChild(tdNum);

      // 2. اسم الفريق (ثابت تلقائياً)
      const tdTeam = document.createElement('td');
      tdTeam.className = 'team-name-cell';
      tdTeam.textContent = team.name;
      tr.appendChild(tdTeam);

      if (editable) {
        // 3. الفريق المنافس
        tr.appendChild(createInputCell('opponent', match.opponent, 'اسم الفريق المنافس', 50));
        // 4. اليوم والتاريخ
        tr.appendChild(createInputCell('dateTimeDay', match.dateTimeDay, 'مثال: الأحد 1448/05/12', 40));
        // 5. الوقت
        tr.appendChild(createInputCell('time', match.time, 'مثال: 09:30 ص', 25));
        // 6. النتيجة
        tr.appendChild(createInputCell('score', match.score, '0 - 0', 15, true));
        // 7. الرابح
        tr.appendChild(createInputCell('winner', match.winner, 'اسم الفريق الفائز', 50));
      } else {
        // وضع العرض للزوار أو بعد حفظ المسؤول
        tr.appendChild(createDisplayCell(match.opponent, 'text'));
        tr.appendChild(createDisplayCell(match.dateTimeDay, 'text'));
        tr.appendChild(createDisplayCell(match.time, 'text'));
        tr.appendChild(createDisplayCell(match.score, 'score'));
        tr.appendChild(createDisplayCell(match.winner, 'winner'));
      }

      matchesTbody.appendChild(tr);
    });
  }

  function createInputCell(field, value, placeholder, maxLength, isScore = false) {
    const td = document.createElement('td');
    const input = document.createElement('input');
    input.type = 'text';
    input.className = isScore ? 'cell-input score-input' : 'cell-input';
    input.dataset.field = field;
    input.value = value || '';
    input.placeholder = placeholder;
    input.maxLength = maxLength;
    input.setAttribute('aria-label', placeholder);
    td.appendChild(input);
    return td;
  }

  function createDisplayCell(value, type) {
    const td = document.createElement('td');
    const cleanVal = (value || '').trim();

    if (!cleanVal) {
      td.innerHTML = '<span class="empty-cell-dash">—</span>';
      return td;
    }

    if (type === 'score') {
      const span = document.createElement('span');
      span.className = 'score-pill';
      span.textContent = cleanVal;
      td.appendChild(span);
    } else if (type === 'winner') {
      const span = document.createElement('span');
      span.className = 'winner-pill';
      span.textContent = cleanVal;
      td.appendChild(span);
    } else {
      td.textContent = cleanVal;
    }

    return td;
  }

  // التحقق من صحة المدخلات وجمعها من الجدول
  function collectTableInputsToState(teamId, silent = false) {
    const team = TEAMS.find((t) => t.id === teamId);
    if (!team) return false;

    const rows = Array.from(matchesTbody.querySelectorAll('tr'));
    if (rows.length !== team.matchesCount) {
      if (!silent) showFeedback('خطأ في عدد صفوف المباريات.', 'error');
      return false;
    }

    const updatedRows = [];
    // التحقق من صيغة النتيجة إن وُجدت (مثل 2-1 أو 3 : 0 أو 1 - 1)
    const scoreRegex = /^\d{1,2}\s*[-:]\s*\d{1,2}$/;

    for (let idx = 0; idx < rows.length; idx++) {
      const row = rows[idx];
      const matchNumber = idx + 1;
      const opponent = (row.querySelector('[data-field="opponent"]')?.value || '').trim();
      const dateTimeDay = (row.querySelector('[data-field="dateTimeDay"]')?.value || '').trim();
      const time = (row.querySelector('[data-field="time"]')?.value || '').trim();
      const score = (row.querySelector('[data-field="score"]')?.value || '').trim();
      const winner = (row.querySelector('[data-field="winner"]')?.value || '').trim();

      if (score && !scoreRegex.test(score)) {
        if (!silent) {
          showFeedback(`يرجى إدخال نتيجة صحيحة في المباراة رقم (${matchNumber}) بصيغة أرقام مثل: 2 - 1`, 'error');
          row.querySelector('[data-field="score"]')?.focus();
        }
        return false;
      }

      if (winner && !opponent && winner !== team.name && winner !== 'تعادل') {
        if (!silent) {
          showFeedback(`يرجى كتابة اسم الفريق المنافس قبل تحديد الرابح في المباراة رقم (${matchNumber}).`, 'error');
          row.querySelector('[data-field="opponent"]')?.focus();
        }
        return false;
      }

      updatedRows.push({
        matchNumber,
        opponent,
        dateTimeDay,
        time,
        score,
        winner
      });
    }

    leagueData[teamId] = updatedRows;
    return persistLeagueData();
  }

  // تحديث واجهة أزرار المسؤول
  function updateAdminUI() {
    if (!isAdminMode) {
      toggleAdminBtn.textContent = 'تفعيل وضع المسؤول';
      toggleAdminBtn.classList.remove('active');
      adminToolbar.classList.add('hidden');
      isEditing = false;
      return;
    }

    toggleAdminBtn.textContent = 'إغلاق وضع المسؤول';
    toggleAdminBtn.classList.add('active');
    adminToolbar.classList.remove('hidden');

    if (isEditing) {
      saveChangesBtn.classList.remove('hidden');
      editAgainBtn.classList.add('hidden');
      adminModeHint.textContent = 'أدخل بيانات المباريات في الخانات أدناه ثم اضغط على «حفظ التغييرات».';
    } else {
      saveChangesBtn.classList.add('hidden');
      editAgainBtn.classList.remove('hidden');
      adminModeHint.textContent = 'تم حفظ البيانات. اضغط على «تعديل البيانات» لإجراء أي تحديثات إضافية.';
    }
  }

  // تصدير البيانات كملف JSON
  function exportDataAsJson() {
    const dataStr = JSON.stringify(leagueData, null, 2);
    const blob = new Blob([dataStr], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'school-league-data.json';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    showFeedback('تم تصدير ملف البيانات بنجاح.', 'success');
  }

  // استيراد البيانات من ملف JSON
  function handleImportJson(event) {
    const file = event.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const parsed = JSON.parse(e.target.result);
        leagueData = sanitizeAndEnsureStructure(parsed);
        persistLeagueData();

        if (selectedTeamId) {
          const team = TEAMS.find((t) => t.id === selectedTeamId);
          if (team) renderScheduleTable(team);
        }
        showFeedback('تم استيراد البيانات وتحديث الجداول بنجاح.', 'success');
      } catch (err) {
        showFeedback('تعذر استيراد الملف؛ يرجى التأكد من اختيار ملف JSON صحيح.', 'error');
      } finally {
        importDataInput.value = '';
      }
    };
    reader.readAsText(file);
  }

  // ربط الأحداث
  function bindEvents() {
    backToTeamsBtn.addEventListener('click', returnToTeamsList);

    toggleAdminBtn.addEventListener('click', () => {
      isAdminMode = !isAdminMode;
      isEditing = isAdminMode;
      updateAdminUI();

      if (selectedTeamId) {
        const team = TEAMS.find((t) => t.id === selectedTeamId);
        if (team) renderScheduleTable(team);
      }
    });

    saveChangesBtn.addEventListener('click', () => {
      if (!selectedTeamId) return;
      const saved = collectTableInputsToState(selectedTeamId, false);
      if (saved) {
        isEditing = false;
        updateAdminUI();
        const team = TEAMS.find((t) => t.id === selectedTeamId);
        if (team) renderScheduleTable(team);
        showFeedback('تم حفظ بيانات المباريات بنجاح في هذا المتصفح.', 'success');
      }
    });

    editAgainBtn.addEventListener('click', () => {
      if (!selectedTeamId) return;
      isEditing = true;
      updateAdminUI();
      const team = TEAMS.find((t) => t.id === selectedTeamId);
      if (team) renderScheduleTable(team);
    });

    exportDataBtn.addEventListener('click', exportDataAsJson);
    importDataInput.addEventListener('change', handleImportJson);
  }

  // تهيئة الموقع عند التحميل
  function init() {
    if (currentYearEl) {
      currentYearEl.textContent = new Date().getFullYear();
    }
    leagueData = loadLeagueData();
    renderTeamCards();
    bindEvents();
  }

  init();
})();
