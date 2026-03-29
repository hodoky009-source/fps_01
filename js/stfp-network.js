/**
 * Network Client for WGS Multiplayer FPS
 * Handles WebSocket communication with server
 */

if (typeof window !== 'undefined') {
    var stfp_network = stfp_network || {};
}

stfp_network.client = {
    ws: null,
    playerId: null,
    playerNumber: null,
    roomId: null,
    connected: false,
    gameStarted: false,
    
    /**
     * Connect to WebSocket server
     */
    connect: function(url, onReady) {
        "use strict";
        
        console.log("🔌 Connecting to server: " + url);
        
        this.ws = new WebSocket(url);
        this.onReady = onReady;
        
        this.ws.onopen = ge.bind(function() {
            console.log("✅ Connected to server");
            this.connected = true;
        }, this);
        
        this.ws.onmessage = ge.bind(function(event) {
            try {
                var data = JSON.parse(event.data);
                this.handleMessage(data);
            } catch (e) {
                console.error("❌ Message parse error:", e);
            }
        }, this);
        
        this.ws.onclose = ge.bind(function() {
            console.log("❌ Disconnected from server");
            this.connected = false;
        }, this);
        
        this.ws.onerror = ge.bind(function(error) {
            console.error("❌ WebSocket error:", error);
        }, this);
    },
    
    /**
     * Handle incoming messages from server
     */
    handleMessage: function(data) {
        "use strict";
        
        switch (data.type) {
            case 'WELCOME':
                this.playerId = data.playerId;
                this.playerNumber = data.playerNumber;
                this.roomId = data.roomId;
                console.log("👤 You are Player " + this.playerNumber + " in Room " + this.roomId);
                break;
                
            case 'GAME_START':
                this.gameStarted = true;
                console.log("▶️  Game started!");
                if (this.onReady) {
                    this.onReady(data);
                }
                break;
                
            case 'STATE_UPDATE':
                stfp.opponentState = data.opponent;
                console.log("📡 Opponent position: x=" + data.opponent.x.toFixed(1) + " y=" + data.opponent.y.toFixed(1) + " rot=" + data.opponent.rot.toFixed(2));
                // Update opponent sprite position with interpolation and rotation
                if (stfp.opponentSprite && stfp.opponentSprite._state) {
                    stfp.opponentSprite.updateTarget(data.opponent.x, data.opponent.y, data.opponent.rot);
                }
                break;
                
            case 'HIT':
                console.log("💥 You hit opponent! Their health: " + data.health);
                if (stfp && stfp.onOpponentHit) {
                    stfp.onOpponentHit(data);
                }
                break;
                
            case 'PLAYER_DIED':
                console.log("💀 Opponent died!");
                if (stfp && stfp.onOpponentDied) {
                    stfp.onOpponentDied(data);
                }
                break;
                
            case 'PLAYER_RESPAWNED':
                console.log("👻 Opponent respawned!");
                if (stfp && stfp.onOpponentRespawned) {
                    stfp.onOpponentRespawned(data);
                }
                break;
                
            case 'PONG':
                // Latency measurement
                break;
                
            case 'ERROR':
                console.error("❌ Server error: " + data.message);
                break;
        }
    },
    
    /**
     * Send player movement to server
     */
    sendMove: function(speed, rot, strafe) {
        "use strict";
        if (!this.connected) return;
        
        this.send({
            type: 'MOVE',
            speed: speed || 0,
            rot: rot || 0,        // Mouse look rotation
            strafe: strafe || 0
        });
    },
    
    /**
     * Send shot to server
     */
    sendShot: function() {
        "use strict";
        if (!this.connected) return;
        
        this.send({
            type: 'SHOOT'
        });
    },
    
    /**
     * Generic send
     */
    send: function(data) {
        "use strict";
        if (!this.connected || !this.ws) return;
        
        try {
            this.ws.send(JSON.stringify(data));
        } catch (e) {
            console.error("❌ Send error:", e);
        }
    },
    
    /**
     * Disconnect
     */
    disconnect: function() {
        "use strict";
        if (this.ws) {
            this.ws.close();
        }
    }
};

/**
 * Page visibility detection - instantly update opponent when tab becomes visible
 * This prevents showing old interpolated movement when switching tabs
 */
if (typeof document !== 'undefined') {
    document.addEventListener('visibilitychange', function() {
        if (!document.hidden && stfp && stfp.opponentSprite && stfp.opponentState) {
            // Page just became visible - immediately jump to current opponent position
            console.log("📍 Page visible - updating opponent to current position");
            var opponent = stfp.opponentState;
            // Update position directly without interpolation
            stfp.opponentSprite._state.x = opponent.x;
            stfp.opponentSprite._state.y = opponent.y;
            stfp.opponentSprite._state.rot = opponent.rot || 0;
            stfp.opponentSprite._targetX = opponent.x;
            stfp.opponentSprite._targetY = opponent.y;
            stfp.opponentSprite._targetRot = opponent.rot || 0;
            stfp.opponentSprite._interpolationTime = stfp.opponentSprite._interpolationDuration; // Skip interpolation
        }
    });
}
