/*jslint nomen: true, vars: true */
/*jshint scripturl: true, -W079 */
/*global yad: true, window: true, alert: true, jQuery: true, $: true*/

// This script is part of STFP Multiplayer
// Multiplayer version of the main game logic

if (stfp === undefined) {
    var stfp = {};
}

stfp.SCREEN_ID     = "screen";
stfp.MINIMAP_ID    = "minimap";
stfp.DEBUG_ID      = "debug";
stfp.SCREEN_WIDTH  = 740;
stfp.SCREEN_HEIGHT = 780;
stfp.DEBUG         = false;

// Game state
stfp.opponentState = null;
stfp.localPlayer = null;
stfp.controller = null;
stfp.currentMap = null;

// Statistics
stfp.stats = {
    kills: 0,
    deaths: 0,
    start_time: undefined
};

stfp.main = {

    init : function () {
        "use strict"

        if (stfp.main._screenInit === undefined) {
            var screen = ge.$(stfp.SCREEN_ID),
                height = window.innerHeight - 20;
            screen.width  = stfp.SCREEN_WIDTH;
            screen.height = stfp.SCREEN_HEIGHT;
            screen.style.width  = (height * 4 / 3) + "px";
            screen.style.height = height + "px";
            stfp.main._screenInit = true;
        }

        stfp.main.showIntro();
    },

    showIntro : function () {
        "use strict"

        var ctx  = stfp.main._showText("WGS - 2 Player FPS", "lightblue", true, "black", 50),
            text = "Connecting to server ...",
            tw = ctx.measureText(text).width;

        ge.$(stfp.DEBUG_ID).innerHTML = "";
        ge.$(stfp.SCREEN_ID).innerHTML = "";
        ge.$(stfp.MINIMAP_ID).innerHTML = "";

        ctx.fillText(text, stfp.SCREEN_WIDTH / 2 - tw / 2, stfp.SCREEN_HEIGHT - 50);

        // Join game via REST API
        stfp_network.client.join(stfp.main.onGameStart);
    },

    onGameStart : function (gameData) {
        "use strict"

        var ctx  = stfp.main._showText("🐼 PANDA HUNT 🐼", "lightgreen", true, "black", 50),
            text = "First to kill 5 pandas wins!",
            text2 = "Press space to start ...";

        ctx.fillText(text, stfp.SCREEN_WIDTH / 2 - ctx.measureText(text).width / 2, stfp.SCREEN_HEIGHT / 2);
        ctx.font = "bold 18px Arial";
        ctx.fillText(text2, stfp.SCREEN_WIDTH / 2 - ctx.measureText(text2).width / 2, stfp.SCREEN_HEIGHT - 50);

        document.onkeydown = ge.bind(function (e) {
            e = e || window.event;
            if (e.keyCode === 32) {
                document.onkeydown = null;
                stfp.main.initEngine(gameData);
            }
        });
    },

    initEngine : function (gameData) {
        "use strict"

        ge.$(stfp.DEBUG_ID).innerHTML = "";
        ge.$(stfp.SCREEN_ID).innerHTML = "";
        ge.$(stfp.MINIMAP_ID).innerHTML = "";

        stfp.stats.start_time = new Date().getTime();

        stfp.localPlayer = new stfp.MultiplayerPlayer();
        stfp.gameActive = true; // Track if game is still active

        var height = window.innerHeight - 20,
            controller = new ge.MainController(stfp.SCREEN_ID, stfp.MINIMAP_ID, {
                screenWidth         : stfp.SCREEN_WIDTH,
                screenHeight        : stfp.SCREEN_HEIGHT,
                screenElementWidth  : height * 4 / 3,
                screenElementHeight : height,
                wallTextureAtlas    : "img/walls.png",
                wallTextureMapping  : {
                    "2" : [0, 64],
                    "3" : [0, 128],
                    "4" : [0, 192],
                    "5" : [64, 0],
                    "6" : [64, 128],
                    "7" : [64, 192],
                    "8" : [128, 128],
                    "9" : [128, 192],                    
                    "10" : [128, 0],
                    "11" : [192, 0],
                    "12" : [128, 64],
                    "13" : [192, 64],
                    "14" : [192, 192]
                },
                ceilingSolidColor     : "#223322",
                floorSolidColor       : "#AAAAAA",
                drawHandler           : ge.bind(stfp.localPlayer.draw, stfp.localPlayer),
                eventHandler          : stfp.localPlayer
            }, stfp.DEBUG ? stfp.DEBUG_ID : undefined);

        stfp.localPlayer._controller = controller;
        stfp.main.controller = controller;

        // Get map from server
        stfp.currentMap = gameData.map;

        // Find opponent in game data
        var myNumber = stfp_network.client.playerNumber;
        var opponentData = gameData.players.find(function(p) { return p.playerNumber !== myNumber; });
        
        // Add opponent as a guard sprite
        if (opponentData) {
            stfp.opponentSprite = new stfp.OpponentGuard("opponent", opponentData.x, opponentData.y, controller);
        }
        
        // Initialize pandas
        if (gameData.pandas && gameData.pandas.length > 0) {
            stfp.initPandas(gameData.pandas, controller);
            console.log("🐼 Initialized " + gameData.pandas.length + " pandas!");
        }

        stfp.stats = {
            kills: 0,
            deaths: 0,
            pandaKills: 0,
            start_time: stfp.stats.start_time
        };

        var myData = gameData.players.find(function(p) { return p.playerNumber === myNumber; });
        controller.start(stfp.currentMap, {
            x : myData ? myData.x : (myNumber === 1 ? 3 : 25),
            y : myData ? myData.y : (myNumber === 1 ? 3 : 10)
        });
    },

    _showText : function (text, background, solid, foreground, yPos) {
        "use strict"
        var screen = ge.$(stfp.SCREEN_ID),
            ctx    = screen.getContext("2d"),
            tw, y;

        if (solid !== true) {
            ctx.globalAlpha=0.7;
        }
        ctx.fillStyle=background;
        ctx.fillRect(0, 0, stfp.SCREEN_WIDTH, stfp.SCREEN_HEIGHT);
        ctx.globalAlpha=1;

        ctx.fillStyle = foreground === undefined ? "white" : foreground;
        ctx.font = "bold 24px Arial";
        tw = ctx.measureText(text).width;
        y = yPos === undefined ? stfp.SCREEN_HEIGHT / 2 - 12 : yPos;
        ctx.fillText(text, stfp.SCREEN_WIDTH / 2 - tw / 2, y);

        return ctx;
    },

    showGameOver : function (isWinner) {
        "use strict"

        // Generate random gameId
        var gameId = Math.random().toString(36).substr(2, 9);
        var playerId = stfp_network.client.playerId;

        // Determine result text and color
        var resultText = isWinner ? "🏆 YOU WIN! 🏆" : "💀 GAME OVER 💀";
        var resultColor = isWinner ? "lightgreen" : "lightcoral";

        // Show result message
        var ctx = stfp.main._showText(resultText, resultColor, true, "black", stfp.SCREEN_HEIGHT / 2 - 40);

        // Show stats
        ctx.fillStyle = "white";
        ctx.font = "18px Arial";
        ctx.fillText("Kills: " + stfp.stats.kills + "  Deaths: " + stfp.stats.deaths, 
                     stfp.SCREEN_WIDTH / 2 - 80, stfp.SCREEN_HEIGHT / 2 + 40);

        // Show redirect message
        var msg = isWinner ? "Redirecting to Winner Page..." : "Redirecting...";
        ctx.font = "14px Arial";
        ctx.fillText(msg, stfp.SCREEN_WIDTH / 2 - 100, stfp.SCREEN_HEIGHT / 2 + 80);

        // Build redirect URL
        var baseUrl = isWinner ? "winner.html" : "game-over.html";
        var redirectUrl = baseUrl + "?playerId=" + playerId + "&gameId=" + gameId;

        console.log("🎮 Game Over - Winner: " + (isWinner ? "YES" : "NO"));
        console.log("🔗 Redirecting to: " + redirectUrl);

        // Redirect after 2 seconds
        setTimeout(function() {
            window.location.href = redirectUrl;
        }, 2000);
    }
};


