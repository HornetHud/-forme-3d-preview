(() => {
  'use strict';

  const $ = (id) => document.getElementById(id);
  const form = $('leadForm');
  const canvas = $('scene');
  const ctx = canvas ? canvas.getContext('2d') : null;
  const mailto = 'Kirstas09@gmail.com';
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
  const defaultRotation = { yaw: 0.55, pitch: 0.44 };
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

  function calculate(){
    const total=computePrice();
    if(total!==null){
      const extras=selectedAddons().reduce((s,k)=>s+addonRates[k].price,0);
      const factor=Number($('complexity').value);
      const base=Math.round((total-extras)/factor);
      $('priceNote').textContent=[
        'Сборка по размерам — '+formatMoney(base),
        'За сложность — '+formatMoney(total-extras-base),
        'Допработы — '+formatMoney(extras)
      ].join('\n');
    }
    $('quickPrice').textContent=$('price').textContent+' ↗';
    $('saveView').disabled=total===null;
    return total;
  }
  function computePrice() {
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
      const [,,W,H,D,rate]=current();
      const sizeFactor = Math.max(.7,w/W*.5+h/H*.3+d/D*.2);
      amount = rate * sizeFactor * complexity + addonsTotal;
  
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

  // Оформление хранится независимо от тарифа на сборку.
  const styles={
    'Скандинавский':['Дуб','#365648','#3c3934','#9c3546',0],
    'Сердечки на берёзе':['Берёза','#814355','#bc9450','#b32953',1],
    'Лофт':['Орех','#282b2d','#111416','#faf2df',0],
    'Минимализм':['Без текстуры','#e4dfd4','#706856','#29493b',0,'#f3efe6'],
    'Японский':['Ясень','#74634e','#343338','#875d4f',0],
    'Графика':['Клён','#223850','#c99565','#294761',3],
    'Морской':['Без текстуры','#224767','#bd9355','#32658c',5,'#ebe6dc'],
    'Ретро':['Вишня','#435345','#b79a69','#e9c389',10],
    'Луговые цветы':['Сосна','#61735a','#594830','#fcf5dd',12],
    'Звёздная ночь':['Без текстуры','#13263e','#b09766','#f6d280',13,'#32466b'],
    'Шахматный клуб':['Венге','#353232','#af8753','#e1d6be',4],
    'Мемфис':['Без текстуры','#39578a','#d2866f','#a33c66',18,'#f2c469']
  };
  let zoom=1, pending=0;
  const current=()=>catalog[$('variant').value];
  const detailed=()=>$('kind').value==='kitchen'&&$('mode').value==='detailed';
  function showPage(name,scroll=false){
    for(const id of ['shape','finish','cost']) $(id).hidden=id!==name;
    document.querySelectorAll('#switches button').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.page===name)));
    if(scroll) document.querySelector('.calc-grid').scrollIntoView({block:'start'});
  }
  document.querySelectorAll('[data-page]').forEach(b=>b.addEventListener('click',()=>showPage(b.dataset.page,true)));
  form.addEventListener('invalid',e=>showPage(e.target.closest('#cost')?'cost':'shape'),true);
  function options(id,values){
    $(id).replaceChildren(...values.map(([key,label])=>new Option(label,key)));
  }
  options('styleName',Object.keys(styles).map(x=>[x,x]).concat([['manual','Своя палитра']]));
  options('print',prints.map((p,i)=>[i,p]));
  options('wood',Object.keys(timber).map(x=>[x,x]));
  function preset(){
    const style=styles[$('styleName').value];if(!style)return;
    const [wood,body,hardware,ink,print,face]=style;
    $('wood').value=wood;$('bodyColor').value=body;$('hardware').value=hardware;
    $('ink').value=ink;$('face').value=face||timber[wood][0];$('print').value=print;
    $('tile').value=18;drawPreview();
  }
  $('styleName').addEventListener('change',preset);
  for(const id of ['wood','face','ink','hardware','bodyColor','print','tile']){
    $(id).addEventListener('input',()=>{
      if(id==='wood')$('face').value=timber[$('wood').value][0];
      $('styleName').value='manual';drawPreview();
    });
  }
  function appearance(){
    return {body:$('bodyColor').value,face:$('face').value,hardware:$('hardware').value,
      ink:$('ink').value,print:+$('print').value,tile:+$('tile').value,wood:$('wood').value};
  }
  function describe(){
    const l=appearance();
    return [detailed()?'Модульная кухня':current()[1],$('styleName').selectedOptions[0].textContent,
     'Текстура — '+l.wood,'Поверхность '+l.face,'Каркас '+l.body,'Фурнитура '+l.hardware,
     prints[l.print]+(l.print?' '+l.ink+', шаг '+l.tile+' см':'')].join(' · ');
  }
  function thumbnail(parent,label,width,height,action){
    const button=document.createElement('button');
    button.type='button';button.title=label;button.setAttribute('aria-label',label);
    const c=document.createElement('canvas');c.width=width;c.height=height;
    button.append(c);button.addEventListener('click',action);$(parent).append(button);
    return c.getContext('2d');
  }
  function modelSamples(){
    $('thumbs').replaceChildren();
    for(const opt of $('variant').options){
      const id=opt.value;
      const pen=thumbnail('thumbs',opt.textContent,144,106,()=>{$('variant').value=id;chooseModel()});
      renderScene(pen,144,106,furniture(id),catalog[id].slice(2,5),.55,.37,1,
       {body:'#44594f',face:'#cfa97f',ink:'#654534',hardware:'#433d32',print:0,tile:20,wood:'Дуб'});
    }
  }
  prints.forEach((name,k)=>{
    const pen=thumbnail('samples',name,60,60,()=>{
      $('print').value=k;$('print').dispatchEvent(new Event('input'));
    });
    pen.fillStyle='#efe5d4';pen.fillRect(0,0,60,60);pen.fillStyle='#8c344c';
    for(let i=0;i<60;i++)for(let j=0;j<60;j++){
      if(k?motif(k,i/60,j/60):Math.abs(i+j-60)<2)pen.fillRect(i,j,1,1);
    }
  });
  function markSamples(){
    for(const [container,id] of [['thumbs','variant'],['samples','print']]){
      Array.from($(container).children).forEach((el,i)=>el.setAttribute('aria-pressed',String(i===$(id).selectedIndex)));
    }
  }
  function chooseKind(){
    options('variant',Object.entries(catalog).filter(([,row])=>row[0]===$('kind').value).map(([id,row])=>[id,row[1]]));
    modelSamples();
    chooseModel();
  }
  function chooseModel(){
    const [,,w,h,d]=current();
    $('w').value=w;$('h').value=h;$('d').value=d;
    $('modeField').hidden=$('variant').value!=='straight';
    $('mode').value='quick';syncMode();calculate();resetRotation();
  }
  $('variant').addEventListener('change',chooseModel);
  function drawPreview(){
    if(!ctx||!current())return;
    const {w,h,d}=getDimensions();
    const title=detailed()?'Модульная кухня':current()[1];
    markSamples();
    $('spacing').textContent=$('tile').value+' см';
    $('modelTitle').textContent=title;
    $('measures').textContent=[w,h,d].join(' × ')+' см';
    $('quickPrice').textContent=$('price').textContent+' ↗';
    canvas.setAttribute('aria-label',title+' · '+$('measures').textContent+' · '+prints[+$('print').value]);
    cancelAnimationFrame(pending);
    pending=requestAnimationFrame(()=>{
      const rect=canvas.getBoundingClientRect();
      const ratio=dragState?Math.min(1,520/rect.width):Math.min(1.7,1050/rect.width);
      const W=Math.max(1,Math.round(rect.width*ratio)),H=Math.max(1,Math.round(rect.height*ratio));
      if(canvas.width!==W)canvas.width=W;if(canvas.height!==H)canvas.height=H;
      if($('price').textContent==='—'){ctx.clearRect(0,0,W,H);$('measures').textContent='Проверьте размеры';return}
      renderScene(ctx,W,H,furniture($('variant').value,detailed()?modules:null),[w,h,d],viewRotation.yaw,viewRotation.pitch,zoom,appearance());
    });
  }
  for(const [id,factor] of [['plus',1.18],['minus',1/1.18]]){
    $(id).addEventListener('click',()=>{zoom=clamp(zoom*factor,.5,2.4);drawPreview()});
  }
  $('saveView').addEventListener('click',()=>{
    if(calculate()===null){showPage('shape',true);return}
    const output=document.createElement('canvas');
    output.width=1600;output.height=1200;
    const {w,h,d}=getDimensions();
    renderScene(output.getContext('2d'),1600,1200,furniture($('variant').value,detailed()?modules:null),
      [w,h,d],viewRotation.yaw,viewRotation.pitch,Math.min(zoom,1.08),appearance());
    output.toBlob(blob=>{
      if(!blob)return;
      const link=document.createElement('a');
      link.download='FORME-'+$('variant').value+'.png';link.href=URL.createObjectURL(blob);
      link.click();setTimeout(()=>URL.revokeObjectURL(link.href),10000);
    });
  });
  function changeRotation(yawDelta, pitchDelta = 0) {
    viewRotation.yaw += yawDelta;
    viewRotation.pitch = clamp(viewRotation.pitch + pitchDelta, -1.45, 1.56);
    drawPreview();
  }

  function resetRotation() {
    zoom=1;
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
      canvas.classList.remove('is-dragging');drawPreview();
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
    const category = $('kind').selectedOptions[0];
    const addonText = selectedAddons().map((key) => `${addonRates[key].label} — от ${formatMoney(addonRates[key].price)}`).join('\n') || 'Нет';
    const moduleText = $('kind').value === 'kitchen' && $('mode').value === 'detailed'
      ? modules.map((item, index) => `${index + 1}. ${moduleNames[item.type]} — ${item.width} мм`).join('\n')
      : 'Не используется';
    const body = [
      'Заявка FORME — сборка мебели в Новосибирске',
      `Имя: ${$('customerName').value.trim()}`,
      `Телефон: ${$('customerPhone').value.trim()}`,
      `Email клиента: ${$('customerEmail').value.trim() || 'не указан'}`,
      describe(),
      `Категория: ${category.textContent}`,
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
      payload.set('comment',describe()+'\n'+$('comment').value);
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
      showPage('shape');
      $('kind').value = link.dataset.kind;
      $('kind').dispatchEvent(new Event('change'));
    });
  });
  $('kind').addEventListener('change', chooseKind);
  $('mode').addEventListener('change', () => { syncMode(); calculate(); drawPreview(); });
  $('complexity').addEventListener('change', calculate);
  Object.keys(limits).forEach((id) => {
    $(id).addEventListener('input', () => {
      if($('variant').value==='round' && (id==='w'||id==='d')) $(id==='w'?'d':'w').value=$(id).value;
      calculate(); drawPreview(); });
    $(id).addEventListener('blur', () => { validateDimensions(); });
  });
  document.querySelectorAll('.addon').forEach((el) => el.addEventListener('change', calculate));
  $('recalc').addEventListener('click', () => {
    const total = calculate();
    if (total === null) {
      showPage('shape');
      $('dimensionError').scrollIntoView({ behavior: 'smooth', block: 'center' });
      return;
    }
    const lines=['FORME · Новосибирск','Предварительный расчёт сборки',describe(),$('measures').textContent,
      detailed()?modules.map(m=>moduleNames[m.type]+' '+m.width+' мм').join(' / '):'',
      $('complexity').selectedOptions[0].textContent,...selectedAddons().map(k=>addonRates[k].label+' — '+formatMoney(addonRates[k].price)),
      $('priceNote').textContent,'Итого от '+formatMoney(total),'Демонстрационные цены. Отделка и материалы не включены.'];
    const a=document.createElement('a');
    a.href=URL.createObjectURL(new Blob(['\uFEFF'+lines.join('\n')],{type:'text/plain;charset=utf-8'}));
    a.download='FORME.txt';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),10000);
  });
  form.addEventListener('submit', submitLead);
  $('currentYear').textContent = String(new Date().getFullYear());

  renderModules();
  showPage('shape');
  $('kind').value='table';
  preset();
  chooseKind();
  if(location.protocol!=='file:')loadCsrfToken();
  window.addEventListener('resize', drawPreview, { passive: true });
})();
