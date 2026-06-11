// محرك لعبة سين جيم
'use strict';

const TEAM_COLORS = ['#3498db','#e74c3c','#2ecc71','#f1c40f'];
const DIFF_LABELS = {200:'سهل',400:'متوسط',600:'صعب',800:'مستحيل'};
const DIFF_TIME = {200:20,400:25,600:30,800:35};

let state = {
  teamsCount: 2,
  teams: [],
  allCategories: Object.keys(QUESTION_BANK),
  selectedCategories: [],
  draftPicks: [], // {team, category}
  draftTurn: 0,
  draftRound: 0,
  board: {},
  turnIndex: 0,
  totalCells: 0,
  cellsRemaining: 0,
};

let currentQ = null; // active question state
let timerInterval = null;

// ---------- Utility: localStorage no-repeat tracking ----------
function usedKey(cat, diff){
  return 'sgg_used_' + encodeURIComponent(cat) + '_' + diff;
}
function getUsed(cat, diff){
  try{
    return JSON.parse(localStorage.getItem(usedKey(cat,diff))) || [];
  }catch(e){ return []; }
}
function setUsed(cat, diff, arr){
  localStorage.setItem(usedKey(cat,diff), JSON.stringify(arr));
}
function drawQuestionIndex(cat, diff, exclude){
  const total = QUESTION_BANK[cat][diff].length;
  let used = getUsed(cat, diff);
  let available = [];
  for(let i=0;i<total;i++){
    if(!used.includes(i) && !exclude.has(i)) available.push(i);
  }
  if(available.length === 0){
    used = [];
    for(let i=0;i<total;i++){
      if(!exclude.has(i)) available.push(i);
    }
    if(available.length === 0){
      for(let i=0;i<total;i++) available.push(i);
    }
  }
  const idx = available[Math.floor(Math.random()*available.length)];
  used.push(idx);
  setUsed(cat, diff, used);
  return idx;
}

// ---------- Screens ----------
function showScreen(id){
  document.querySelectorAll('.screen').forEach(s=>s.classList.remove('active'));
  document.getElementById(id).classList.add('active');
}

// ---------- Setup Screen ----------
function initSetup(){
  const countRow = document.getElementById('teamCountRow');
  countRow.innerHTML='';
  [2,3,4].forEach(n=>{
    const btn = document.createElement('button');
    btn.className = 'count-btn' + (n===state.teamsCount ? ' active':'');
    btn.textContent = n;
    btn.addEventListener('click',()=>{
      state.teamsCount = n;
      document.querySelectorAll('.count-btn').forEach(b=>b.classList.remove('active'));
      btn.classList.add('active');
      renderTeamNameInputs();
    });
    countRow.appendChild(btn);
  });
  renderTeamNameInputs();
}

function renderTeamNameInputs(){
  const wrap = document.getElementById('teamNamesWrap');
  wrap.innerHTML='';
  for(let i=0;i<state.teamsCount;i++){
    const strip = document.createElement('div');
    strip.className='team-color-strip';
    strip.style.background = TEAM_COLORS[i];
    wrap.appendChild(strip);

    const input = document.createElement('input');
    input.className='team-name-input';
    input.placeholder = `اسم الفريق ${i+1}`;
    input.maxLength = 20;
    input.id = 'teamName'+i;
    wrap.appendChild(input);
  }
}

function startGame(){
  state.teams = [];
  for(let i=0;i<state.teamsCount;i++){
    const input = document.getElementById('teamName'+i);
    let name = (input.value || '').trim();
    if(!name) name = `فريق ${i+1}`;
    state.teams.push({
      name, score:0, color: TEAM_COLORS[i],
      helpers: {fifty:true, steal:true, double:true}
    });
  }
  state.selectedCategories = [];
  state.draftPicks = [];
  state.draftTurn = 0;
  state.draftRound = 0;
  startDraft();
}

// ---------- Draft Screen ----------
function startDraft(){
  showScreen('draftScreen');
  renderDraft();
}

