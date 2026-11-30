(function (root, factory) {
  const layout = factory();
  if (typeof module === 'object' && module.exports) module.exports = layout;
  else root.GinomeRoadmapLayout = layout;
})(typeof window === 'undefined' ? globalThis : window, function () {
  'use strict';

  const MIN_SCALE = 0.03, MAX_SCALE = 2, MAX_COORDINATE = 100000;
  const sizes = { self: { w: 160, h: 160 }, goal: { w: 210, h: 100 }, task: { w: 190, h: 72 } };
  const record = value => value && typeof value === 'object' && !Array.isArray(value) ? value : {};
  const finite = value => typeof value === 'number' && Number.isFinite(value);
  const clamp = (value, low, high) => Math.min(high, Math.max(low, value));
  const coordinate = value => clamp(value, -MAX_COORDINATE, MAX_COORDINATE);
  const nodeId = value => typeof value === 'string' && (value === 'self' || /^(goal|task):.+$/.test(value));
  const sourceId = value => typeof value === 'string' && value.length > 0 && value.length <= 128;

  function position(raw) {
    const value = record(raw);
    return finite(value.x) && finite(value.y) ? { x: coordinate(value.x), y: coordinate(value.y) } : null;
  }

  function camera(raw) {
    const value = record(raw), point = position(value);
    return point && finite(value.scale) && value.scale > 0 ? { ...point, scale: clamp(value.scale, MIN_SCALE, MAX_SCALE) } : null;
  }

  function normalizeView(raw, validNodeIds) {
    const value = record(raw);
    const valid = new Set((Array.isArray(validNodeIds) || validNodeIds instanceof Set ? [...validNodeIds] : []).filter(nodeId));
    const positions = Object.fromEntries(Object.entries(record(value.positions)).flatMap(([id, input]) => {
      const point = valid.has(id) ? position(input) : null;
      return point ? [[id, point]] : [];
    }));
    const collapsed = Array.isArray(value.collapsed) ? [...new Set(value.collapsed.filter(id => valid.has(id) && id.startsWith('goal:')))] : [];
    return { positions, collapsed, camera: camera(value.camera) };
  }

  function ringPositions(angle, radius, usableAngle, remaining) {
    // Horizontal branches can stack task rectangles much more tightly than
    // vertical ones. Try compact rows, checking their actual axis-aligned boxes.
    const minStep = 2 * Math.asin(Math.min(1, 96 / (2 * radius)));
    const maximumCount = Math.min(remaining, Math.floor(usableAngle / minStep) + 1);
    for (let count = maximumCount; count > 1; count--) {
      const maxStep = usableAngle / (count - 1);
      for (let attempt = 0; attempt <= 40; attempt++) {
        const step = minStep + (maxStep - minStep) * attempt / 40;
        const points = Array.from({ length: count }, (_, index) => {
          const theta = angle + (index - (count - 1) / 2) * step;
          return { x: Math.cos(theta) * radius, y: Math.sin(theta) * radius };
        });
        const overlap = points.some((point, index) => points.slice(index + 1).some(other => Math.abs(point.x - other.x) < 206 && Math.abs(point.y - other.y) < 88));
        if (!overlap) return points;
      }
    }
    return [{ x: Math.cos(angle) * radius, y: Math.sin(angle) * radius }];
  }

  function cleanGoals(rawGoals) {
    const seenGoals = new Set(), seenTasks = new Set();
    return (Array.isArray(rawGoals) ? rawGoals : []).flatMap(input => {
      const goal = record(input);
      if (!sourceId(goal.id) || seenGoals.has(goal.id)) return [];
      seenGoals.add(goal.id);
      const tasks = (Array.isArray(goal.tasks) ? goal.tasks : []).flatMap(inputTask => {
        const task = record(inputTask);
        if (!sourceId(task.id) || seenTasks.has(task.id)) return [];
        seenTasks.add(task.id);
        return [{ id: task.id }];
      });
      return [{ id: goal.id, tasks }];
    });
  }

  function build(rawGoals, rawPositions = {}, rawCollapsed = []) {
    const goals = cleanGoals(rawGoals);
    const positions = record(rawPositions);
    const collapsed = new Set(Array.isArray(rawCollapsed) ? rawCollapsed : []);
    const nodes = [], edges = [];
    function add(id, kind, x, y, extra = {}) {
      nodes.push({ id, kind, ...extra, x, y, ...sizes[kind], ...(position(positions[id]) || {}) });
    }
    add('self', 'self', 0, 0);
    if (goals.length) {
      // Each goal owns a disjoint angular sector. Tasks occupy concentric rows
      // inside it; their disk-sized boundary margins prevent cross-branch overlap.
      const sector = Math.min(Math.PI * 2 / goals.length, Math.PI * 2 / 3);
      const goalRadius = Math.max(320, 280 / (2 * Math.sin(Math.min(Math.PI / goals.length, Math.PI / 2))));
      const ringSpacing = 260, boundaryMargin = 125;
      goals.forEach((goal, index) => {
        const angle = index * Math.PI * 2 / goals.length;
        const goalId = `goal:${goal.id}`;
        add(goalId, 'goal', Math.cos(angle) * goalRadius, Math.sin(angle) * goalRadius, { goalId: goal.id });
        edges.push({ from: 'self', to: goalId });
        if (collapsed.has(goalId) || collapsed.has(goal.id)) return;
        let offset = 0, radius = goalRadius + 280;
        while (offset < goal.tasks.length) {
          const usableAngle = Math.max(0, sector - 2 * Math.asin(Math.min(1, boundaryMargin / radius)));
          const points = ringPositions(angle, radius, usableAngle, goal.tasks.length - offset);
          for (let index = 0; index < points.length; index++) {
            const task = goal.tasks[offset + index];
            const taskId = `task:${task.id}`;
            add(taskId, 'task', points[index].x, points[index].y, { goalId: goal.id, taskId: task.id });
            edges.push({ from: goalId, to: taskId });
          }
          offset += points.length;
          radius += ringSpacing;
        }
      });
    }
    const bounds = {
      minX: Math.min(...nodes.map(node => node.x - node.w / 2)),
      minY: Math.min(...nodes.map(node => node.y - node.h / 2)),
      maxX: Math.max(...nodes.map(node => node.x + node.w / 2)),
      maxY: Math.max(...nodes.map(node => node.y + node.h / 2)),
    };
    return { nodes, edges, bounds };
  }

  function buildSpine(rawGoals, rawOptions = {}) {
    const options = record(rawOptions), goals = cleanGoals(rawGoals);
    const orientation = options.orientation === 'vertical' ? 'vertical' : 'horizontal';
    const vertical = orientation === 'vertical', positions = record(options.positions);
    const collapsed = new Set(Array.isArray(options.collapsed) ? options.collapsed : []);
    const changed = options.directionChanged === true;
    const dimensions = {
      self: { w: 140, h: 140 }, goal: { w: 180, h: 96 },
      task: vertical ? { w: 136, h: 86 } : { w: 170, h: 76 },
      direction: { w: 160, h: 160 },
    };
    const nodes = [], edges = [], main = [];
    const at = (distance, cross = 0) => vertical ? { x: cross, y: distance } : { x: distance, y: cross };
    function add(id, kind, point, extra = {}) {
      const manual = ['self', 'goal', 'task'].includes(kind) ? position(positions[id]) : null;
      const node = { id, kind, ...point, ...dimensions[kind], ...extra, ...(manual || {}) };
      nodes.push(node);
      return node;
    }
    main.push(add('self', 'self', at(0)));
    let distance = 240;
    const segments = [];
    for (const goal of goals) {
      main.push(add(`goal:${goal.id}`, 'goal', at(distance), { goalId: goal.id }));
      // Only lengthen crowded stages: the common three-task demo keeps a compact
      // 400px rhythm, while two alternating task lanes remain overlap-free.
      const span = Math.max(400, vertical ? 106 * (goal.tasks.length - 1) : Math.ceil(194 * (goal.tasks.length - 1) / 1.12));
      segments.push({ goal, distance, span });
      distance += span;
    }
    main.push(add('direction:current', 'direction', at(distance), { key: changed ? 'model' : 'data', primary: true, tentative: true }));
    for (let index = 1; index < main.length; index++) {
      edges.push({ from: main[index - 1].id, to: main[index].id, kind: 'spine', ...(index === main.length - 1 ? { tentative: true, dashed: true } : {}) });
    }
    segments.forEach(({ goal, distance: start, span }, index) => {
      if (collapsed.has(`goal:${goal.id}`) || collapsed.has(goal.id)) return;
      const from = `goal:${goal.id}`, to = main[index + 2].id;
      goal.tasks.forEach((task, taskIndex) => {
        const lower = vertical ? 0.25 : 0.22, spread = vertical ? 0.5 : 0.56;
        const t = goal.tasks.length === 1 ? 0.5 : lower + spread * taskIndex / (goal.tasks.length - 1);
        const junctionT = vertical || goal.tasks.length === 1 ? t : 0.3 + 0.4 * taskIndex / (goal.tasks.length - 1);
        const cross = (taskIndex % 2 === 0 ? -1 : 1) * (vertical ? 152 : 160);
        const id = `task:${task.id}`;
        add(id, 'task', at(start + span * t, cross), { goalId: goal.id, taskId: task.id });
        edges.push({ from, to: id, kind: 'branch', junction: { from, to, t: junctionT } });
      });
    });
    if (changed) {
      const point = vertical ? { x: 120, y: distance + 220 } : { x: distance, y: 320 };
      add('direction:previous', 'direction', point, { key: 'data', previous: true, w: 180, h: 96 });
      edges.push({ from: 'direction:current', to: 'direction:previous', kind: 'history', tentative: true, dashed: true });
    }
    const bounds = {
      minX: Math.min(...nodes.map(node => node.x - node.w / 2)),
      minY: Math.min(...nodes.map(node => node.y - node.h / 2)),
      maxX: Math.max(...nodes.map(node => node.x + node.w / 2)),
      maxY: Math.max(...nodes.map(node => node.y + node.h / 2)),
    };
    return { nodes, edges, bounds, orientation };
  }

  function fit(rawBounds, width, height, padding = 80) {
    const bounds = record(rawBounds);
    const validBounds = ['minX', 'minY', 'maxX', 'maxY'].every(key => finite(bounds[key])) && bounds.maxX >= bounds.minX && bounds.maxY >= bounds.minY;
    const box = validBounds ? bounds : { minX: -80, minY: -80, maxX: 80, maxY: 80 };
    const viewportWidth = finite(width) && width > 0 ? width : 1;
    const viewportHeight = finite(height) && height > 0 ? height : 1;
    const inset = clamp(finite(padding) ? padding : 80, 0, Math.min(viewportWidth, viewportHeight) * 0.15);
    const scale = clamp(Math.min((viewportWidth - inset * 2) / Math.max(1, box.maxX - box.minX), (viewportHeight - inset * 2) / Math.max(1, box.maxY - box.minY)), MIN_SCALE, MAX_SCALE);
    return {
      x: coordinate(viewportWidth / 2 - (box.minX + box.maxX) / 2 * scale),
      y: coordinate(viewportHeight / 2 - (box.minY + box.maxY) / 2 * scale),
      scale,
    };
  }

  function zoomAt(rawCamera, rawPoint, factor) {
    const current = camera(rawCamera) || { x: 0, y: 0, scale: 1 };
    const point = position(rawPoint);
    if (!point || !finite(factor) || factor <= 0) return current;
    const scale = clamp(current.scale * factor, MIN_SCALE, MAX_SCALE);
    const ratio = scale / current.scale;
    return { x: coordinate(point.x - (point.x - current.x) * ratio), y: coordinate(point.y - (point.y - current.y) * ratio), scale };
  }

  return { build, buildSpine, normalizeView, fit, zoomAt };
});
