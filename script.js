const gridSize = 5;
const grid = document.getElementById('grid');
const startBtn = document.getElementById('start-btn');
const restartBtn = document.getElementById('restart-btn');
const overlay = document.getElementById('overlay');
const phaseTitle = document.getElementById('phase-title');
const phaseInstruction = document.getElementById('phase-instruction');
const scoreDisplay = document.getElementById('score');
const roundDisplay = document.getElementById('round');
const controls = document.getElementById('controls');

// Settings Inputs
const itemCountInput = document.getElementById('item-count');
const displayTimeInput = document.getElementById('display-time');
const distractorsInput = document.getElementById('distractors');
const displayModeInput = document.getElementById('display-mode');
const roundCountInput = document.getElementById('round-count');

// Value Displays
const itemCountVal = document.getElementById('item-count-val');
const displayTimeVal = document.getElementById('display-time-val');
const roundCountVal = document.getElementById('round-count-val');

const directionMap = {
    'up': 'arrow-up',
    'down': 'arrow-down',
    'left': 'arrow-left',
    'right': 'arrow-right'
};

let cells = [];
let gameState = {
    round: 1,
    score: 0,
    sequence: [],
    phase: 'idle',
    settings: {
        itemCount: 3,
        displayTime: 500, // Def 0.5s
        distractors: false,
        simultaneous: true,
        maxRounds: 10
    },
    foundPositions: new Set(),
    originalDirections: [],
    modifiedDirections: [],
    changedItem: null,
    distractors: []
};

// Initialize Grid
function createGrid() {
    grid.innerHTML = '';
    cells = [];
    for (let i = 0; i < gridSize * gridSize; i++) {
        const cell = document.createElement('div');
        cell.classList.add('cell');
        cell.dataset.index = i;
        cell.addEventListener('click', () => handleCellClick(i));
        grid.appendChild(cell);
        cells.push(cell);
    }
}

// Update Range Displays
function updateDisplays() {
    itemCountVal.innerText = itemCountInput.value;
    displayTimeVal.innerText = displayTimeInput.value;
    roundCountVal.innerText = roundCountInput.value;
}

[itemCountInput, displayTimeInput, roundCountInput].forEach(input => {
    input.addEventListener('input', updateDisplays);
});

// Game Logic
function startGame() {
    // Read Settings
    gameState.settings.itemCount = parseInt(itemCountInput.value);
    gameState.settings.displayTime = parseFloat(displayTimeInput.value) * 1000;
    gameState.settings.distractors = distractorsInput.checked;
    gameState.settings.simultaneous = displayModeInput.checked;
    gameState.settings.maxRounds = parseInt(roundCountInput.value);

    gameState.score = 0;
    gameState.round = 1;

    scoreDisplay.innerText = gameState.score;
    roundDisplay.innerText = gameState.round;

    startBtn.innerText = "Running...";
    startBtn.disabled = true;

    updateUI();
    startRound();
}

async function startRound() {
    if (gameState.round > gameState.settings.maxRounds) {
        handleGameOver(true);
        return;
    }

    gameState.sequence = generateSequence(gameState.settings.itemCount);
    gameState.foundPositions = new Set();

    // Generate Distractors
    gameState.distractors = [];
    if (gameState.settings.distractors) {
        const occupied = new Set(gameState.sequence.map(i => i.pos));
        const available = Array.from({ length: gridSize * gridSize }, (_, i) => i).filter(i => !occupied.has(i));
        const count = Math.min(available.length, Math.floor(Math.random() * 3) + 2);
        for (let k = 0; k < count; k++) {
            const ridx = Math.floor(Math.random() * available.length);
            const pos = available.splice(ridx, 1)[0];
            gameState.distractors.push({
                pos: pos,
                dir: ['up', 'down', 'left', 'right'][Math.floor(Math.random() * 4)]
            });
        }
    }

    // Generate Directions State
    gameState.originalDirections = JSON.parse(JSON.stringify(gameState.sequence));
    gameState.modifiedDirections = JSON.parse(JSON.stringify(gameState.sequence));

    // Pick one to change
    const changeIndex = Math.floor(Math.random() * gameState.modifiedDirections.length);
    const itemToChange = gameState.modifiedDirections[changeIndex];
    const oldDir = itemToChange.dir;

    const dirs = ['up', 'down', 'left', 'right'];
    let newDir;
    do {
        newDir = dirs[Math.floor(Math.random() * 4)];
    } while (newDir === oldDir);

    itemToChange.dir = newDir;
    gameState.changedItem = { pos: itemToChange.pos, newDir: newDir, oldDir: oldDir };

    console.log("Change Target:", gameState.changedItem);

    // Phase 1: Display Positions
    await setPhase('display_positions');
}