function renderDraft(){
  const total = state.teamsCount * 3;
  const picksMade = state.selectedCategories.length;
  if(picksMade >= total){
    buildBoard();
    showScreen('boardScreen');
    renderScoreboard();
    renderBoard();
    return;
  }
  const teamIdx = picksMade % state.teamsCount;
  const team = state.teams[teamIdx];
  document.getElementById('draftPicker').textContent = team.name;
  document.getElementById('draftPicker').style.color = team.color;
  document.getElementById('draftCounter').textContent =
    `(${Math.floor(picksMade/state.teamsCount)+1} من 3)`;

  const grid = document.getElementById('categoriesGrid');
  grid.innerHTML='';
  state.allCategories.forEach(cat=>{
    const taken = state.draftPicks.find(p=>p.category===cat);
    const chip = document.createElement('div');
    chip.className = 'category-chip' + (taken ? ' taken':'');
    chip.innerHTML = catIcon(cat) + ' ' + cat;
    if(taken){
      const tb = document.createElement('span');
      tb.className='taken-by';
      tb.textContent = '✓ ' + state.teams[taken.team].name;
      tb.style.color = state.teams[taken.team].color;
      chip.appendChild(tb);
    } else {
      chip.addEventListener('click', ()=>pickCategory(teamIdx, cat));
    }
    grid.appendChild(chip);
  });
}

function catIcon(cat){
  const icons = {
    "تكنولوجيا":"💻","جغرافيا":"🌍","طبخ وأكلات":"🍳","تاريخ":"🏛️",
    "إلكترونيات":"🔌","عالم الطيران":"✈️","آلات وعمالقة":"🚜","رياضة":"⚽",
    "سينما وأفلام":"🎬","موسيقى":"🎵","علوم وطبيعة":"🔬","فضاء وفلك":"🚀",
    "عالم الحيوان":"🐾","لغة عربية":"📖","حضارات وآثار":"🏺","اقتصاد ومال":"💰",
    "اختراعات ومخترعون":"💡","معلومات عامة متنوعة":"❓",
    "ألعاب فيديو":"🎮","الطب والصحة":"⚕️","الفن والرسم":"🎨",
    "أديان ومعتقدات":"🕌","البيئة والمناخ":"🌱","عجائب الدنيا والمعالم":"🗽"
  };
  return icons[cat] || '🔸';
}

function pickCategory(teamIdx, cat){
  state.draftPicks.push({team:teamIdx, category:cat});
  state.selectedCategories.push(cat);
  renderDraft();
}

// ---------- Board ----------
function buildBoard(){
  state.board = {};
  state.selectedCategories.forEach(cat=>{
    state.board[cat] = {};
    [200,400,600,800].forEach(diff=>{
      const exclude = new Set();
      const slots = [];
      for(let s=0;s<2;s++){
        const idx = drawQuestionIndex(cat, diff, exclude);
        exclude.add(idx);
        slots.push({used:false, qIndex:idx, data:QUESTION_BANK[cat][diff][idx]});
      }
      state.board[cat][diff] = slots;
    });
  });
  state.totalCells = state.selectedCategories.length * 8;
  state.cellsRemaining = state.totalCells;
  state.turnIndex = 0;
}

function renderBoard(){
  const boardEl = document.getElementById('board');
  boardEl.innerHTML='';
  state.selectedCategories.forEach(cat=>{
    const row = document.createElement('div');
    row.className='board-row';
    const label = document.createElement('div');
    label.className='board-cat-label';
    label.innerHTML = catIcon(cat) + '<br>' + cat;
    row.appendChild(label);
    [200,400,600,800].forEach(diff=>{
      state.board[cat][diff].forEach((slot, si)=>{
        const cell = document.createElement('div');
        cell.className = 'board-cell d'+diff + (slot.used ? ' used':'');
        cell.innerHTML = `${diff}<span class="diff-label">${DIFF_LABELS[diff]}</span>`;
        if(!slot.used){
          cell.addEventListener('click', ()=>openQuestion(cat, diff, si, cell));
        }
        row.appendChild(cell);
      });
    });
    boardEl.appendChild(row);
  });
}

function renderScoreboard(){
  const wrap = document.getElementById('scoreboard');
  wrap.innerHTML='';
  state.teams.forEach((team, i)=>{
    const card = document.createElement('div');
    card.className='team-score-card' + (i===state.turnIndex ? ' active-turn':'');
    card.id = 'teamCard'+i;
    card.style.borderColor = i===state.turnIndex ? team.color : 'transparent';
    card.innerHTML = `
      <div class="t-name" style="color:${team.color}">${team.name}</div>
      <div class="t-score" id="teamScore${i}">${team.score}</div>
      <div class="t-helpers">
        <div class="helper-icon ${team.helpers.fifty?'':'used'}" title="حذف إجابتين">✂️</div>
        <div class="helper-icon ${team.helpers.steal?'':'used'}" title="سرقة السؤال">🦹</div>
        <div class="helper-icon ${team.helpers.double?'':'used'}" title="إجابتين">✌️</div>
      </div>
    `;
    wrap.appendChild(card);
  });
}

