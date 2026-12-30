(() => {
  'use strict';

  const $ = (id) => document.getElementById(id);
  const form = $('leadForm');
  const canvas = $('scene');
  const ctx = canvas ? canvas.getContext('2d') : null;
  const mailto = 'Kirstas09@gmail.com';
  const categories = {
    kitchen: { label: 'Кухня', rate: 8500 },
    sofa: { label: 'Диван', rate: 2500 },
    wardrobe: { label: 'Шкаф / гардероб', rate: 3200 },
    bed: { label: 'Кровать', rate: 2200 },
    table: { label: 'Стол', rate: 1500 },
    cabinet: { label: 'Комод / тумба', rate: 1800 },
    shelf: { label: 'Стеллаж / полки', rate: 1800 },
    other: { label: 'Другая мебель', rate: 2500 }
  };
  const addonRates = {
    demontazh: { label: 'Демонтаж старой мебели', price: 2500 },
    wall_fix: { label: 'Крепление к стене / против опрокидывания', price: 900 },
    appliance: { label: 'Подключение / установка техники', price: 1800 },
    adjustment: { label: 'Дополнительная подгонка / регулировка', price: 1200 }
  };
  const moduleNames = {
    base: 'Нижний шкаф', upper: 'Верхний шкаф', tall: 'Пенал', corner: 'Угловой модуль'
  };
  const moduleRates = { base: 4200, upper: 3500, tall: 7800, corner: 6800 };
  const limits = {
    w: { min: 20, max: 800, label: 'Ширина' },
    h: { min: 20, max: 350, label: 'Высота' },
    d: { min: 15, max: 200, label: 'Глубина' }
  };
  let modules = [
    { type: 'base', width: 600 },
    { type: 'base', width: 600 },
    { type: 'upper', width: 600 },
    { type: 'upper', width: 600 }
  ];
  let csrfToken = '';
  const defaultRotation = { yaw: 0.62, pitch: 0.22 };
  const viewRotation = { ...defaultRotation };
  let dragState = null;

  const formatMoney = (value) => Math.round(value).toLocaleString('ru-RU') + ' ₽';
  const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
  const selectedAddons = () => Array.from(document.querySelectorAll('.addon:checked')).map((el) => el.value);
  const getDimensions = () => ({ w: Number($('w').value), h: Number($('h').value), d: Number($('d').value) });

  function setStatus(message, isError = false) {
    const status = $('formStatus');
    status.textContent = message;
    status.classList.toggle('is-error', isError);
    status.classList.toggle('is-visible', Boolean(message));
  }

  function validateDimensions() {
    let valid = true;
    let firstInvalid = null;
    const errors = [];
    Object.entries(limits).forEach(([id, rule]) => {
      const input = $(id);
      const activeRule = (id === 'w' && $('kind').value === 'kitchen' && $('mode').value === 'detailed')
        ? { min: 15, max: 800, label: 'Общая ширина по модулям' }
        : rule;
      const value = input.value.trim() === '' ? NaN : Number(input.value);
      const isValid = Number.isFinite(value) && Number.isInteger(value) && value >= activeRule.min && value <= activeRule.max;
      input.setAttribute('aria-invalid', String(!isValid));
      input.setCustomValidity(isValid ? '' : `${activeRule.label}: укажите целое число от ${activeRule.min} до ${activeRule.max} см.`);
      if (!isValid) {
        valid = false;
        firstInvalid ||= input;
        errors.push(`${activeRule.label}: ${activeRule.min}–${activeRule.max} см`);
      }
    });
    $('dimensionError').textContent = valid ? '' : `Проверьте размеры: ${errors.join('; ')}.`;
    return { valid, firstInvalid, values: getDimensions() };
  }

  function validateModules() {
    if (modules.length < 1 || modules.length > 12) return 'Добавьте от 1 до 12 модулей.';
    let totalWidth = 0;
    for (const module of modules) {
      if (!Object.hasOwn(moduleRates, module.type)) return 'Выберите корректный тип каждого модуля.';
      if (!Number.isInteger(module.width) || module.width < 150 || module.width > 1200 || module.width % 50 !== 0) {
        return 'Ширина каждого модуля должна быть от 150 до 1200 мм с шагом 50 мм.';
      }
      totalWidth += module.width;
    }
    if (totalWidth > 8000) return 'Суммарная ширина кухни не должна превышать 8 000 мм.';
    return '';
  }

  function calculate() {
    syncModuleWidth();
    const validation = validateDimensions();
    if (!validation.valid) {
      $('price').textContent = '—';
      $('priceNote').textContent = 'Исправьте указанные размеры, чтобы увидеть расчёт.';
      return null;
    }

    const { w, h, d } = validation.values;
    const kind = $('kind').value;
    const mode = $('mode').value;
    const complexity = Number($('complexity').value);
    if (![1, 1.25, 1.5].includes(complexity)) {
      $('price').textContent = '—';
      $('priceNote').textContent = 'Выберите вариант сложности из списка.';
      return null;
    }

    const addonKeys = selectedAddons();
    const addonsTotal = addonKeys.reduce((sum, key) => sum + (addonRates[key]?.price || 0), 0);
    let amount = 0;

    if (kind === 'kitchen' && mode === 'detailed') {
      const moduleError = validateModules();
      if (moduleError) {
        $('price').textContent = '—';
        $('priceNote').textContent = moduleError;
        return null;
      }
      const totalWidthMm = modules.reduce((sum, item) => sum + item.width, 0);
      const modulesSubtotal = modules.reduce((sum, item) => sum + moduleRates[item.type] * (item.width / 600), 0);
      const heightFactor = clamp(h / 220, 0.75, 1.5);
      const depthFactor = clamp(d / 60, 0.7, 1.7);
      const dimensionFactor = (heightFactor * 0.35) + (depthFactor * 0.65);
      const countertopAndAssembly = (totalWidthMm / 1000) * 2200;
      amount = (modulesSubtotal * dimensionFactor + countertopAndAssembly) * complexity + addonsTotal;
      $('priceNote').textContent = `По ${modules.length} модулям, ширине ${totalWidthMm.toLocaleString('ru-RU')} мм, высоте, глубине и допработам. Точный состав подтверждается отдельно.`;
    } else {
      const sizeFactor = clamp((w / 240 * 0.5) + (h / 220 * 0.3) + (d / 60 * 0.2), 0.7, 2.4);
      amount = categories[kind].rate * sizeFactor * complexity + addonsTotal;
      $('priceNote').textContent = 'Демонстрационный ориентир по габаритам, сложности и дополнительным работам. Окончательная цена подтверждается после уточнения заказа.';
    }

    amount = Math.round(amount);
    $('price').textContent = 'от ' + formatMoney(amount);
    $('modulesJson').value = JSON.stringify(modules);
    return amount;
  }

  function renderModules() {
    const list = $('moduleList');
    list.replaceChildren();

    modules.forEach((module, index) => {
      const row = document.createElement('div');
      row.className = 'module-row';

      const typeLabel = document.createElement('label');
      const typeCaption = document.createElement('span');
      typeCaption.textContent = 'Тип секции';
      const typeSelect = document.createElement('select');
      typeSelect.setAttribute('aria-label', `Тип модуля ${index + 1}`);
      typeSelect.dataset.index = String(index);
      typeSelect.dataset.key = 'type';
      Object.entries(moduleNames).forEach(([value, label]) => {
        const option = document.createElement('option');
        option.value = value;
        option.textContent = label;
        option.selected = module.type === value;
        typeSelect.append(option);
      });
      typeLabel.append(typeCaption, typeSelect);

      const widthLabel = document.createElement('label');
      const widthCaption = document.createElement('span');
      widthCaption.textContent = 'Ширина, мм';
      const widthInput = document.createElement('input');
      widthInput.type = 'number';
      widthInput.min = '150';
      widthInput.max = '1200';
      widthInput.step = '50';
      widthInput.value = String(module.width);
      widthInput.inputMode = 'numeric';
      widthInput.setAttribute('aria-label', `Ширина модуля ${index + 1}, миллиметры`);
      widthInput.dataset.index = String(index);
      widthInput.dataset.key = 'width';
      widthLabel.append(widthCaption, widthInput);

      const removeButton = document.createElement('button');
      removeButton.type = 'button';
      removeButton.textContent = '×';
      removeButton.title = `Удалить модуль ${index + 1}`;
      removeButton.setAttribute('aria-label', `Удалить модуль ${index + 1}`);
      removeButton.dataset.remove = String(index);
      removeButton.disabled = modules.length <= 1;

      row.append(typeLabel, widthLabel, removeButton);
      list.append(row);
    });

    list.querySelectorAll('[data-key]').forEach((control) => {
      control.addEventListener('change', () => {
        const index = Number(control.dataset.index);
        const key = control.dataset.key;
        if (!modules[index]) return;
        if (key === 'width') {
          const parsed = Number(control.value);
          const corrected = Number.isFinite(parsed) ? Math.round(clamp(parsed, 150, 1200) / 50) * 50 : 600;
          modules[index].width = clamp(corrected, 150, 1200);
          control.value = String(modules[index].width);
        } else if (key === 'type' && Object.hasOwn(moduleRates, control.value)) {
          modules[index].type = control.value;
        }
        calculate();
        drawPreview();
      });
    });

    list.querySelectorAll('[data-remove]').forEach((button) => {
      button.addEventListener('click', () => {
        if (modules.length <= 1) return;
        modules.splice(Number(button.dataset.remove), 1);
        renderModules();
        calculate();
        drawPreview();
      });
    });
  }

  function syncModuleWidth() {
    if ($('kind').value === 'kitchen' && $('mode').value === 'detailed') {
      const totalCm = modules.reduce((sum, item) => sum + item.width, 0) / 10;
      $('w').value = String(totalCm);
      $('w').readOnly = true;
      $('w').min = '15';
      $('w').setAttribute('aria-readonly', 'true');
      $('widthLabel').textContent = 'Общая ширина (по модулям)';
      $('widthHelp').textContent = 'Рассчитывается автоматически';
    } else {
      $('w').readOnly = false;
      $('w').min = '20';
      $('w').removeAttribute('aria-readonly');
      $('widthLabel').textContent = 'Ширина';
      $('widthHelp').textContent = '20–800 см';
    }
  }

  function syncMode() {
    const isKitchen = $('kind').value === 'kitchen';
    if (!isKitchen && $('mode').value === 'detailed') $('mode').value = 'quick';
    const detailed = isKitchen && $('mode').value === 'detailed';
    $('moduleBuilder').hidden = !detailed;
    syncModuleWidth();
    $('modeNote').textContent = isKitchen
      ? 'Для кухни доступен детальный расчёт по модулям. В детальном режиме общая ширина выводится из секций, высота и глубина также учитываются.'
      : 'Для этой категории доступен быстрый расчёт. Детальный конструктор используется только для кухонь.';
  }

  // Интерактивная 3D-проекция строится локально на Canvas 2D: без CDN и сторонних библиотек.
  function drawPreview() {
    if (!ctx || !canvas) return;
    const rect = canvas.getBoundingClientRect();
    const cssWidth = Math.max(1, rect.width || 900);
    const cssHeight = Math.max(260, rect.height || 560);
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    const pixelWidth = Math.round(cssWidth * ratio);
    const pixelHeight = Math.round(cssHeight * ratio);
    if (canvas.width !== pixelWidth) canvas.width = pixelWidth;
    if (canvas.height !== pixelHeight) canvas.height = pixelHeight;
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    ctx.clearRect(0, 0, cssWidth, cssHeight);
    ctx.fillStyle = '#e5e5dc';
    ctx.fillRect(0, 0, cssWidth, cssHeight);

    const { w: inputW, h: inputH, d: inputD } = getDimensions();
    const valid = Number.isFinite(inputW) && Number.isFinite(inputH) && Number.isFinite(inputD);
    const kind = $('kind').value;
    const isDetailed = kind === 'kitchen' && $('mode').value === 'detailed' && modules.length;
    const objectWidth = isDetailed ? modules.reduce((sum, item) => sum + item.width / 1000, 0) : clamp((valid ? inputW : 240) / 100, 0.2, 8);
    const objectHeight = clamp((valid ? inputH : 220) / 100, 0.2, 3.5);
    const objectDepth = clamp((valid ? inputD : 60) / 100, 0.15, 2);
    const cosYaw = Math.cos(viewRotation.yaw);
    const sinYaw = Math.sin(viewRotation.yaw);
    const cosPitch = Math.cos(viewRotation.pitch);
    const sinPitch = Math.sin(viewRotation.pitch);

    // Подбираем масштаб с учётом текущего угла обзора, чтобы мебель не обрезалась.
    const horizontalSpan = objectWidth * Math.abs(cosYaw) + objectDepth * Math.abs(sinYaw);
    const verticalSpan = objectHeight * Math.abs(cosPitch)
      + (objectWidth * Math.abs(sinYaw) + objectDepth * Math.abs(cosYaw)) * Math.abs(sinPitch);
    const topMargin = 76;
    const bottomMargin = 88;
    const usableHeight = Math.max(120, cssHeight - topMargin - bottomMargin);
    const scale = clamp(Math.min((cssWidth - 64) / Math.max(horizontalSpan, 0.25), usableHeight / Math.max(verticalSpan, 0.25)), 18, 240);
    const originX = cssWidth / 2;
    const usableCenterY = (topMargin + cssHeight - bottomMargin) / 2;
    const originY = usableCenterY + objectHeight * 0.5 * cosPitch * scale;

    // Поворот вокруг вертикальной оси, затем наклон камеры.
    function transform(x, y, z) {
      const rx = x * cosYaw - z * sinYaw;
      const rz = x * sinYaw + z * cosYaw;
      const ry = y * cosPitch - rz * sinPitch;
      const depth = y * sinPitch + rz * cosPitch;
      return { x: originX + rx * scale, y: originY - ry * scale, depth };
    }

    // Направляющая сетка на полу подчёркивает объём и помогает оценить глубину.
    const gridReach = Math.max(2.4, objectWidth * 0.72 + 1, objectDepth + 1.2);
    ctx.strokeStyle = '#d1d3c9';
    ctx.lineWidth = 1;
    for (let value = -gridReach; value <= gridReach + 0.001; value += 0.28) {
      let a = transform(value, 0, -gridReach);
      let b = transform(value, 0, gridReach);
      ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
      a = transform(-gridReach, 0, value);
      b = transform(gridReach, 0, value);
      ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
    }

    const faces = [];
    function polygon(points, fill, normal) {
      const rotatedNormalZ = normal[0] * sinYaw + normal[2] * cosYaw;
      const facing = normal[1] * sinPitch + rotatedNormalZ * cosPitch;
      if (facing <= 0.015) return;
      const projected = points.map((point) => transform(point[0], point[1], point[2]));
      const depth = projected.reduce((sum, point) => sum + point.depth, 0) / projected.length;
      faces.push({ points: projected, depth, fill });
    }

    function box(x, y, z, width, height, depth, front = '#b7a487', side = '#8f7e65', top = '#d0bea5') {
      const x1 = x - width / 2, x2 = x + width / 2;
      const y1 = y, y2 = y + height;
      const z1 = z - depth / 2, z2 = z + depth / 2;
      polygon([[x1,y2,z1],[x2,y2,z1],[x2,y2,z2],[x1,y2,z2]], top, [0,1,0]);
      polygon([[x1,y1,z2],[x2,y1,z2],[x2,y2,z2],[x1,y2,z2]], front, [0,0,1]);
      polygon([[x2,y1,z1],[x2,y1,z2],[x2,y2,z2],[x2,y2,z1]], side, [1,0,0]);
      polygon([[x1,y1,z1],[x2,y1,z1],[x2,y2,z1],[x1,y2,z1]], '#83745f', [0,0,-1]);
      polygon([[x1,y1,z1],[x1,y1,z2],[x1,y2,z2],[x1,y2,z1]], '#9a896f', [-1,0,0]);
      polygon([[x1,y1,z1],[x2,y1,z1],[x2,y1,z2],[x1,y1,z2]], '#746b5d', [0,-1,0]);
    }

    if (kind === 'table') {
      box(0, objectHeight * .82, 0, objectWidth, .1, objectDepth, '#a98e6b', '#816b53', '#cfb99a');
      for (const x of [-1, 1]) for (const z of [-1, 1]) box(x * (objectWidth / 2 - .07), 0, z * (objectDepth / 2 - .07), .08, objectHeight * .82, .08, '#665d50', '#50483d', '#887c6a');
    } else if (kind === 'sofa') {
      box(0, .22, 0, objectWidth * .95, .38, objectDepth * .88, '#b7a487', '#907f68', '#d2c1a8');
      box(0, .58, -objectDepth * .34, objectWidth * .94, .46, .16, '#9d8c75', '#7b6c58', '#c4b197');
      for (const side of [-1, 1]) box(side * objectWidth * .44, .24, 0, .14, .5, objectDepth * .86, '#907f68', '#786a55', '#b6a387');
    } else if (kind === 'bed') {
      box(0, .18, 0, objectWidth, .34, objectDepth, '#b7a487', '#8e7c63', '#d1bea2');
      box(0, .18, -objectDepth * .46, objectWidth, .72, .12, '#907f68', '#75644f', '#b5a187');
    } else if (kind === 'shelf') {
      for (let level = 0; level <= 4; level++) box(0, objectHeight * level / 4, 0, objectWidth, .045, objectDepth, '#b7a487', '#8e7c63', '#d1bea2');
      box(-objectWidth / 2 + .03, 0, 0, .06, objectHeight, objectDepth, '#8e7c63', '#75644f', '#b7a487');
      box(objectWidth / 2 - .03, 0, 0, .06, objectHeight, objectDepth, '#8e7c63', '#75644f', '#b7a487');
    } else if (kind === 'kitchen' && isDetailed) {
      let cursor = -objectWidth / 2;
      modules.forEach((module) => {
        const width = module.width / 1000;
        const moduleHeight = module.type === 'upper' ? Math.min(.82, objectHeight * .38) : module.type === 'tall' ? objectHeight : .9;
        const y = module.type === 'upper' ? Math.max(1.05, objectHeight * .62) : moduleHeight / 2;
        const depth = module.type === 'upper' ? objectDepth * .62 : module.type === 'corner' ? objectDepth * 1.2 : objectDepth;
        box(cursor + width / 2, y - moduleHeight / 2, 0, Math.max(.12, width - .025), moduleHeight, depth);
        cursor += width;
      });
      box(0, .93, 0, objectWidth + .04, .055, objectDepth + .04, '#6d6c5e', '#57574c', '#c0b49a');
    } else if (kind === 'kitchen') {
      const units = clamp(Math.round(objectWidth / .6), 2, 8);
      for (let i = 0; i < units; i++) {
        const x = -objectWidth / 2 + (i + .5) * objectWidth / units;
        box(x, 0, 0, objectWidth / units - .025, .84, objectDepth);
        box(x, Math.min(objectHeight - .1, 1.55), -objectDepth * .17, objectWidth / units - .025, .68, objectDepth * .62, '#c2b297', '#96856c', '#d8c8ae');
      }
    } else if (kind === 'wardrobe' || kind === 'cabinet' || kind === 'other') {
      box(0, 0, 0, objectWidth, objectHeight, objectDepth, '#b7a487', '#8e7c63', '#d1bea2');
      if (kind === 'wardrobe') box(0, objectHeight * .03, objectDepth / 2 + .014, .025, objectHeight * .94, .025, '#655c4f', '#514a40', '#8a806f');
      else for (let level = 1; level <= 3; level++) box(0, objectHeight * level / 4, objectDepth / 2 + .014, objectWidth * .94, .018, .025, '#655c4f', '#514a40', '#8a806f');
    }

    // Painter's algorithm: дальние поверхности рисуются раньше ближних.
    faces.sort((a, b) => a.depth - b.depth);
    faces.forEach((face) => {
      ctx.beginPath();
      face.points.forEach((point, index) => {
        if (index === 0) ctx.moveTo(point.x, point.y); else ctx.lineTo(point.x, point.y);
      });
      ctx.closePath();
      ctx.fillStyle = face.fill;
      ctx.fill();
      ctx.strokeStyle = 'rgba(77, 70, 57, .48)';
      ctx.lineWidth = 1;
      ctx.stroke();
    });

    ctx.fillStyle = '#344033';
    ctx.font = '600 11px system-ui, sans-serif';
    ctx.fillText(`${categories[kind].label} · ${Math.round(objectWidth * 100)} × ${Math.round(objectHeight * 100)} × ${Math.round(objectDepth * 100)} см`, 18, cssHeight - 22);
    canvas.setAttribute('aria-label', `Интерактивная 3D-модель: ${categories[kind].label}, ширина ${Math.round(objectWidth * 100)} см, высота ${Math.round(objectHeight * 100)} см, глубина ${Math.round(objectDepth * 100)} см. Перетаскивайте мышью или касанием, чтобы повернуть модель.`);
  }

  function changeRotation(yawDelta, pitchDelta = 0) {
    viewRotation.yaw += yawDelta;
    viewRotation.pitch = clamp(viewRotation.pitch + pitchDelta, -0.85, 0.85);
    drawPreview();
  }

  function resetRotation() {
    viewRotation.yaw = defaultRotation.yaw;
    viewRotation.pitch = defaultRotation.pitch;
    drawPreview();
  }

  if (canvas) {
    canvas.addEventListener('pointerdown', (event) => {
      if (event.button !== undefined && event.button !== 0) return;
      dragState = { pointerId: event.pointerId, x: event.clientX, y: event.clientY };
      canvas.classList.add('is-dragging');
      canvas.setPointerCapture?.(event.pointerId);
    });
    canvas.addEventListener('pointermove', (event) => {
      if (!dragState || dragState.pointerId !== event.pointerId) return;
      const dx = event.clientX - dragState.x;
      const dy = event.clientY - dragState.y;
      dragState.x = event.clientX;
      dragState.y = event.clientY;
      if (dx || dy) changeRotation(dx * 0.012, dy * 0.009);
    });
    const finishDrag = (event) => {
      if (!dragState || dragState.pointerId !== event.pointerId) return;
      dragState = null;
      canvas.classList.remove('is-dragging');
    };
    canvas.addEventListener('pointerup', finishDrag);
    canvas.addEventListener('pointercancel', finishDrag);
    canvas.addEventListener('keydown', (event) => {
      const turns = {
        ArrowLeft: [-0.12, 0], ArrowRight: [0.12, 0],
        ArrowUp: [0, -0.1], ArrowDown: [0, 0.1]
      };
      if (turns[event.key]) {
        event.preventDefault();
        changeRotation(...turns[event.key]);
      } else if (event.key === 'Home') {
        event.preventDefault();
        resetRotation();
      }
    });
  }
  $('rotateLeft').addEventListener('click', () => changeRotation(-0.3));
  $('rotateRight').addEventListener('click', () => changeRotation(0.3));
  $('resetRotation').addEventListener('click', resetRotation);

  function buildMailtoDraft() {
    const total = calculate();
    const { w, h, d } = getDimensions();
    const category = categories[$('kind').value];
    const addonText = selectedAddons().map((key) => `${addonRates[key].label} — от ${formatMoney(addonRates[key].price)}`).join('\n') || 'Нет';
    const moduleText = $('kind').value === 'kitchen' && $('mode').value === 'detailed'
      ? modules.map((item, index) => `${index + 1}. ${moduleNames[item.type]} — ${item.width} мм`).join('\n')
      : 'Не используется';
    const body = [
      'Заявка FORME — сборка мебели в Новосибирске',
      `Имя: ${$('customerName').value.trim()}`,
      `Телефон: ${$('customerPhone').value.trim()}`,
      `Email клиента: ${$('customerEmail').value.trim() || 'не указан'}`,
      `Категория: ${category.label}`,
      `Режим: ${$('mode').value === 'detailed' ? 'Детальный' : 'Быстрый'}`,
      `Габариты Ш×В×Г: ${w} × ${h} × ${d} см`,
      'Модули кухни:', moduleText,
      `Сложность: ${$('complexity').selectedOptions[0].textContent}`,
      `Дополнительные работы:\n${addonText}`,
      `Предварительная демонстрационная оценка: ${total === null ? 'не рассчитана' : formatMoney(total)}`,
      `Комментарий: ${$('comment').value.trim() || 'нет'}`,
      'Согласие на обработку данных отмечено в форме.'
    ].join('\n');
    return `mailto:${mailto}?subject=${encodeURIComponent('Заявка на сборку мебели FORME')}&body=${encodeURIComponent(body)}`;
  }

  async function loadCsrfToken() {
    $('startedAt').value = String(Math.floor(Date.now() / 1000));
    try {
      const response = await fetch('csrf.php', { method: 'GET', credentials: 'same-origin', cache: 'no-store', headers: { Accept: 'application/json' } });
      if (!response.ok) throw new Error('CSRF endpoint unavailable');
      const data = await response.json();
      if (!data || !data.token) throw new Error('Missing CSRF token');
      csrfToken = String(data.token);
      $('csrfToken').value = csrfToken;
    } catch (error) {
      csrfToken = '';
      $('csrfToken').value = '';
      setStatus('Автоматическая отправка включится после размещения сайта на PHP-хостинге. Пока доступна отправка подготовленного письма через вашу почтовую программу.');
    }
  }

  async function submitLead(event) {
    event.preventDefault();
    setStatus('');
    if (!form.reportValidity()) return;
    const total = calculate();
    if (total === null) {
      const invalid = Object.keys(limits).map((id) => $(id)).find((el) => el.getAttribute('aria-invalid') === 'true');
      invalid?.focus();
      return;
    }
    const moduleError = $('kind').value === 'kitchen' && $('mode').value === 'detailed' ? validateModules() : '';
    if (moduleError) { setStatus(moduleError, true); return; }
    if (!$('personalDataConsent').checked) { setStatus('Для отправки заявки необходимо отметить отдельное согласие на обработку персональных данных.', true); return; }

    if (!csrfToken) {
      setStatus('Автоматический приём заявок на сервере ещё не настроен. Открываю почтовую программу: проверьте подготовленное письмо и нажмите в ней «Отправить». Само открытие письма не отправляет его автоматически.');
      window.location.href = buildMailtoDraft();
      return;
    }

    $('send').disabled = true;
    $('send').textContent = 'ОТПРАВЛЯЕМ…';
    try {
      $('modulesJson').value = JSON.stringify(modules);
      const payload = new URLSearchParams(new FormData(form));
      const response = await fetch('send.php', {
        method: 'POST',
        credentials: 'same-origin',
        cache: 'no-store',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8', Accept: 'application/json' },
        body: payload.toString()
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok || !data.ok) {
        if (response.status === 502 || response.status === 503) {
          setStatus('Серверная отправка пока не настроена или временно недоступна. Открываю почтовую программу с подготовленным письмом. Проверьте адрес и содержимое, затем нажмите «Отправить» в почтовой программе.');
          window.location.href = buildMailtoDraft();
          return;
        }
        throw new Error(data.message || 'Не удалось отправить заявку. Проверьте соединение и попробуйте ещё раз.');
      }
      if (data.csrf_token) {
        csrfToken = String(data.csrf_token);
        $('csrfToken').value = csrfToken;
      }
      setStatus(data.message || 'Заявка принята почтовым сервером. Это не гарантирует доставку во входящие — проверьте почту и папку «Спам».');
    } catch (error) {
      setStatus(error.message || 'Ошибка отправки. Попробуйте позже или напишите на Kirstas09@gmail.com.', true);
    } finally {
      $('send').disabled = false;
      $('send').textContent = 'ОТПРАВИТЬ ЗАЯВКУ ↗';
    }
  }

  const menuToggle = $('menuToggle');
  const nav = $('siteNav');
  menuToggle.addEventListener('click', () => {
    const expanded = menuToggle.getAttribute('aria-expanded') === 'true';
    menuToggle.setAttribute('aria-expanded', String(!expanded));
    menuToggle.setAttribute('aria-label', expanded ? 'Открыть меню' : 'Закрыть меню');
    nav.classList.toggle('is-open', !expanded);
  });
  nav.querySelectorAll('a').forEach((link) => link.addEventListener('click', () => {
    nav.classList.remove('is-open');
    menuToggle.setAttribute('aria-expanded', 'false');
    menuToggle.setAttribute('aria-label', 'Открыть меню');
  }));

  $('addModule').addEventListener('click', () => {
    const totalWidth = modules.reduce((sum, item) => sum + item.width, 0);
    if (modules.length >= 12) { setStatus('Можно добавить не более 12 модулей.', true); return; }
    if (totalWidth + 600 > 8000) { setStatus('Суммарная ширина кухни ограничена 8 000 мм. Уменьшите ширину существующих секций.', true); return; }
    modules.push({ type: 'base', width: 600 });
    setStatus('');
    renderModules();
    calculate();
    drawPreview();
  });

  document.querySelectorAll('[data-kind]').forEach((link) => {
    link.addEventListener('click', () => {
      $('kind').value = link.dataset.kind;
      $('kind').dispatchEvent(new Event('change'));
    });
  });
  $('kind').addEventListener('change', () => { syncMode(); calculate(); drawPreview(); });
  $('mode').addEventListener('change', () => { syncMode(); calculate(); drawPreview(); });
  $('complexity').addEventListener('change', calculate);
  Object.keys(limits).forEach((id) => {
    $(id).addEventListener('input', () => { calculate(); drawPreview(); });
    $(id).addEventListener('blur', () => { validateDimensions(); });
  });
  document.querySelectorAll('.addon').forEach((el) => el.addEventListener('change', calculate));
  $('recalc').addEventListener('click', () => {
    const total = calculate();
    if (total === null) {
      $('dimensionError').scrollIntoView({ behavior: 'smooth', block: 'center' });
      return;
    }
    $('priceNote').textContent = `Расчёт обновлён: ${formatMoney(total)}. Это ориентир, а не утверждённая цена заказа.`;
    $('price').focus?.();
  });
  form.addEventListener('submit', submitLead);
  $('currentYear').textContent = String(new Date().getFullYear());

  renderModules();
  syncMode();
  calculate();
  drawPreview();
  loadCsrfToken();
  window.addEventListener('resize', drawPreview, { passive: true });
})();
