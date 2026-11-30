(function (root, factory) {
  const model = factory();
  if (typeof module === 'object' && module.exports) module.exports = model;
  else root.GinomeRoadmapModel = model;
})(typeof window === 'undefined' ? globalThis : window, function () {
  'use strict';

  const limits = Object.freeze({ goals: 12, tasks: 24, title: 120, notes: 1200, currentSelf: 600, url: 2048 });
  const taskTypes = Object.freeze(['professor', 'lab', 'requirement', 'activity', 'custom']);
  const record = value => value && typeof value === 'object' && !Array.isArray(value) ? value : {};
  const text = (value, limit) => typeof value === 'string' ? value.trim().slice(0, limit) : '';
  const owns = (value, key) => Object.prototype.hasOwnProperty.call(value, key);
  const copy = value => JSON.parse(JSON.stringify(value));
  const validId = value => typeof value === 'string' && /^[a-zA-Z0-9][a-zA-Z0-9_-]{0,63}$/.test(value);

  function safeUrl(value) {
    if (typeof value !== 'string') return '';
    const url = value.trim();
    if (!url || url.length > limits.url || !/^https?:\/\//i.test(url) || /[\u0000-\u001f\u007f]/.test(url)) return '';
    try {
      const parsed = new URL(url);
      if (!['http:', 'https:'].includes(parsed.protocol) || !parsed.hostname || parsed.username || parsed.password) return '';
      return parsed.href.length <= limits.url ? parsed.href : '';
    } catch { return ''; }
  }

  function normalize(raw) {
    const value = record(raw), used = new Set();
    function id(candidate, fallback) {
      let result = validId(candidate) && !used.has(candidate) ? candidate : fallback;
      for (let suffix = 2; used.has(result); suffix++) result = `${fallback}-${suffix}`;
      used.add(result);
      return result;
    }
    const goals = [];
    for (const [index, input] of (Array.isArray(value.goals) ? value.goals.slice(0, limits.goals) : []).entries()) {
      const goal = record(input), title = text(goal.title, limits.title);
      if (!title) continue;
      const goalId = id(goal.id, `goal-${index + 1}`), tasks = [];
      for (const [taskIndex, inputTask] of (Array.isArray(goal.tasks) ? goal.tasks.slice(0, limits.tasks) : []).entries()) {
        const task = record(inputTask), taskTitle = text(task.title, limits.title);
        if (!taskTitle) continue;
        tasks.push({
          id: id(task.id, `task-${index + 1}-${taskIndex + 1}`),
          title: taskTitle, type: taskTypes.includes(task.type) ? task.type : 'custom',
          notes: text(task.notes, limits.notes), url: safeUrl(task.url), completed: task.completed === true,
        });
      }
      goals.push({
        id: goalId, title, notes: text(goal.notes, limits.notes), preset: text(goal.preset, 80),
        completed: goal.completed === true && tasks.every(task => task.completed), tasks,
      });
    }
    return { version: 1, currentSelf: text(value.currentSelf, limits.currentSelf), goals };
  }

  function summary(raw) {
    const state = normalize(raw), tasks = state.goals.flatMap(goal => goal.tasks);
    const goalCount = state.goals.length, completedGoals = state.goals.filter(goal => goal.completed).length;
    const taskCount = tasks.length, completedTasks = tasks.filter(task => task.completed).length;
    const readyGoals = state.goals.filter(goal => !goal.completed && goal.tasks.every(task => task.completed)).length;
    const percent = taskCount ? Math.round(completedTasks / taskCount * 100) : goalCount ? Math.round(completedGoals / goalCount * 100) : 0;
    return { goalCount, completedGoals, taskCount, completedTasks, readyGoals, percent };
  }

  function createStore(options = {}) {
    const settings = record(options), key = typeof settings.key === 'string' ? settings.key : 'ginome-roadmap-v1';
    let storage = null, storageStatus = 'unavailable', raw = {};
    try {
      storage = owns(settings, 'storage') ? settings.storage : typeof localStorage === 'undefined' ? null : localStorage;
      if (storage && typeof storage.getItem === 'function' && typeof storage.setItem === 'function') {
        storageStatus = 'available';
        const serialized = storage.getItem(key);
        if (serialized) {
          try { raw = JSON.parse(serialized); }
          catch { storageStatus = 'invalid'; }
        }
      } else storage = null;
    } catch { storage = null; storageStatus = 'unavailable'; }
    let state = normalize(raw), serial = 0;
    function newId(prefix) {
      const used = new Set(state.goals.flatMap(goal => [goal.id, ...goal.tasks.map(task => task.id)]));
      let candidate;
      do { candidate = `${prefix}-${Date.now().toString(36)}-${(++serial).toString(36)}`; } while (used.has(candidate));
      return candidate;
    }
    function save(extra = {}) {
      let persisted = false;
      try {
        if (storage) { storage.setItem(key, JSON.stringify(state)); persisted = true; storageStatus = 'available'; }
        else storageStatus = 'unavailable';
      } catch { storageStatus = 'unavailable'; }
      const result = { ok: true, persisted, state: copy(state), ...extra };
      if (typeof settings.onChange === 'function') settings.onChange(result);
      return result;
    }
    const failure = error => ({ ok: false, error });
    const getGoal = goalId => state.goals.find(goal => goal.id === goalId);
    const missingGoal = () => failure('목표를 찾을 수 없어요. 화면을 새로고침한 뒤 다시 시도해 주세요.');
    const missingTask = () => failure('준비 항목을 찾을 수 없어요.');
    const pendingMessage = '연결된 준비 항목을 모두 완료한 뒤 목표를 완료해 주세요.';
    function validateTask(input, partial = false) {
      const value = record(input), patch = {};
      if (!partial || owns(value, 'title')) {
        patch.title = text(value.title, limits.title);
        if (!patch.title) return failure('준비 항목의 이름을 입력해 주세요.');
      }
      if (!partial || owns(value, 'type')) {
        patch.type = value.type === undefined ? 'custom' : value.type;
        if (!taskTypes.includes(patch.type)) return failure('준비 항목의 종류를 다시 선택해 주세요.');
      }
      if (!partial || owns(value, 'notes')) patch.notes = text(value.notes, limits.notes);
      if (!partial || owns(value, 'url')) {
        const entered = typeof value.url === 'string' ? value.url.trim() : '';
        patch.url = safeUrl(value.url);
        if (entered && !patch.url) return failure('링크는 http:// 또는 https://로 시작하는 주소를 입력해 주세요.');
        if (value.url !== undefined && typeof value.url !== 'string') return failure('올바른 링크 주소를 입력해 주세요.');
      }
      if (!partial || owns(value, 'completed')) {
        if (value.completed !== undefined && typeof value.completed !== 'boolean') return failure('완료 상태를 확인해 주세요.');
        patch.completed = value.completed === true;
      }
      return { ok: true, patch };
    }

    return {
      state: () => copy(state),
      summary: () => summary(state),
      storageStatus: () => storageStatus,
      setCurrentSelf(value) {
        state.currentSelf = text(value, limits.currentSelf);
        return save();
      },
      addGoal(input) {
        if (state.goals.length >= limits.goals) return failure(`목표는 최대 ${limits.goals}개까지 만들 수 있어요.`);
        const value = record(input), title = text(value.title, limits.title);
        if (!title) return failure('목표의 이름을 입력해 주세요.');
        const goalId = newId('goal');
        state.goals.push({ id: goalId, title, notes: text(value.notes, limits.notes), preset: text(value.preset, 80), completed: false, tasks: [] });
        return save({ goalId });
      },
      updateGoal(goalId, input) {
        const goal = getGoal(goalId);
        if (!goal) return missingGoal();
        const value = record(input), patch = {};
        if (owns(value, 'title')) {
          patch.title = text(value.title, limits.title);
          if (!patch.title) return failure('목표의 이름을 입력해 주세요.');
        }
        if (owns(value, 'notes')) patch.notes = text(value.notes, limits.notes);
        if (owns(value, 'preset')) patch.preset = text(value.preset, 80);
        if (owns(value, 'completed')) {
          if (typeof value.completed !== 'boolean') return failure('완료 상태를 확인해 주세요.');
          if (value.completed && goal.tasks.some(task => !task.completed)) return failure(pendingMessage);
          patch.completed = value.completed;
        }
        Object.assign(goal, patch);
        return save({ goalId });
      },
      deleteGoal(goalId) {
        if (!getGoal(goalId)) return missingGoal();
        state.goals = state.goals.filter(goal => goal.id !== goalId);
        return save({ goalId });
      },
      addTask(goalId, input) {
        const goal = getGoal(goalId);
        if (!goal) return missingGoal();
        if (goal.tasks.length >= limits.tasks) return failure(`한 목표에는 준비 항목을 최대 ${limits.tasks}개까지 연결할 수 있어요.`);
        const result = validateTask(input);
        if (!result.ok) return result;
        const taskId = newId('task');
        goal.tasks.push({ id: taskId, ...result.patch });
        if (!result.patch.completed) goal.completed = false;
        return save({ goalId, taskId });
      },
      updateTask(goalId, taskId, input) {
        const goal = getGoal(goalId);
        if (!goal) return missingGoal();
        const task = goal.tasks.find(item => item.id === taskId);
        if (!task) return missingTask();
        const result = validateTask(input, true);
        if (!result.ok) return result;
        Object.assign(task, result.patch);
        if (goal.tasks.some(item => !item.completed)) goal.completed = false;
        return save({ goalId, taskId });
      },
      deleteTask(goalId, taskId) {
        const goal = getGoal(goalId);
        if (!goal) return missingGoal();
        if (!goal.tasks.some(task => task.id === taskId)) return missingTask();
        goal.tasks = goal.tasks.filter(task => task.id !== taskId);
        return save({ goalId, taskId });
      },
      toggleTask(goalId, taskId) {
        const goal = getGoal(goalId);
        if (!goal) return missingGoal();
        const task = goal.tasks.find(item => item.id === taskId);
        if (!task) return missingTask();
        task.completed = !task.completed;
        if (!task.completed) goal.completed = false;
        return save({ goalId, taskId });
      },
      toggleGoal(goalId) {
        const goal = getGoal(goalId);
        if (!goal) return missingGoal();
        if (!goal.completed && goal.tasks.some(task => !task.completed)) return failure(pendingMessage);
        goal.completed = !goal.completed;
        return save({ goalId });
      },
    };
  }

  return { normalize, summary, safeUrl, createStore, limits, taskTypes };
});