function scorePop(teamIdx, amount){
  const card = document.getElementById('teamCard'+teamIdx);
  if(!card) return;
  const pop = document.createElement('div');
  pop.className = 'score-pop ' + (amount>=0 ? 'plus':'minus');
  pop.textContent = (amount>=0?'+':'') + amount;
  card.appendChild(pop);
  setTimeout(()=>pop.remove(), 1200);
}

// ---------- Question Modal ----------
function openQuestion(cat, diff, slot, cellEl){
  const slotData = state.board[cat][diff][slot];
  const order = [0,1,2,3];
  shuffleArr(order);
  currentQ = {
    cat, diff, slot, cellEl,
    data: slotData.data,
    options: order.map(i=>slotData.data.o[i]),
    correctIndex: order.indexOf(slotData.data.c),
    activeTeam: state.turnIndex,
    stealTeam: null,
    doubleMode: false,
    selected: new Set(),
    answered: false,
    timeLeft: DIFF_TIME[diff],
    totalTime: DIFF_TIME[diff],
  };
  document.getElementById('modalOverlay').classList.add('active');
  renderQuestion();
  startTimer();
}

function renderQuestion(){
  const team = state.teams[currentQ.activeTeam];
  document.getElementById('qCatBadge').textContent = catIcon(currentQ.cat) + ' ' + currentQ.cat;
  document.getElementById('qPointsBadge').textContent = currentQ.diff + ' نقطة';
  document.getElementById('qTurnBadge').innerHTML =
    (currentQ.stealTeam!==null ? '🦹 محاولة سرقة: ' : 'دور: ') +
    `<span style="color:${team.color}">${team.name}</span>`;
  document.getElementById('qText').textContent = currentQ.data.q;
  document.getElementById('qResult').textContent='';
  document.getElementById('qResult').className='q-result';

  // options
  const optsEl = document.getElementById('optionsGrid');
  optsEl.innerHTML='';
  currentQ.options.forEach((opt, i)=>{
    const btn = document.createElement('button');
    btn.className='option-btn';
    btn.textContent = opt;
    btn.dataset.idx = i;
    btn.addEventListener('click', ()=>onOptionClick(i));
    optsEl.appendChild(btn);
  });

  renderHelpers();
  document.getElementById('confirmRow').innerHTML='';
  document.getElementById('stealBanner').style.display='none';
  document.getElementById('nextBtnWrap').innerHTML='';
}

function renderHelpers(){
  const helpersRow = document.getElementById('helpersRow');
  helpersRow.innerHTML='';
  if(currentQ.answered) return;

  // Active team helpers (only during initial active phase)
  if(currentQ.stealTeam===null || state.teams[currentQ.activeTeam] !== state.teams[currentQ.activeTeam]){
    // always allow active responder to use helpers if unused & belongs to them
  }
  const responder = currentQ.stealTeam!==null ? currentQ.stealTeam : currentQ.activeTeam;
  const rTeam = state.teams[responder];

  if(currentQ.stealTeam===null){
    // 50:50
    const fiftyBtn = document.createElement('button');
    fiftyBtn.className='helper-btn';
    fiftyBtn.innerHTML='✂️ حذف إجابتين';
    fiftyBtn.disabled = !rTeam.helpers.fifty;
    fiftyBtn.addEventListener('click', useFifty);
    helpersRow.appendChild(fiftyBtn);

    // double answer
    const doubleBtn = document.createElement('button');
    doubleBtn.className='helper-btn';
    doubleBtn.innerHTML='✌️ إجابتين';
    doubleBtn.disabled = !rTeam.helpers.double || currentQ.doubleMode;
    doubleBtn.addEventListener('click', useDouble);
    helpersRow.appendChild(doubleBtn);

    // steal buttons for other teams
    state.teams.forEach((t, i)=>{
      if(i===currentQ.activeTeam) return;
      if(!t.helpers.steal) return;
      const stealBtn = document.createElement('button');
      stealBtn.className='helper-btn';
      stealBtn.style.borderColor = t.color;
      stealBtn.innerHTML = `🦹 سرقة (${t.name})`;
      stealBtn.addEventListener('click', ()=>useSteal(i));
      helpersRow.appendChild(stealBtn);
    });
  }
}

function useFifty(){
  const responder = currentQ.stealTeam!==null ? currentQ.stealTeam : currentQ.activeTeam;
  state.teams[responder].helpers.fifty = false;
  // remove two wrong options
  const wrongIdx = [0,1,2,3].filter(i=>i!==currentQ.correctIndex);
  shuffleArr(wrongIdx);
  const toRemove = wrongIdx.slice(0,2);
  toRemove.forEach(i=>{
    const btn = document.querySelector(`#optionsGrid .option-btn[data-idx="${i}"]`);
    if(btn) btn.classList.add('removed');
  });
  renderScoreboard();
  renderHelpers();
}