/**
 * Multiplayer Player Class
 * Extends from default player but sends movement to server
 */
stfp.MultiplayerPlayer = ge.Class.create(ge.default_eventHandler, {

    init : function () {
        "use strict"
        
        this._gunSprite = new Image();
        this._gunSprite.src = "img/gun.png";

        this._gunSound1 = new Audio();
        this._gunSound1.src = "snd/shot.ogg";
        this._gunSound2 = new Audio();
        this._gunSound2.src = "snd/shot.ogg";

        this._animationOffset = 0;
        this._screenMiddle = stfp.SCREEN_WIDTH / 2;
        this._killZoneStart = this._screenMiddle - 25;
        this._killZoneEnd = this._screenMiddle + 25;

        this.health = 100;
        this.onkeydown = ge.bind(this.onkeydown, this);
        this.onkeyup = ge.bind(this.onkeyup, this);
        this._lastSpeed = 0;
        this._lastDir = 0;
        this._lastStrafe = 0;
        this._networkUpdateInterval = setInterval(ge.bind(this.sendNetworkUpdate, this), 16); // 60Hz updates
        
        // Mouse look setup
        this._mouseActive = false;
        this._lastMouseX = 0;
        this._lastMouseY = 0;
        this._mouseSensitivity = 0.005;
        
        document.onmousemove = ge.bind(this.onMouseMove, this);
        document.onmouseenter = ge.bind(function() { this._mouseActive = true; }, this);
        document.onmouseleave = ge.bind(function() { this._mouseActive = false; }, this);
    },
    
    onMouseMove : function(e) {
        "use strict"
        if (!this._mouseActive || !this._controller) return;
        
        var deltaX = e.movementX || e.mozMovementX || 0;
        var player = this._controller._state.player;
        
        // Rotate based on mouse movement
        player.rot += deltaX * this._mouseSensitivity;
        player.rot = ((player.rot % (Math.PI * 2)) + (Math.PI * 2)) % (Math.PI * 2);
    },
    
    sendNetworkUpdate : function() {
        "use strict"
        if (this._controller && this._controller._state) {
            var player = this._controller._state.player;
            var speed = player.speed || 0;
            var strafe = player.strafe || 0;
            var rot = player.rot || 0;
            
            // Debug log every 5th update (reduces spam)
            if (this._updateCount === undefined) this._updateCount = 0;
            this._updateCount++;
            if (this._updateCount % 5 === 0) {
                console.log("📤 Sending: speed=" + speed.toFixed(2) + " strafe=" + strafe.toFixed(2) + " rot=" + rot.toFixed(2));
            }
            
            // Always send rotation to server (mouse look)
            stfp_network.client.sendMove(speed, rot, strafe);
        }
    },

    draw : function (ctx, state, sprites) {
        "use strict"
        
        // Opponent interpolation is now updated independently via setInterval
        // so it works even when tab is not focused

        // Draw health
        if (this.health > 75) { ctx.fillStyle = "green"; }
        else if (this.health > 40) { ctx.fillStyle = "yellow"; }
        else { ctx.fillStyle = "red"; }
        ctx.font = "bold 24px Arial";
        ctx.fillText("\u2764 " + this.health, stfp.SCREEN_WIDTH - 75, 25);

        // Draw panda kills (game objective)
        ctx.fillStyle = "white";
        ctx.font = "bold 16px Arial";
        ctx.fillText("🐼 Pandas: " + (stfp.stats.pandaKills || 0) + " / 5", 10, 25);

        // Draw the gun
        ctx.drawImage(this._gunSprite,
                      this._animationOffset, 0,
                      stfp.AnimatedSprite.FRAME_WIDTH, 64,
                      stfp.MultiplayerPlayer.GUN_POS_X,
                      stfp.MultiplayerPlayer.GUN_POS_Y,
                      stfp.AnimatedSprite.FRAME_WIDTH * stfp.MultiplayerPlayer.GUN_SCALE,
                      64 * stfp.MultiplayerPlayer.GUN_SCALE);

        // Handle hit feedback
        if (this._ouch !== undefined) {
            ctx.globalAlpha=0.2;
            ctx.fillStyle="red";
            ctx.fillRect(0, 0, stfp.SCREEN_WIDTH, stfp.SCREEN_HEIGHT);
            ctx.globalAlpha=1;
            this._ouch = this._ouch === 0 ? undefined : this._ouch - 1;
        }

        // Hit detection with opponent - simplified
        if (this._firing && sprites.length > 0) {
            var sprite = sprites[sprites.length - 1]; // Usually last sprite is closest
            if (sprite && sprite.id === "opponent") {
                // Check if opponent is in crosshair area (within 50 pixels of center)
                if (sprite.hitList && sprite.hitList.length > 0) {
                    var x1 = sprite.hitList[0][2];
                    var x2 = x1 + sprite.hitList[0][3];
                    var spriteCenter = (x1 + x2) / 2;
                    
                    // If sprite center is close to screen center (within 100 pixels)
                    if (Math.abs(spriteCenter - this._screenMiddle) < 100) {
                        stfp_network.client.sendShot();
                        this._firing = false;
                    }
                }
            }
        }

        // Check if player is dead - trigger game over
        if (stfp.gameActive && this.health <= 0) {
            stfp.gameActive = false;
            stfp.main.showGameOver(false); // false = player lost
        }

        // Check if opponent is dead - player won
        if (stfp.gameActive && stfp.opponentSprite && stfp.opponentSprite._state && 
            !stfp.opponentSprite._state.alive && stfp.opponentSprite._state.health <= 0) {
            stfp.gameActive = false;
            stfp.main.showGameOver(true); // true = player won
        }
    },

    fire : function (state) {
        "use strict"

        if (this._fireInProgress === true) {
            return;
        }
        this._fireInProgress = true;

        var fireLoop = ge.bind(function () {
            this._animationOffset += stfp.AnimatedSprite.FRAME_WIDTH;

            if (this._animationOffset > 64 && this._animationOffset < 192) {
                if (this._firing === undefined) {
                    this._firing = true;
                }
            } else {
                this._firing = undefined;
            }

            if (this._animationOffset <= 320) {
                window.setTimeout(fireLoop, 80);
            } else {
                this._animationOffset = 0;
                window.setTimeout(ge.bind(function () {
                    this._animationOffset = 0;
                    this._fireInProgress = undefined;
                }, this), 80);
            }
        }, this);

        if (this._gunSound1.paused) {
            if (window.chrome) this._gunSound1.load()
            this._gunSound1.play();
        } else {
            if (window.chrome) this._gunSound2.load()
            this._gunSound2.play();
        }

        fireLoop();
    },

    onkeydown : function (state, e) {
        "use strict"

        e = e || window.event;
        switch (e.keyCode) {
            case 32: // Space
            case 89: // y
            case 90: // z
                this.fire(state);
            break;
        }

        this._super(state, e);
    },
    
    onkeyup : function (state, e) {
        "use strict"
        this._super(state, e);
    }
});
stfp.MultiplayerPlayer.GUN_SCALE = 4;
stfp.MultiplayerPlayer.GUN_POS_X = Math.floor(stfp.SCREEN_WIDTH * 0.6);
stfp.MultiplayerPlayer.GUN_POS_Y = stfp.SCREEN_HEIGHT - 64 * stfp.MultiplayerPlayer.GUN_SCALE;

