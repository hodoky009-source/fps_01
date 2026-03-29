/**
 * Network Client for WGS Multiplayer FPS - AJAX Version
 * Uses HTTP REST instead of WebSocket
 */

if (typeof window !== 'undefined') {
    var stfp_network = stfp_network || {};
}

stfp_network.client = {
    playerId: null,
    playerNumber: null,
    roomId: null,
    gameId: null,
    connected: false,
    gameStarted: false,
    
    /**
     * Initialize game - join the game
     */
    join: function(onReady) {
        "use strict";
        
        var self = this;
        fetch('/api/join', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({})
        })
        .then(res => res.json())
        .then(data => {
            if (data.error) {
                alert("❌ " + data.error);
                console.error("Join failed:", data.error);
                return;
            }
            
            this.playerId = data.playerId;
            this.playerNumber = data.playerNumber;
            this.roomId = data.roomId;
            this.connected = true;
            
            console.log("✅ Connected to game");
            console.log("🎮 You are Player " + this.playerNumber);
            
            // Start polling for opponent state
            this.startPolling();
            
            // Call ready callback
            if (onReady) {
                this.gameStarted = true;
                onReady({
                    type: 'GAME_START',
                    map: data.map,
                    players: data.players
                });
            }
        })
        .catch(err => {
            console.error("❌ Join failed:", err);
            alert("Failed to connect to server");
        });
    },
    
    /**
     * Start polling for opponent state
     */
    startPolling: function() {
        "use strict";
        if (this.pollingInterval) clearInterval(this.pollingInterval);
        
        let pollCount = 0;
        
        // Poll every 16ms (60Hz sync rate)
        this.pollingInterval = setInterval(() => {
            if (!this.playerId) return;
            
            fetch('/api/game-state?playerId=' + this.playerId + '&t=' + Date.now())
                .then(res => res.json())
                .then(data => {
                    if (!data.opponent) {
                        console.log("⚠️  No opponent in game state");
                        return;
                    }
                    
                    const opponent = data.opponent;
                    
                    // If opponent doesn't have a sprite yet, create one
                    if (!stfp.opponentSprite && stfp.main && stfp.main.controller) {
                        console.log("👤 Creating opponent sprite at (" + opponent.x.toFixed(2) + ", " + opponent.y.toFixed(2) + ")");
                        stfp.opponentSprite = new stfp.OpponentGuard(
                            "opponent", 
                            opponent.x, 
                            opponent.y, 
                            stfp.main.controller
                        );
                    }
                    
                    // Update opponent position to EXACT server current position (no prediction)
                    if (stfp.opponentSprite && stfp.opponentSprite._state) {
                        const oldX = stfp.opponentSprite._state.x || 0;
                        const oldY = stfp.opponentSprite._state.y || 0;
                        
                        stfp.opponentSprite._state.x = opponent.x;
                        stfp.opponentSprite._state.y = opponent.y;
                        stfp.opponentSprite._state.rot = opponent.rot || 0;
                        stfp.opponentSprite._state.health = opponent.health;
                        stfp.opponentSprite._state.alive = opponent.alive;
                        
                        // Log every 10th update to avoid spam
                        pollCount++;
                        if (pollCount % 10 === 0) {
                            console.log("📍 Opponent: (" + opponent.x.toFixed(2) + ", " + opponent.y.toFixed(2) + ") " +
                                "Health: " + opponent.health + " Alive: " + opponent.alive);
                        }
                    }
                    
                    // Update pandas
                    if (data.pandas && stfp.updatePandas) {
                        stfp.updatePandas(data.pandas);
                    }
                    
                    // Check for game won condition
                    if (data.gameWon && !stfp.gameWonAlerted) {
                        stfp.gameWonAlerted = true;
                        
                        if (data.gameWon === this.playerNumber) {
                            // I won!
                            console.log("🏆 You won! " + data.winnerKills + " pandas killed!");
                        } else {
                            // I lost!
                            console.log("💔 Opponent won with " + data.winnerKills + " pandas!");
                            if (stfp.gameActive) {
                                stfp.gameActive = false;
                                stfp.main.showGameOver(false); // false = player lost
                            }
                        }
                    }
                })
                .catch(err => {
                    console.error("❌ Poll error:", err);
                });
        }, 16);
    },
    
    /**
     * Send player movement to server
     */
    sendMove: function(speed, rot, strafe) {
        "use strict";
        if (!this.playerId || !this.connected) return;
        
        fetch('/api/move', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                playerId: this.playerId,
                speed: speed,
                rot: rot,
                strafe: strafe
            })
        })
        .catch(err => console.error("Move send error:", err));
    },
    
    /**
     * Send shot to server
     */
    sendShot: function() {
        "use strict";
        if (!this.playerId || !this.connected) return;
        
        fetch('/api/shoot', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                playerId: this.playerId
            })
        })
        .then(res => res.json())
        .then(data => {
            if (data.hit) {
                if (data.targetType === 'panda') {
                    console.log("🐼 You hit a panda! Health: " + data.targetHealth);
                    stfp.stats.pandaKills = data.pandaKills || 0;
                    
                    // Check if player has won
                    if (data.pandaKills >= 5) {
                        console.log("🏆 YOU WIN! " + data.pandaKills + " pandas killed!");
                        stfp.gameActive = false;
                        stfp.gameWonAlerted = true;
                        stfp.main.showGameOver(true);
                    }
                } else {
                    console.log("💥 You hit opponent! Their health: " + data.targetHealth);
                    if (stfp && stfp.localPlayer) {
                        stfp.localPlayer._ouch = 10;
                    }
                }
            }
        })
        .catch(err => console.error("Shot send error:", err));
    },
    
    /**
     * Disconnect
     */
    disconnect: function() {
        "use strict";
        if (this.pollingInterval) clearInterval(this.pollingInterval);
        this.connected = false;
    }
};