function useDouble(){
  const responder = currentQ.stealTeam!==null ? currentQ.stealTeam : currentQ.activeTeam;
  state.teams[responder].helpers.double = false;
  currentQ.doubleMode = true;
  document.getElementById('qResult').textContent = 'اختر إجابتين، ثم اضغط تأكيد';
  document.getElementById('qResult').className = 'q-result';
  document.getElementById('qResult').style.color = '#ffd54a';
  renderScoreboard();
  renderHelpers();
}

function useSteal(teamIdx){
  state.teams[teamIdx].helpers.steal = false;
  currentQ.stealAvailable = teamIdx;
  document.getElementById('stealBanner').style.display='block';
  document.getElementById('stealBanner').textContent =
    `🦹 فريق "${state.teams[teamIdx].name}" جاهز لسرقة السؤال إذا أخطأ الفريق الحالي!`;
  renderScoreboard();
  renderHelpers();
}

function shuffleArr(a){
  for(let i=a.length-1;i>0;i--){
    const j = Math.floor(Math.random()*(i+1));
    [a[i],a[j]]=[a[j],a[i]];
  }
}

function onOptionClick(i){
  if(currentQ.answered) return;
  const btn = document.querySelector(`#optionsGrid .option-btn[data-idx="${i}"]`);
  if(btn.classList.contains('removed')) return;

  if(currentQ.doubleMode){
    if(currentQ.selected.has(i)){
      currentQ.selected.delete(i);
      btn.classList.remove('selected');
    } else {
      if(currentQ.selected.size>=2) return;
      currentQ.selected.add(i);
      btn.classList.add('selected');
    }
    renderConfirmButton();
    return;
  }
  // single answer - submit immediately
  submitAnswer([i]);
}

function renderConfirmButton(){
  const row = document.getElementById('confirmRow');
  row.innerHTML='';
  if(currentQ.selected.size===0) return;
  const btn = document.createElement('button');
  btn.className='btn';
  btn.textContent='✅ تأكيد الإجابة';
  btn.addEventListener('click', ()=>submitAnswer([...currentQ.selected]));
  row.appendChild(btn);
}

function submitAnswer(selectedIdxs){
  if(currentQ.answered) return;
  currentQ.answered = true;
  stopTimer();

  const correctIdx = currentQ.correctIndex;
  const isCorrect = selectedIdxs.includes(correctIdx);

  // visual feedback
  document.querySelectorAll('#optionsGrid .option-btn').forEach((btn,i)=>{
    btn.disabled = true;
    if(i===correctIdx) btn.classList.add('correct');
    else if(selectedIdxs.includes(i)) btn.classList.add('wrong');
  });
  document.getElementById('confirmRow').innerHTML='';
  document.getElementById('helpersRow').innerHTML='';

  const responder = currentQ.stealTeam!==null ? currentQ.stealTeam : currentQ.activeTeam;

  if(isCorrect){
    state.teams[responder].score += currentQ.diff;
    scorePop(responder, currentQ.diff);
    document.getElementById('qResult').textContent =
      currentQ.stealTeam!==null ? '🎉 سرقة ناجحة! إجابة صحيحة!' : '🎉 إجابة صحيحة!';
    document.getElementById('qResult').className='q-result correct';
    finalizeQuestion();
  } else {
    document.getElementById('qResult').textContent = '❌ إجابة خاطئة!';
    document.getElementById('qResult').className='q-result wrong';

    if(currentQ.stealTeam===null && currentQ.stealAvailable!==undefined){
      // give steal team a chance
      document.getElementById('qResult').textContent += ' - دور السرقة الآن!';
      setTimeout(()=>{
        currentQ.stealTeam = currentQ.stealAvailable;
        currentQ.answered = false;
        currentQ.selected = new Set();
        currentQ.doubleMode = false;
        currentQ.timeLeft = currentQ.totalTime;
        document.querySelectorAll('#optionsGrid .option-btn').forEach((btn,i)=>{
          btn.disabled=false;
          btn.classList.remove('correct','wrong','selected','removed');
        });
        renderQuestion();
        // re-disable already revealed wrong selection visually (no, fresh attempt)
        startTimer();
      }, 1500);
    } else {
      finalizeQuestion();
    }
  }
}