/**
 * Opponent Guard - Renders the other player as a guard sprite
 */
stfp.OpponentGuard = ge.Class.create(stfp.AnimatedSprite, {

    init : function(id, x, y, controller) {
        "use strict"

        this._controller = controller;
        this._state = {
            id              : id,
            x               : x,
            y               : y,
            spriteAtlas     : "img/guard.png",
            isMoving        : false,
            drawOnMinimap   : true,
            minimapColor    : "red",
            spriteScaleX    : 1,
            spriteScaleY    : 1,
            spriteOffsetX   : 0,
            spriteOffsetY   : 0,
            spriteWidth     : 64,
            spriteHeight    : 64,
            speed           : 0,
            health          : 100,
            alive           : true
        };
        
        // Interpolation tracking
        this._lastX = x;
        this._lastY = y;
        this._targetX = x;
        this._targetY = y;
        this._lastRot = 0;
        this._targetRot = 0;
        this._interpolationTime = 0;
        this._interpolationDuration = 16; // ms to interpolate over (match 60Hz)
        
        controller.addSprite(this._state);

        // Keep idle frame (no animation)
        this._state.spriteOffsetX = 0;
    },
    
    updateTarget : function(targetX, targetY, targetRot) {
        "use strict"
        this._lastX = this._state.x;
        this._lastY = this._state.y;
        this._lastRot = this._state.rot || 0;
        this._targetX = targetX;
        this._targetY = targetY;
        this._targetRot = targetRot || 0;
        this._interpolationTime = 0;
    },
    
    updateInterpolation : function() {
        "use strict"
        // With AJAX polling, position is updated directly - no interpolation needed
    }
});

