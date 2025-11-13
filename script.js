/* Snakes & Ladders — full version
   Ranked modal, continue until all players finish, play again option,
   snake/ladder movement, responsive, sound effects.
*/

(() => {
  // --- DOM references ---
  const numPlayersSelect = document.getElementById('numPlayers');
  const setPlayersBtn = document.getElementById('setPlayersBtn');
  const playerInputsDiv = document.getElementById('playerInputs');
  const startGameBtn = document.getElementById('startGameBtn');

  const setupSection = document.getElementById('setup');
  const gameArea = document.getElementById('gameArea');
  const boardImg = document.getElementById('boardImg');
  const canvas = document.getElementById('boardCanvas');
  const ctx = canvas.getContext('2d');

  const turnInfo = document.getElementById('turnInfo');
  const rollBtn = document.getElementById('rollBtn');
  const diceDisplay = document.getElementById('diceDisplay');
  const scoreboardDiv = document.getElementById('scoreboard');

  // --- Modal setup ---
  const modal = document.createElement('div');
  modal.id = 'winnerModal';
  modal.innerHTML = `
    <div class="modal-box">
      <h2 id="modalTitle">🎉 Game Over!</h2>
      <div id="modalContent"></div>
      <button id="restartBtn">Play Again</button>
    </div>
  `;
  document.body.appendChild(modal);

  // --- Game variables ---
  let players = [];
  let currentPlayer = 0;
  let finishedPlayers = [];
  let rolling = false;
  let cellSize = 0;
  const gridSize = 10;
  let boardSizePx = 0;
  const playerColors = ['#e63946', '#2a9d8f', '#f4a261', '#3a86ff'];

  // Snakes and ladders mapping (start → end)
  const snakesAndLadders = {
    // Ladders
    9: 27,
    18: 37,
    25: 54,
    28: 51,
    56: 64,
    68: 88,
    76: 97,
    79: 100,
    // Snakes
    16: 7,
    59: 17,
    63: 19,
    67: 30,
    87: 24,
    93: 69,
    95: 75,
    99: 77
  };

  // --- Audio setup ---
  const AudioContext = window.AudioContext || window.webkitAudioContext;
  const audioCtx = AudioContext ? new AudioContext() : null;

  const beep = (f=440, dur=0.12, type='sine', g=0.12) => {
    if(!audioCtx) return;
    const o = audioCtx.createOscillator();
    const v = audioCtx.createGain();
    o.type = type; o.frequency.value = f;
    v.gain.value = g;
    o.connect(v); v.connect(audioCtx.destination);
    o.start();
    v.gain.exponentialRampToValueAtTime(0.0001, audioCtx.currentTime+dur);
    o.stop(audioCtx.currentTime+dur+0.02);
  };
  const playDiceSound = () => { for(let i=0;i<3;i++) setTimeout(()=>beep(400+Math.random()*400,0.06,'triangle',0.06),i*60); };
  const playLadderSound = ()=>beep(880,0.2,'sine',0.1);
  const playSnakeSound = ()=>beep(220,0.2,'sawtooth',0.1);
  const playStepSound = ()=>beep(600,0.05,'sine',0.05);

  // --- Setup UI ---
  setPlayersBtn.addEventListener('click', () => {
    const n = Number(numPlayersSelect.value);
    playerInputsDiv.innerHTML = '';
    for(let i=1;i<=n;i++){
      const wrap=document.createElement('div');
      wrap.className='row';
      const lbl=document.createElement('label');
      lbl.textContent=`Player ${i} name`;
      const inp=document.createElement('input');
      inp.type='text'; inp.placeholder=`Player ${i}`; inp.id=`player${i}`;
      wrap.append(lbl,inp);
      playerInputsDiv.appendChild(wrap);
    }
    startGameBtn.style.display='inline-block';
  });

  startGameBtn.addEventListener('click', () => {
    const n = Number(numPlayersSelect.value);
    players = [];
    for(let i=1;i<=n;i++){
      const name=document.getElementById(`player${i}`).value.trim()||`Player ${i}`;
      players.push({ name, pos:0, color:playerColors[i-1], finished:false });
    }
    finishedPlayers = [];
    setupSection.style.display='none';
    gameArea.style.display='flex';
    currentPlayer=0;
    updateScoreboard();
    updateTurnInfo();

    if(boardImg.complete){ fitCanvas(); drawAll(); }
    else boardImg.addEventListener('load',()=>{fitCanvas();drawAll();},{once:true});
  });

  // --- Dice rolling ---
  rollBtn.addEventListener('click', async()=>{
    if(rolling) return;
    rolling=true;
    if(audioCtx && audioCtx.state==='suspended') audioCtx.resume().catch(()=>{});
    const player = players[currentPlayer];
    if(player.finished){ nextPlayer(); rolling=false; return; }

    playDiceSound();
    for(let i=0;i<10;i++){
      diceDisplay.textContent = Math.floor(Math.random()*6)+1;
      await sleep(60);
    }
    const roll = Math.floor(Math.random()*6)+1;
    diceDisplay.textContent=roll;

    await movePlayerBySteps(currentPlayer, roll);
    let landed = player.pos;
    if(snakesAndLadders[landed]){
      const dest = snakesAndLadders[landed];
      if(dest > landed){ playLadderSound(); }
      else { playSnakeSound(); }
      await sleep(200);
      await animateJump(currentPlayer, dest);
      player.pos = dest;
      drawAll(); updateScoreboard();
    }

    if(player.pos >= 100 && !player.finished){
      player.pos = 100;
      player.finished = true;
      finishedPlayers.push(player);
      updateScoreboard();
      drawAll();

      if(finishedPlayers.length === players.length){
        await sleep(400);
        showRankingModal();
        rolling=false;
        return;
      }
    }

    nextPlayer();
    rolling=false;
  });

  function nextPlayer(){
    do {
      currentPlayer = (currentPlayer+1)%players.length;
    } while(players[currentPlayer].finished);
    updateTurnInfo();
    updateScoreboard();
  }

  function updateTurnInfo(){
    const p=players[currentPlayer];
    turnInfo.textContent=`Turn: ${p.name}`;
  }

  function updateScoreboard(){
    scoreboardDiv.innerHTML='';
    players.forEach((p,idx)=>{
      const row=document.createElement('div');
      row.className='player-row';
      const dot=document.createElement('span');
      dot.className='token-dot'; dot.style.background=p.color;
      const name=document.createElement('span');
      name.textContent=p.name;
      const right=document.createElement('div');
      right.textContent = p.finished ? '✅ Finished' : `Pos: ${p.pos}`;
      row.append(dot,name,right);
      if(idx===currentPlayer) row.style.background='rgba(0,0,255,0.05)';
      scoreboardDiv.appendChild(row);
    });
  }

  // --- Modal display ---
  function showRankingModal(){
    const content = document.getElementById('modalContent');
    let html = '<ol>';
    finishedPlayers.forEach((p,i)=>{
      const medals=['🥇','🥈','🥉','🏅'];
      html += `
        <li>
          <span class="rank-medal">${medals[i] || '🏅'}</span>
          <span class="token-dot" style="background:${p.color};"></span>
          <span class="player-name" style="color:${p.color};">${p.name}</span>
        </li>
      `;
    });
    html += '</ol>';
    content.innerHTML = html;
    modal.style.display='flex';
  }

  // --- Board drawing ---
  function fitCanvas(){
    const rect = boardImg.getBoundingClientRect();
    canvas.width = rect.width;
    canvas.height = rect.height;
    boardSizePx = Math.min(canvas.width,canvas.height);
    cellSize = boardSizePx/gridSize;
  }

  window.addEventListener('resize',()=>{
    if(gameArea.style.display!=='none'){fitCanvas();drawAll();}
  });

  function cellToXY(pos){
    if(pos<=0) return {x:cellSize*0.5, y:canvas.height - cellSize*0.5 + cellSize*0.4};
    const idx = Math.min(pos-1,99);
    const rowFromBottom = Math.floor(idx/gridSize);
    const row = gridSize-1-rowFromBottom;
    const within = idx%gridSize;
    const isEven = (rowFromBottom%2===0);
    const col = isEven ? within : (gridSize-1-within);
    const x = col*cellSize + cellSize/2;
    const y = row*cellSize + cellSize/2;
    return {x,y};
  }

  function drawAll(){
    ctx.clearRect(0,0,canvas.width,canvas.height);
    players.forEach((p,i)=>{
      const {x,y}=cellToXY(p.pos);
      drawToken(x,y,p.color,i+1,p.finished);
    });
  }

  function drawToken(x,y,color,num,finished){
    const r = Math.min(canvas.width,canvas.height)*0.03;
    ctx.save();
    ctx.globalAlpha = finished ? 0.5 : 1;
    ctx.beginPath();
    ctx.arc(x,y,r,0,Math.PI*2);
    ctx.fillStyle=color;
    ctx.fill();
    ctx.lineWidth=2;
    ctx.strokeStyle='#fff';
    ctx.stroke();
    ctx.fillStyle='#fff';
    ctx.font=`${r}px sans-serif`;
    ctx.textAlign='center';
    ctx.textBaseline='middle';
    ctx.fillText(num,x,y+1);
    ctx.restore();
  }

  async function movePlayerBySteps(i,steps){
    const p=players[i];
    const target=Math.min(p.pos+steps,100);
    for(let pos=p.pos+1; pos<=target; pos++){
      p.pos=pos; drawAll(); updateScoreboard(); playStepSound();
      await sleep(200);
    }
  }

  async function animateJump(i,dest){
    const p=players[i];
    const start=p.pos;
    const steps=12;
    for(let j=1;j<=steps;j++){
      const t=j/steps;
      const {x:sx,y:sy}=cellToXY(start);
      const {x:dx,y:dy}=cellToXY(dest);
      const ix=sx+(dx-sx)*t;
      const iy=sy+(dy-sy)*t;
      ctx.clearRect(0,0,canvas.width,canvas.height);
      players.forEach((pl,idx)=>{
        if(idx!==i){
          const {x,y}=cellToXY(pl.pos);
          drawToken(x,y,pl.color,idx+1,pl.finished);
        }
      });
      drawToken(ix,iy,p.color,i+1,p.finished);
      await sleep(40);
    }
    p.pos=dest; drawAll();
  }

  const sleep = ms => new Promise(r=>setTimeout(r,ms));

  // --- Auto-create default inputs ---
  setPlayersBtn.click();

})();