function finalizeQuestion(){
  // mark cell as used
  state.board[currentQ.cat][currentQ.diff][currentQ.slot].used = true;
  state.cellsRemaining--;
  renderScoreboard();

  const nextWrap = document.getElementById('nextBtnWrap');
  nextWrap.innerHTML='';
  const btn = document.createElement('button');
  btn.className='btn';
  btn.textContent = state.cellsRemaining<=0 ? '🏁 عرض النتيجة النهائية' : 'التالي ◀';
  btn.addEventListener('click', closeQuestion);
  nextWrap.appendChild(btn);
}

function closeQuestion(){
  document.getElementById('modalOverlay').classList.remove('active');
  // mark cell visually
  currentQ.cellEl.classList.add('used');
  currentQ.cellEl.replaceWith(currentQ.cellEl.cloneNode(true)); // remove click listener
  // advance turn
  state.turnIndex = (state.turnIndex + 1) % state.teamsCount;
  renderScoreboard();
  if(state.cellsRemaining<=0){
    endGame();
  }
  currentQ = null;
}

// ---------- Timer ----------
function startTimer(){
  stopTimer();
  updateTimerBar();
  timerInterval = setInterval(()=>{
    currentQ.timeLeft--;
    updateTimerBar();
    if(currentQ.timeLeft<=0){
      stopTimer();
      // timeout = wrong answer with no selection
      submitAnswer([]);
    }
  }, 1000);
}
function stopTimer(){
  if(timerInterval) clearInterval(timerInterval);
  timerInterval = null;
}
function updateTimerBar(){
  const pct = Math.max(0, (currentQ.timeLeft/currentQ.totalTime)*100);
  document.getElementById('timerBar').style.width = pct+'%';
}

// ---------- End Game ----------
function endGame(){
  showScreen('endScreen');
  const sorted = [...state.teams].sort((a,b)=>b.score-a.score);
  const podium = document.getElementById('podium');
  podium.innerHTML='';

  const ranks = ['p1','p2','p3','p4'];
  const labels = ['🥇 الأول','🥈 الثاني','🥉 الثالث','الرابع'];
  sorted.forEach((team,i)=>{
    if(i>2 && state.teamsCount<=3) return;
    const div = document.createElement('div');
    div.className = 'podium-item ' + (ranks[i]||'p4');
    div.innerHTML = `<div class="p-rank">${labels[i].split(' ')[0]}</div>
      <div style="color:${team.color === '#f1c40f' ? '#1a1a2e' : '#1a1a2e'}">${team.name}</div>
      <div style="font-size:1.5rem">${team.score}</div>`;
    podium.appendChild(div);
  });

  const winner = sorted[0];
  const tie = sorted.length>1 && sorted[1].score===sorted[0].score;
  document.getElementById('endTitle').textContent = tie
    ? '🤝 تعادل!'
    : `🏆 الفريق الفائز: ${winner.name}`;
  document.getElementById('endTitle').style.color = tie ? '#fff' : winner.color;

  launchConfetti();
}

function launchConfetti(){
  const colors = ['#ffd54a','#e74c3c','#2ecc71','#3498db','#9b59b6','#ff9a9a'];
  for(let i=0;i<80;i++){
    const c = document.createElement('div');
    c.className='confetti';
    c.style.left = Math.random()*100+'vw';
    c.style.background = colors[Math.floor(Math.random()*colors.length)];
    c.style.animationDuration = (2+Math.random()*2)+'s';
    c.style.animationDelay = (Math.random()*1.5)+'s';
    c.style.opacity = (0.6+Math.random()*0.4).toString();
    document.body.appendChild(c);
    setTimeout(()=>c.remove(), 5000);
  }
}

// ---------- New Game ----------
function newGame(){
  document.querySelectorAll('.confetti').forEach(c=>c.remove());
  state.selectedCategories=[];
  state.draftPicks=[];
  state.draftTurn=0;
  state.draftRound=0;
  state.board={};
  state.turnIndex=0;
  showScreen('setupScreen');
  initSetup();
}

function resetQuestionBank(){
  Object.keys(localStorage).forEach(k=>{
    if(k.startsWith('sgg_used_')) localStorage.removeItem(k);
  });
  alert('تم إعادة تعيين بنك الأسئلة، رح تظهر كل الأسئلة من جديد بشكل عشوائي.');
}

// ---------- Init ----------
document.addEventListener('DOMContentLoaded', ()=>{
  initSetup();
  document.getElementById('startGameBtn').addEventListener('click', startGame);
  document.getElementById('newGameBtn').addEventListener('click', newGame);
  document.getElementById('resetBankBtn').addEventListener('click', resetQuestionBank);
});
