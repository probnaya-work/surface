(() => {
  const button = document.querySelector('#probot');
  const dialog = document.querySelector('#probniki');
  const grid = dialog.querySelector('.prob-grid');
  const sample = dialog.querySelector('#prob-full');
  const name = dialog.querySelector('#prob-name');
  const start = dialog.querySelector('#start-drawing');
  const standalone = dialog.classList.contains('collection');
  const press = createPress({ standalone });
  const emoji = dialog.querySelector('#prob-small');
  const avatar = dialog.querySelector('#prob-large');
  const storageKey = 'probnaya:probniki:corner';
  // A fontless browser may have no IPA extension. Use the same shapes
  // from the bundled typefaces for the stress, palatalisation and vowel.
  const ipa=dialog.querySelector('.ipa');
  document.fonts.ready.then(()=>{
    const measure=document.createElement('canvas').getContext('2d');
    measure.font='28px Arial,"Lucida Grande","DejaVu Sans",sans-serif';
    if (measure.measureText('ɪ').width===0 || measure.measureText('ɪ').width===measure.measureText('\uFFFF').width){
      ipa.innerHTML='<span class="ipa-text">[ˈprobnʲɪkʲɪ]</span><span aria-hidden="true">[<b></b>probn<sup>j</sup><i>I</i>k<sup>j</sup><i>I</i>]</span>';
    }
  });
  // Slug, optical width in the picker and native avatar resolution.
  const robots = [
    ['probot', 230, 576],
    ['signal', 230, 576],
    ['arc', 241, 1024],
    ['tide', 244, 1024],
    ['beacon', 230, 1024],
    ['phase', 230, 1024],
    ['flux', 226, 1024],
    ['halo', 232, 1024],
    ['prism', 243, 1024],
    ['bloom', 232, 1024],
    ['sonar', 272, 1024],
    ['kepler', 260, 1024],
    ['twin', 233, 1024],
    ['pleat', 226, 1024],
    ['pulse', 244, 1024],
    ['fold', 234, 1024],
    ['reed', 245, 1024],
    ['scope', 224, 1024],
    ['bell', 226, 1024],
    ['gyro', 221, 1024]
  ].map(([slug, scale, size]) => ({
    slug, scale, size,
    name: slug[0].toUpperCase()+slug.slice(1),
    thumb: '/assets/probniki/emoji/'+slug+'.png',
    avatar: '/assets/probniki/avatar/'+slug+'.png'
  }));
  const items = [];
  let corner = 0;
  let active = -1;
  const classic=dialog.querySelector('#classic-home');
  const menuButton=document.getElementById('index-probniki');
  const indexToggle=()=>[...document.querySelectorAll('.index-toggle')].find(t=>t.getClientRects().length);

  function setCorner(index) {
    corner = index;
    button.hidden=index===-1;
    classic.setAttribute('aria-pressed',String(index===-1));
    if(index===-1){press.classic();return;}
    const robot = robots[index];
    button.dataset.robot = robot.slug;
    press.show(robot,index);
    button.firstElementChild.src = robot.thumb;
    button.setAttribute('aria-label', 'Open Probniki — ' + robot.name);
  }

  function choose(index) {
    const robot = robots[index];
    if (active >= 0) {
      items[active].tabIndex = -1;
      items[active].setAttribute('aria-checked','false');
    }
    active = index;
    items[index].tabIndex = 0;
    items[index].setAttribute('aria-checked','true');
    sample.src = standalone ? robot.thumb : robot.avatar;
    name.textContent = robot.name;
    dialog.querySelector('.prob-counter').textContent = String(index + 1).padStart(2,'0') + ' / ' + robots.length;
    for (const example of dialog.querySelectorAll('.prob-samples > span')) {
      example.firstElementChild.src = robot.thumb;
      example.lastElementChild.textContent = ':' + robot.slug + ':';
    }
    emoji.href = robot.thumb;
    emoji.download = robot.slug+'.png';
    avatar.href = robot.avatar;
    avatar.download = robot.slug+'-large.png';
    avatar.querySelector('small').textContent = robot.size + ' px';
    avatar.setAttribute('aria-label','Download ' + robot.name + ' avatar, ' + robot.size + ' px');
    emoji.setAttribute('aria-label','Download ' + robot.name + ' emoji, 128 px');
    if (standalone) {
      // The collection has its own live sheet. Browsing never changes the home artist.
      button.dataset.robot = robot.slug;
      press.show(robot,index);
      return;
    }
    press.specimen(robot);
    dialog.querySelector('#press').hidden=active!==corner;
    start.hidden=active===corner;
    start.textContent = 'Let '+robot.name+' draw';
  }

  function prepare() {
    robots.forEach((robot,index) => {
      const item = document.createElement('button');
      item.className = 'prob-choice';
      item.type = 'button';
      item.setAttribute('role','radio');
      item.setAttribute('aria-checked','false');
      item.tabIndex = -1;
      const thumb = new Image();
      thumb.src = robot.thumb;
      thumb.alt = '';
      item.style.setProperty('--weight', String(robot.scale / 230));
      item.append(thumb,robot.name);
      item.addEventListener('click', () => {
        choose(index);
        if (standalone && matchMedia('(max-width:760px)').matches) {
          // Keep the new drawing in sight without moving the whole grid off screen.
          dialog.querySelector('.drawing-paper').scrollIntoView({ block: 'nearest' });
        }
      });
      grid.append(item);
      items.push(item);
    });
  }

  grid.addEventListener('keydown', event => {
    const next = {
      ArrowRight:(active + 1) % robots.length,
      ArrowLeft:(active + robots.length - 1) % robots.length,
      ArrowDown:(active + 5) % robots.length,
      ArrowUp:(active + robots.length - 5) % robots.length,
      Home:0, End:robots.length - 1
    }[event.key];
    if (!Number.isInteger(next)) return;
    event.preventDefault();
    choose(next);
    items[next].focus();
  });

  if (standalone) {
    prepare();
    choose(0);
    return;
  }

  function focusArtist() {
    items[active].focus({preventScroll:true});
  }
  // Following the fragment can focus the dialog itself after showModal().
  dialog.addEventListener('focus', focusArtist);
  function open() {
    if (!items.length) prepare();
    for(const [i,item] of items.entries()) item.classList.toggle("current-artist", i===corner);
    choose(Math.max(0,corner));
    dialog.showModal();
    dialog.scrollTop = 0;
    dialog.querySelector('.prob-detail').scrollTop=0;
    focusArtist();
  }
  button.addEventListener('click',open);
  function select(index){
    setCorner(index);
    try { localStorage.setItem(storageKey,corner===-1?'classic':robots[corner].slug); } catch { /* The current page still holds the choice. */ }
  }
  menuButton.addEventListener('click',event=>{
    // Keep the drawing in place on the homepage. Modified clicks open the link normally.
    if(event.defaultPrevented || event.button > 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey)return;
    event.preventDefault();
    if(!document.getElementById('site-index').hidden)indexToggle().click();
    open();
  });
  classic.addEventListener('click',()=>{
    if(corner!==-1)select(-1);
    dialog.close();
    window.scrollTo({top:0,behavior:'instant'});
  });
  start.addEventListener('click', () => {
    select(active);
    dialog.close();
    window.scrollTo({top:0,behavior:'instant'});
  });
  dialog.querySelector('.prob-close').addEventListener('click', () => dialog.close());
  dialog.addEventListener('click', event => {
    if (event.target !== dialog) return;
    const box = dialog.getBoundingClientRect();
    if (event.clientX < box.left || event.clientX > box.right || event.clientY < box.top || event.clientY > box.bottom) dialog.close();
  });
  dialog.addEventListener('close', () => {
    if(location.hash==='#probniki')history.replaceState(history.state,'',location.pathname+location.search);
    (button.hidden ? indexToggle() : button)?.focus({preventScroll:true});
  });

  let saved;
  try { saved = localStorage.getItem(storageKey); } catch {}
  setCorner(saved==='classic'?-1:Math.max(0,robots.findIndex(robot => robot.slug === saved)));

  // The shared Index links here from other pages, including in classic mode.
  function openFromHash() {
    if(location.hash==='#probniki' && !dialog.open)open();
  }
  window.addEventListener('hashchange',openFromHash);
  openFromHash();

  // Keep the apparatus note and controls below the first screen reachable.
  const paths = [...document.querySelectorAll('.selection-foot a,.moving-actions,.moving-viewport,.reading-title,.site-footer a,.site-footer .stamp,.index-row .desc')];
  function checkCorner() {
    const edge = button.getBoundingClientRect();
    const overlap = paths.some(control => {
      const rect = control.getBoundingClientRect();
      return rect.width && rect.right > edge.left - 4 && rect.left < edge.right && rect.top < edge.bottom + 4 && rect.bottom > edge.top - 4;
    });
    button.classList.toggle('obscured',overlap);
  }
  window.addEventListener('scroll',checkCorner,{passive:true});
  window.addEventListener('resize',checkCorner);
  button.addEventListener('blur',checkCorner);
  checkCorner();
})();
