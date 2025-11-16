(() => {
  const numPlayersSelect = document.getElementById('numPlayers');
  const playerInputsDiv = document.getElementById('playerInputs');
  const startGameBtn = document.getElementById('startGameBtn');

  const homepage = document.getElementById('homepage');
  const gamePage = document.getElementById('gamePage');
  const gameArea = document.getElementById('gameAreaContainer');
  const canvas = document.getElementById('boardCanvas');
  const ctx = canvas.getContext('2d');

  const turnInfo = document.getElementById('turnInfo');
  const rollBtn = document.getElementById('rollBtn');
  const diceDisplay = document.getElementById('diceDisplay');
  const scoreboardDiv = document.getElementById('scoreboard');

  const modal = document.createElement('div');
  modal.id = 'winnerModal';
  modal.innerHTML = `<div class="modal-box">
    <h2 id="modalTitle">🎉 Game Over!</h2>
    <div id="modalContent"></div>
    <button id="restartBtn">Play Again</button>
  </div>`;
  document.body.appendChild(modal);

  let players = [];
  let currentPlayer = 0;
  let finishedPlayers = [];
  let rolling = false;
  const gridSize = 10;
  let cellSize = 0;
  const playerColors = ['#e63946','#2a9d8f','#f4a261','#3a86ff'];

  const snakesAndLadders = {
    9:27,18:37,25:54,28:51,
    56:64,68:88,76:97,79:100,
    16:7,59:17,63:19,67:30,
    87:24,93:69,95:75,99:77
  };

  const boardImage = new Image();
  boardImage.src = 'images/snakes.png';
  let boardLoaded = false;
  boardImage.onload = () => { boardLoaded = true; fitCanvas(); drawAll(); };

  const sleep = ms => new Promise(r=>setTimeout(r,ms));

  // --- Dynamic player inputs ---
  numPlayersSelect.addEventListener('change', () => {
    const n = Number(numPlayersSelect.value);
    playerInputsDiv.innerHTML='';
    for(let i=1;i<=n;i++){
      const wrap = document.createElement('div');
      const lbl = document.createElement('label'); lbl.textContent=`Player ${i} name`;
      const inp = document.createElement('input'); inp.type='text'; inp.placeholder=`Player ${i}`; inp.id=`player${i}`;
      wrap.append(lbl, inp);
      playerInputsDiv.appendChild(wrap);
    }
  });

  // --- Start Game ---
  startGameBtn.addEventListener('click', ()=>{
    const n = Number(numPlayersSelect.value);
    players=[];
    for(let i=1;i<=n;i++){
      const name=document.getElementById(`player${i}`).value.trim()||`Player ${i}`;
      players.push({name,pos:0,color:playerColors[i-1],finished:false});
    }
    finishedPlayers=[]; currentPlayer=0;

    homepage.style.display='none';
    gamePage.style.display='block';

    updateScoreboard();
    updateTurnInfo();
    if(boardLoaded){ fitCanvas(); drawAll(); }
  });

  function fitCanvas() {
    const rect = gameArea.getBoundingClientRect();
    canvas.width = rect.width - 0;
    canvas.height = rect.width - 0;
    cellSize = canvas.width / gridSize;
    if(boardLoaded) ctx.drawImage(boardImage, 0, 0, canvas.width, canvas.height);
  }

  window.addEventListener('resize', ()=>{ if(gamePage.style.display!=='none'){ fitCanvas(); drawAll(); } });

  function cellToXY(pos){
    const PNG_X_OFFSET = 1;
    const PNG_Y_OFFSET = -2;
    if(pos<=0) return {x:cellSize/2+PNG_X_OFFSET, y:canvas.height-cellSize/2+PNG_Y_OFFSET};

    const idx = Math.min(pos-1,99);
    const rowFromBottom = Math.floor(idx / gridSize);
    const row = gridSize-1-rowFromBottom;
    const colInRow = idx % gridSize;
    const reversed = rowFromBottom % 2 ===1;
    const col = reversed ? gridSize-1-colInRow : colInRow;

    return {x: col*cellSize+cellSize/2+PNG_X_OFFSET, y: row*cellSize+cellSize/2+PNG_Y_OFFSET};
  }

  function drawAll(){
    ctx.clearRect(0,0,canvas.width,canvas.height);
    ctx.drawImage(boardImage, 0,0,canvas.width,canvas.height);
    players.forEach((p,i)=>{
      const {x,y}=cellToXY(p.pos);
      drawToken(x,y,p.color,i+1,p.finished);
    });
  }

  function drawToken(x,y,color,num,finished){
    const r = canvas.width*0.03;
    ctx.save(); ctx.globalAlpha=finished?0.5:1;
    ctx.beginPath(); ctx.arc(x,y,r,0,Math.PI*2); ctx.fillStyle=color; ctx.fill();
    ctx.lineWidth=2; ctx.strokeStyle='#fff'; ctx.stroke();
    ctx.fillStyle='#fff'; ctx.font=`${r}px sans-serif`; ctx.textAlign='center'; ctx.textBaseline='middle';
    ctx.fillText(num,x,y+1); ctx.restore();
  }

  // --- Dice Display ---
  function showDiceFace(roll) {
    diceDisplay.innerHTML = '';
    const dotMap = {
      1: [[1,1]],
      2: [[0,0],[2,2]],
      3: [[0,0],[1,1],[2,2]],
      4: [[0,0],[0,2],[2,0],[2,2]],
      5: [[0,0],[0,2],[1,1],[2,0],[2,2]],
      6: [[0,0],[0,1],[0,2],[2,0],[2,1],[2,2]]
    };
    dotMap[roll].forEach(([r,c])=>{
      const dot = document.createElement('div');
      dot.className = 'dice-dot';
      dot.style.gridRowStart = r+1;
      dot.style.gridColumnStart = c+1;
      diceDisplay.appendChild(dot);
    });
  }

  // --- Roll Dice with 3D-like animation ---
  rollBtn.addEventListener('click', async ()=>{
    if(rolling) return; 
    rolling = true;

    const player = players[currentPlayer];
    if(player.finished){ nextPlayer(); rolling=false; return; }

    // Dice 3D jump animation
    diceDisplay.style.transition = 'transform 0.1s';
    for(let i=0;i<12;i++){
      const tempRoll = Math.floor(Math.random()*6)+1;
      showDiceFace(tempRoll);
      const xShift = (Math.random()-0.5)*10; // slight horizontal
      const yShift = -Math.random()*15;       // upward jump
      const rotate = (Math.random()-0.5)*30;  // rotate
      diceDisplay.style.transform = `translate(${xShift}px, ${yShift}px) rotate(${rotate}deg)`;
      await sleep(80);
    }

    // Reset transform
    diceDisplay.style.transition = 'transform 0.2s ease-out';
    diceDisplay.style.transform = 'translate(0,0) rotate(0deg)';

    // Final roll
    const roll = Math.floor(Math.random()*6)+1;
    showDiceFace(roll);

    await movePlayerBySteps(currentPlayer, roll);

    if(snakesAndLadders[player.pos]){
      const dest=snakesAndLadders[player.pos];
      await sleep(200);
      await animateJump(currentPlayer, dest);
      player.pos = dest;
      drawAll();
      updateScoreboard();
    }

    if(player.pos>=100 && !player.finished){
      player.pos=100;
      player.finished=true;
      finishedPlayers.push(player);
      drawAll();
      updateScoreboard();
      if(finishedPlayers.length===players.length){ 
          await sleep(400); 
          showRankingModal(); 
          rolling=false; 
          return; 
      }
    }

    nextPlayer(); 
    rolling=false;
  });

  async function movePlayerBySteps(i,steps){
    const p=players[i]; const target=Math.min(p.pos+steps,100);
    for(let pos=p.pos+1; pos<=target; pos++){ p.pos=pos; drawAll(); updateScoreboard(); await sleep(200); }
  }

  async function animateJump(i,dest){
    const p=players[i]; const start=p.pos; const steps=12;
    for(let j=1;j<=steps;j++){
      const t=j/steps;
      const {x:sx,y:sy}=cellToXY(start); const {x:dx,y:dy}=cellToXY(dest);
      const ix=sx+(dx-sx)*t; const iy=sy+(dy-sy)*t;
      ctx.clearRect(0,0,canvas.width,canvas.height);
      ctx.drawImage(boardImage,0,0,canvas.width,canvas.height);
      players.forEach((pl,idx)=>{ if(idx!==i){ const {x,y}=cellToXY(pl.pos); drawToken(x,y,pl.color,idx+1,pl.finished);}});
      drawToken(ix,iy,p.color,i+1,p.finished); await sleep(40);
    }
    p.pos=dest; drawAll();
  }

  function nextPlayer(){ do{ currentPlayer=(currentPlayer+1)%players.length; } while(players[currentPlayer].finished); updateTurnInfo(); updateScoreboard(); }
  function updateTurnInfo(){ turnInfo.textContent=`Turn: ${players[currentPlayer].name}`; }
  function updateScoreboard(){
    scoreboardDiv.innerHTML=''; 
    players.forEach((p,idx)=>{
        const row=document.createElement('div'); row.className='player-row';
        const dot=document.createElement('span'); dot.className='token-dot'; dot.style.background=p.color;
        const name=document.createElement('span'); name.textContent=p.name;
        const right=document.createElement('div'); 
        right.textContent = p.finished ? '✅ Finished' : ''; // hide Pos:
        row.append(dot, name, right); 
        if(idx===currentPlayer) row.style.background='rgba(0,0,255,0.05)';
        scoreboardDiv.appendChild(row);
    });
  }

  function showRankingModal(){
    const content=document.getElementById('modalContent'); let html='<ol>';
    finishedPlayers.forEach((p,i)=>{
      const medals=['🥇','🥈','🥉','🏅'];
      html+=`<li><span class="rank-medal">${medals[i]||'🏅'}</span>
      <span class="token-dot" style="background:${p.color};"></span>
      <span class="player-name" style="color:${p.color};">${p.name}</span></li>`;
    });
    html+='</ol>'; content.innerHTML=html; modal.style.display='flex';
  }

  document.getElementById('restartBtn').addEventListener('click', ()=>{
    players.forEach(p=>{p.pos=0;p.finished=false;});
    finishedPlayers=[]; currentPlayer=0;
    drawAll(); updateScoreboard(); updateTurnInfo(); modal.style.display='none';
  });

  const homeBtn = document.getElementById('homeBtn');
  homeBtn.addEventListener('click', ()=>{
    gamePage.style.display='none'; homepage.style.display='block';
    diceDisplay.innerHTML=''; turnInfo.textContent='';
  });

  numPlayersSelect.dispatchEvent(new Event('change'));
})();
