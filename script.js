document.addEventListener('DOMContentLoaded', () => {
    // Game state
    let game = new Chess();
    let selectedSquare = null;
    let validMoves = [];
    let lastMove = null;

    // DOM Elements
    const boardEl = document.getElementById('chessboard');
    const statusWhite = document.querySelector('.white-panel .status');
    const statusBlack = document.querySelector('.black-panel .status');
    const panelWhite = document.querySelector('.white-panel');
    const panelBlack = document.querySelector('.black-panel');
    const capturedWhite = document.getElementById('captured-by-white');
    const capturedBlack = document.getElementById('captured-by-black');
    const modal = document.getElementById('game-over-modal');
    const modalTitle = document.getElementById('game-over-title');
    const modalMessage = document.getElementById('game-over-message');
    const restartBtn = document.getElementById('restart-btn');

    // Piece assets (Lichess cburnett style)
    const getPieceUrl = (color, type) => {
        const pieceName = color + type.toUpperCase();
        return `https://raw.githubusercontent.com/lichess-org/lila/master/public/piece/cburnett/${pieceName}.svg`;
    };

    // Initialize board
    function initBoard() {
        boardEl.innerHTML = '';
        const files = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];
        
        for (let i = 0; i < 64; i++) {
            const rankIndex = 8 - Math.floor(i / 8);
            const fileIndex = i % 8;
            const squareId = files[fileIndex] + rankIndex;
            
            const square = document.createElement('div');
            square.className = `square ${(rankIndex + fileIndex) % 2 === 1 ? 'light' : 'dark'}`;
            square.dataset.square = squareId;
            
            // Add coordinates for a-file and 1-rank
            if (fileIndex === 0) {
                const rankLabel = document.createElement('span');
                rankLabel.className = 'coord-rank';
                rankLabel.textContent = rankIndex;
                square.appendChild(rankLabel);
            }
            if (rankIndex === 1) {
                const fileLabel = document.createElement('span');
                fileLabel.className = 'coord-file';
                fileLabel.textContent = files[fileIndex];
                square.appendChild(fileLabel);
            }

            square.addEventListener('click', () => handleSquareClick(squareId));
            boardEl.appendChild(square);
        }
        updateBoard();
    }

    // Update board UI based on game state
    function updateBoard() {
        const board = game.board();
        const files = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];
        
        // Clear all pieces and highlights
        document.querySelectorAll('.square').forEach(sq => {
            // Keep labels, remove pieces
            Array.from(sq.childNodes).forEach(child => {
                if (child.classList && child.classList.contains('piece')) {
                    sq.removeChild(child);
                }
            });
            sq.classList.remove('selected', 'valid-move', 'valid-capture', 'last-move', 'in-check');
        });

        // Highlight last move
        if (lastMove) {
            document.querySelector(`[data-square="${lastMove.from}"]`)?.classList.add('last-move');
            document.querySelector(`[data-square="${lastMove.to}"]`)?.classList.add('last-move');
        }

        // Place pieces
        for (let r = 0; r < 8; r++) {
            for (let c = 0; c < 8; c++) {
                const piece = board[r][c];
                if (piece) {
                    const squareId = files[c] + (8 - r);
                    const squareEl = document.querySelector(`[data-square="${squareId}"]`);
                    
                    const img = document.createElement('img');
                    img.src = getPieceUrl(piece.color, piece.type);
                    img.className = 'piece';
                    img.dataset.color = piece.color;
                    
                    squareEl.appendChild(img);

                    // Highlight king if in check
                    if (piece.type === 'k' && piece.color === game.turn() && game.in_check()) {
                        squareEl.classList.add('in-check');
                    }
                }
            }
        }

        // Highlight selected and valid moves
        if (selectedSquare) {
            document.querySelector(`[data-square="${selectedSquare}"]`).classList.add('selected');
            
            validMoves.forEach(move => {
                const sq = document.querySelector(`[data-square="${move.to}"]`);
                if (move.flags.includes('c') || move.flags.includes('e')) {
                    sq.classList.add('valid-capture');
                } else {
                    sq.classList.add('valid-move');
                }
            });
        }

        updateStatus();
    }

    // Handle interactions
    function handleSquareClick(squareId) {
        if (game.game_over()) return;

        const pieceOnSquare = game.get(squareId);
        const isMyTurn = pieceOnSquare && pieceOnSquare.color === game.turn();

        // 1. Select a piece
        if (isMyTurn) {
            // If clicking the already selected piece, deselect
            if (selectedSquare === squareId) {
                selectedSquare = null;
                validMoves = [];
            } else {
                selectedSquare = squareId;
                validMoves = game.moves({ square: squareId, verbose: true });
            }
            updateBoard();
            return;
        }

        // 2. Move a piece
        if (selectedSquare) {
            const move = validMoves.find(m => m.to === squareId);
            if (move) {
                // Auto promote to queen for simplicity
                const moveResult = game.move({
                    from: selectedSquare,
                    to: squareId,
                    promotion: 'q'
                });

                if (moveResult) {
                    lastMove = moveResult;
                    selectedSquare = null;
                    validMoves = [];
                    updateBoard();
                    checkGameOver();
                }
            } else {
                // Clicked elsewhere, deselect
                selectedSquare = null;
                validMoves = [];
                updateBoard();
            }
        }
    }

    function updateStatus() {
        const turn = game.turn();
        
        if (turn === 'w') {
            panelWhite.classList.add('active-turn');
            panelBlack.classList.remove('active-turn');
            statusWhite.textContent = 'Your Turn';
            statusBlack.textContent = 'Waiting...';
        } else {
            panelBlack.classList.add('active-turn');
            panelWhite.classList.remove('active-turn');
            statusBlack.textContent = 'Your Turn';
            statusWhite.textContent = 'Waiting...';
        }

        if (game.in_check()) {
            if (turn === 'w') statusWhite.textContent = 'Check!';
            else statusBlack.textContent = 'Check!';
        }
    }

    function checkGameOver() {
        if (!game.game_over()) return;

        let title = 'Game Over';
        let message = '';

        if (game.in_checkmate()) {
            title = 'Checkmate!';
            message = game.turn() === 'w' ? 'Black wins!' : 'White wins!';
        } else if (game.in_draw()) {
            title = 'Draw';
            if (game.in_stalemate()) message = 'Stalemate';
            else if (game.in_threefold_repetition()) message = 'Threefold Repetition';
            else if (game.insufficient_material()) message = 'Insufficient Material';
            else message = '50-Move Rule';
        }

        modalTitle.textContent = title;
        modalMessage.textContent = message;
        modal.classList.remove('hidden');
    }

    restartBtn.addEventListener('click', () => {
        game.reset();
        selectedSquare = null;
        validMoves = [];
        lastMove = null;
        modal.classList.add('hidden');
        updateBoard();
    });

    // Start game
    initBoard();
});