// Network event handlers
stfp.onOpponentHit = function(data) {
    "use strict"
    if (stfp.opponentSprite && stfp.opponentSprite._state) {
        stfp.opponentSprite._state.health = data.health;
        
        if (data.health <= 0) {
            stfp.stats.deaths++;
        }
    }
};

stfp.onOpponentDied = function(data) {
    "use strict"
    console.log("You were killed!");
    if (stfp.localPlayer) {
        stfp.localPlayer._ouch = 10;
    }
};

stfp.onOpponentRespawned = function(data) {
    "use strict"
    console.log("👻 Opponent respawned at (" + data.x.toFixed(1) + ", " + data.y.toFixed(1) + ")");
    if (stfp.opponentSprite && stfp.opponentSprite._state) {
        stfp.opponentSprite.updateTarget(data.x, data.y, 0);
        stfp.opponentSprite._state.health = 100;
        stfp.opponentSprite._state.alive = true;
    }
};

/**
 * Panda Sprite - Neutral target to hunt or kill
 */
stfp.Panda = ge.Class.create(stfp.AnimatedSprite, {

    init : function(id, x, y, controller) {
        "use strict"

        this._controller = controller;
        this._state = {
            id              : id,
            x               : x,
            y               : y,
            spriteAtlas     : "img/panda.png",
            isMoving        : false,
            drawOnMinimap   : true,
            minimapColor    : "black",
            spriteScaleX    : 1,
            spriteScaleY    : 1,
            spriteOffsetX   : 0,
            spriteOffsetY   : 0,
            spriteWidth     : 64,
            spriteHeight    : 64,
            speed           : 0,
            health          : 10,
            alive           : true
        };
        
        controller.addSprite(this._state);
        
        // Keep idle frame
        this._state.spriteOffsetX = 0;
    }
});

// Panda management
stfp.pandas = {};

stfp.initPandas = function(pandaList, controller) {
    "use strict"
    stfp.pandas = {};
    
    if (!pandaList || pandaList.length === 0) {
        console.log("No pandas to initialize");
        return;
    }
    
    pandaList.forEach(function(panda) {
        stfp.pandas[panda.id] = new stfp.Panda(panda.id, panda.x, panda.y, controller);
        console.log("🐼 Created panda at (" + panda.x + ", " + panda.y + ")");
    });
};

stfp.updatePandas = function(pandaList) {
    "use strict"
    
    if (!pandaList) return;
    
    pandaList.forEach(function(panda) {
        if (stfp.pandas[panda.id]) {
            const sprite = stfp.pandas[panda.id];
            
            // Update position and state
            sprite._state.x = panda.x;
            sprite._state.y = panda.y;
            sprite._state.health = panda.health;
            sprite._state.alive = panda.alive;
            
            // If health is low, make it red
            if (panda.health < 5) {
                sprite._state.minimapColor = "red";
            } else {
                sprite._state.minimapColor = "black";
            }
        }
    });
};