function generateSequence(length) {
    const seq = [];
    const availablePositions = Array.from({ length: gridSize * gridSize }, (_, i) => i);

    for (let i = 0; i < length; i++) {
        if (availablePositions.length === 0) break;
        const randomIndex = Math.floor(Math.random() * availablePositions.length);
        const pos = availablePositions.splice(randomIndex, 1)[0];

        seq.push({
            pos: pos,
            dir: ['up', 'down', 'left', 'right'][Math.floor(Math.random() * 4)]
        });
    }
    return seq;
}

async function setPhase(newPhase) {
    gameState.phase = newPhase;
    console.log(`Phase: ${newPhase}`);

    // Reset UI states
    overlay.classList.add('hidden');
    controls.classList.add('hidden'); // Always hidden now

    // Clear grid EXCEPT when recalling directions (so they stay visible)
    if (newPhase !== 'recall_directions' && newPhase !== 'feedback') {
        cells.forEach(c => {
            c.className = 'cell';
            c.innerText = '';
        });
    }

    if (newPhase === 'display_positions') {
        phaseTitle.innerText = "Round " + gameState.round;
        phaseInstruction.innerText = "Remember the positions";
        overlay.classList.remove('hidden');
        await new Promise(r => setTimeout(r, 1500));
        overlay.classList.add('hidden');
        await showPositions();
    } else if (newPhase === 'recall_positions') {
        gameState.foundPositions.clear();
        phaseInstruction.innerText = "Click the positions";
    } else if (newPhase === 'display_directions_1') {
        phaseTitle.innerText = "Part 2";
        phaseInstruction.innerText = "Remember the directions...";
        overlay.classList.remove('hidden');
        await new Promise(r => setTimeout(r, 1500));
        overlay.classList.add('hidden');
        await showDirectionsStep1();
    } else if (newPhase === 'display_directions_2') {
        phaseTitle.innerText = "Part 2";
        phaseInstruction.innerText = "Spot the change!";
        await showDirectionsStep2();
    } else if (newPhase === 'recall_directions') {
        phaseInstruction.innerText = "Click the arrow that changed";
    }
}

async function showPositions() {
    await new Promise(r => setTimeout(r, 500));

    if (gameState.settings.simultaneous) {
        // Show ALL at once
        gameState.sequence.forEach(item => {
            cells[item.pos].classList.add('active-blue');
        });
        // Distractors?
        if (gameState.settings.distractors) {
            gameState.distractors.forEach(item => {
                cells[item.pos].classList.add('active-blue', 'distractor'); // Maybe distinguish visual slightly? Or keep identical?
                // "Yellow arrows or gears included just for distraction" -> User said yellow.
                // active-blue sets the image. distractor adds filter.
            });
        }
        await new Promise(r => setTimeout(r, gameState.settings.displayTime));
        cells.forEach(c => c.classList.remove('active-blue', 'distractor'));
    } else {
        // Sequential
        const totalItems = [...gameState.sequence]; // No distractors in sequential usually? Or maybe randomly inserted?
        // Let's stick to sequence for sequential.
        for (const item of totalItems) {
            cells[item.pos].classList.add('active-blue');
            await new Promise(r => setTimeout(r, gameState.settings.displayTime));
            cells[item.pos].classList.remove('active-blue');
            await new Promise(r => setTimeout(r, 200));
        }
    }

    await new Promise(r => setTimeout(r, 500));
    setPhase('recall_positions');
}

async function showDirectionsStep1() {
    await new Promise(r => setTimeout(r, 500));

    const itemsToShow = [...gameState.originalDirections];
    if (gameState.settings.distractors) {
        // Add distractors to directions too?
        gameState.distractors.forEach(d => itemsToShow.push(d));
    }

    if (gameState.settings.simultaneous) {
        itemsToShow.forEach(item => {
            const cell = cells[item.pos];
            cell.classList.add(directionMap[item.dir]);
            // Check if it's a distractor
            if (gameState.distractors.some(d => d.pos === item.pos)) {
                cell.classList.add('distractor');
            }
        });
        await new Promise(r => setTimeout(r, gameState.settings.displayTime));
        cells.forEach(c => c.classList.remove('arrow-up', 'arrow-down', 'arrow-left', 'arrow-right', 'distractor'));
    } else {
        // Sequential
        for (const item of itemsToShow) {
            const cell = cells[item.pos];
            cell.classList.add(directionMap[item.dir]);
            // No distractor filter in sequential?
            await new Promise(r => setTimeout(r, gameState.settings.displayTime));
            cell.classList.remove('arrow-up', 'arrow-down', 'arrow-left', 'arrow-right');
            await new Promise(r => setTimeout(r, 200));
        }
    }

    await new Promise(r => setTimeout(r, 1000));
    setPhase('display_directions_2');
}

async function showDirectionsStep2() {
    // Show Modified Directions + Distractors
    const itemsToShow = [...gameState.modifiedDirections];
    if (gameState.settings.distractors) {
        gameState.distractors.forEach(d => itemsToShow.push(d));
    }

    itemsToShow.forEach(item => {
        const cell = cells[item.pos];
        cell.classList.add(directionMap[item.dir]);
        if (gameState.distractors.some(d => d.pos === item.pos)) {
            cell.classList.add('distractor');
        }
    });

    setPhase('recall_directions');
}

function handleCellClick(index) {
    if (gameState.phase === 'recall_positions') {
        const isTarget = gameState.sequence.some(item => item.pos === index);
        const isAlreadyFound = gameState.foundPositions.has(index);

        if (isTarget && !isAlreadyFound) {
            const cell = cells[index];
            cell.classList.add('correct');
            gameState.foundPositions.add(index);

            if (gameState.foundPositions.size >= gameState.sequence.length) {
                setTimeout(() => setPhase('display_directions_1'), 500);
            }
        } else if (!isTarget) {
            // Incorrect click in positions phase
            const cell = cells[index];
            cell.classList.add('incorrect');
            // Show Feedback then end round (fail)
            setTimeout(() => endRound(false, 'positions'), 500);
        }
    } else if (gameState.phase === 'recall_directions') {
        if (index === gameState.changedItem.pos) {
            // Correct!
            const cell = cells[index];
            cell.classList.add('correct');
            setTimeout(() => endRound(true), 500);
        } else {
            // Wrong click
            const cell = cells[index];
            cell.classList.add('incorrect');
            setTimeout(() => endRound(false, 'directions'), 500);
        }
    }
}

async function endRound(success, failReason) {
    gameState.phase = 'feedback';

    // Determine Feedback Message
    if (success) {
        phaseTitle.innerText = "Correct!";
        phaseInstruction.innerText = "Good job!";
        gameState.score += 50 * gameState.settings.itemCount;
    } else {
        phaseTitle.innerText = "Incorrect!";
        phaseInstruction.innerText = "Here is the solution...";
    }

    // Show Solution
    // Highlight correct positions or the changed direction
    if (failReason === 'positions') {
        // Show all correct positions in green
        gameState.sequence.forEach(item => {
            const c = cells[item.pos];
            c.classList.add('correct');
            c.classList.add('active-blue'); // Show icon too
        });
    } else if (failReason === 'directions' || success) {
        // Show changed item clearly
        const target = gameState.changedItem;
        const c = cells[target.pos];
        c.classList.remove('incorrect');
        c.classList.add('correct');
        // Ensure direction icon is visible
        c.classList.add(directionMap[target.newDir]);
    }

    overlay.classList.remove('hidden');
    updateUI();

    // Show message briefly
    await new Promise(r => setTimeout(r, 1500));

    // HIDE overlay so user can see the solution on the grid
    overlay.classList.add('hidden');

    // Give time to view solution
    await new Promise(r => setTimeout(r, 2000));

    // Cleanup
    cells.forEach(c => {
        c.className = 'cell';
        c.innerText = '';
    });

    // Next Round
    gameState.round++;
    updateUI();
    startRound();
}

function handleGameOver(completed = false) {
    gameState.phase = 'game_over';
    overlay.classList.remove('hidden');
    phaseTitle.innerText = completed ? "Game Completed!" : "Game Over";
    phaseInstruction.innerText = `Final Score: ${gameState.score}`;
    startBtn.innerText = "START GAME";
    startBtn.disabled = false;
    startBtn.classList.remove('hidden');
    restartBtn.classList.add('hidden');
}

function updateUI() {
    scoreDisplay.innerText = gameState.score;
    roundDisplay.innerText = gameState.round;
}

// Event Listeners
startBtn.addEventListener('click', () => {
    if (gameState.phase === 'game_over' || gameState.phase === 'idle') {
        startGame();
    }
});

// Init
createGrid();
updateDisplays();
