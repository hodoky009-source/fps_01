#!/usr/bin/env node
/**
 * WGS Multiplayer FPS Server - AJAX Version
 * Uses HTTP REST endpoints instead of WebSocket for better sync reliability
 */

const http = require('http');
const fs = require('fs');
const path = require('path');
const url = require('url');
const querystring = require('querystring');

const PORT = process.env.PORT || 8080;

// Game constants
const GAME_CONFIG = {
    MAX_PLAYERS_PER_ROOM: 2,
    PLAYER_SPEED: 0.2,
    INITIAL_HEALTH: 100,
    SHOT_DAMAGE: 10,
    RESPAWN_TIME: 3000,
    NUM_PANDAS: 10,
    PANDA_HEALTH: 10,
    PANDAS_TO_WIN: 5
};

// Panda spawn positions (fixed on the map)
const PANDA_SPAWN_POSITIONS = [
    {x: 5, y: 5},
    {x: 10, y: 5},
    {x: 15, y: 5},
    {x: 5, y: 10},
    {x: 10, y: 10},
    {x: 15, y: 10},
    {x: 5, y: 15},
    {x: 10, y: 15},
    {x: 15, y: 15},
    {x: 8, y: 12}
];

// Room management
const rooms = new Map(); // roomId -> { player1, player2, pandas, lastUpdateTime }
const players = new Map(); // playerId -> { id, playerId, roomId, x, y, rot, health, alive, playerNumber, pandaKills }
const incompleteRooms = []; // Queue of rooms waiting for player 2

/**
 * Generate unique IDs
 */
function generateId() {
    return Math.random().toString(36).substr(2, 9);
}

/**
 * Get map data
 */
function getMapData() {
    return [
        [5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5],
        [5, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 5],
        [5, 0, 0, 1, 0, 0, 0, 0, 1, 1, 1, 1, 1, 1, 1, 1, 1, 0, 0, 1, 2, 1, 2, 1, 0, 0, 3, 0, 0, 0, 0, 5],
        [5, 0, 0, 1, 0, 0, 0, 0, 1, 1, 1, 1, 1, 1, 1, 1, 1, 0, 0, 1, 2, 1, 2, 1, 0, 0, 3, 0, 0, 0, 0, 5],
        [5, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 3, 0, 0, 0, 0, 5],
        [5, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 3, 3, 3, 3, 0, 5],
        [5, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 5],
        [5, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 5],
        [5, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 5],
        [5, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 5],
        [5, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 5],
        [5, 0, 0, 1, 0, 0, 0, 0, 1, 2, 1, 2, 1, 2, 1, 2, 1, 0, 0, 1, 2, 1, 2, 1, 0, 0, 0, 0, 0, 0, 0, 5],
        [5, 0, 0, 1, 0, 0, 0, 0, 1, 2, 1, 2, 1, 2, 1, 2, 1, 0, 0, 1, 2, 1, 2, 1, 0, 0, 0, 0, 0, 0, 0, 5],
        [5, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 5],
        [5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5]
    ];
}

/**
 * Find or create room with optional gameId
 */
/**
 * Initialize pandas for a room
 */
function initializePandas() {
    return PANDA_SPAWN_POSITIONS.slice(0, GAME_CONFIG.NUM_PANDAS).map((pos, index) => ({
        id: 'panda_' + index,
        x: pos.x,
        y: pos.y,
        health: GAME_CONFIG.PANDA_HEALTH,
        alive: true,
        dirX: (Math.random() - 0.5) * 0.2,
        dirY: (Math.random() - 0.5) * 0.2,
        changeDirectionCounter: 0
    }));
}

/**
 * Update panda positions (simple AI - random walk)
 */
function updatePandas(currentMap) {
    const pandas = this.pandas || [];
    
    if (!pandas || pandas.length === 0) return;
    
    pandas.forEach(panda => {
        if (!panda.alive) return;
        
        // Change direction randomly every 30 updates (~500ms at 60Hz)
        panda.changeDirectionCounter++;
        if (panda.changeDirectionCounter > 30) {
            panda.dirX = (Math.random() - 0.5) * 0.5;
            panda.dirY = (Math.random() - 0.5) * 0.5;
            panda.changeDirectionCounter = 0;
        }
        
        // Move panda
        const newX = panda.x + panda.dirX * 0.1;
        const newY = panda.y + panda.dirY * 0.1;
        
        // Keep within bounds (map is roughly 0-31 in both dimensions)
        if (newX > 1 && newX < 30) {
            panda.x = newX;
        } else {
            panda.dirX *= -1; // Bounce off wall
        }
        
        if (newY > 1 && newY < 14) {
            panda.y = newY;
        } else {
            panda.dirY *= -1; // Bounce off wall
        }
    });
}

function findOrCreateRoom() {
    // First check if any incomplete rooms exist
    // We check in reverse order (newest first)
    for (let i = incompleteRooms.length - 1; i >= 0; i--) {
        const roomId = incompleteRooms[i];
        if (rooms.has(roomId)) {
            const room = rooms.get(roomId);
            if (room.player1 && !room.player2) {
                console.log(`[Pairing] Player 2 joining to room ${roomId}`);
                return roomId; // Found a room waiting for player 2
            }
        }
    }

    // No incomplete room found, generate new ID for player 1
    const newRoomId = generateId();
    incompleteRooms.push(newRoomId);
    console.log(`[Pairing] Player 1 creates new room ${newRoomId}`);
    return newRoomId;
}

/**
 * Parse JSON body
 */
function parseBody(req, callback) {
    let body = '';
    req.on('data', chunk => {
        body += chunk.toString();
    });
    req.on('end', () => {
        try {
            callback(JSON.parse(body));
        } catch (e) {
            callback(null);
        }
    });
}

/**
 * Send JSON response
 */
function sendJSON(res, statusCode, data) {
    res.writeHead(statusCode, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify(data));
}

/**
 * Game update loop - update pandas and game state
 */
setInterval(() => {
    const currentMap = getMapData();
    rooms.forEach((room, roomId) => {
        if (room.pandas) {
            // Update all pandas positions
            room.pandas.forEach(panda => {
                if (!panda.alive) return;
                
                // Change direction randomly every 30 updates
                if (!panda.changeDirectionCounter) panda.changeDirectionCounter = 0;
                panda.changeDirectionCounter++;
                if (panda.changeDirectionCounter > 30) {
                    panda.dirX = (Math.random() - 0.5) * 0.5;
                    panda.dirY = (Math.random() - 0.5) * 0.5;
                    panda.changeDirectionCounter = 0;
                }
                
                // Move panda
                const newX = panda.x + panda.dirX * 0.1;
                const newY = panda.y + panda.dirY * 0.1;
                
                // Keep within bounds
                if (newX > 1 && newX < 30) {
                    panda.x = newX;
                } else {
                    panda.dirX *= -1;
                }
                
                if (newY > 1 && newY < 14) {
                    panda.y = newY;
                } else {
                    panda.dirY *= -1;
                }
            });
        }
    });
}, 100); // Update every 100ms

/**
 * Main HTTP server
 */
const server = http.createServer((req, res) => {
    const parsedUrl = url.parse(req.url, true);
    const pathname = parsedUrl.pathname;
    const query = parsedUrl.query;

    // Enable CORS
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

    if (req.method === 'OPTIONS') {
        res.writeHead(200);
        res.end();
        return;
    }

    // === API ENDPOINTS ===

    // POST /api/join - Player joins game
    if (pathname === '/api/join' && req.method === 'POST') {
        parseBody(req, (data) => {
            const roomId = findOrCreateRoom();
            const room = rooms.get(roomId) || { player1: null, player2: null };
            
            const playerId = generateId();
            let playerNumber;
            
            if (!room.player1) {
                playerNumber = 1;
                room.player1 = {
                    id: playerId,
                    x: 3,
                    y: 3,
                    rot: 0,
                    health: GAME_CONFIG.INITIAL_HEALTH,
                    alive: true,
                    kills: 0,
                    deaths: 0,
                    pandaKills: 0,
                    lastUpdate: Date.now()
                };
            } else if (!room.player2) {
                playerNumber = 2;
                room.player2 = {
                    id: playerId,
                    x: 25,
                    y: 10,
                    rot: 0,
                    health: GAME_CONFIG.INITIAL_HEALTH,
                    alive: true,
                    kills: 0,
                    deaths: 0,
                    pandaKills: 0,
                    lastUpdate: Date.now()
                };
                
                // Initialize pandas only when room is full
                if (!room.pandas) {
                    room.pandas = initializePandas();
                    room.lastUpdateTime = Date.now();
                    console.log(`[Game ${roomId}] ✅ ROOM FULL! Player 1 & 2 paired. Initialized ${room.pandas.length} pandas!`);
                    
                    // Remove from incomplete queue since room is now full
                    const idx = incompleteRooms.indexOf(roomId);
                    if (idx > -1) {
                        incompleteRooms.splice(idx, 1);
                    }
                }
            } else {
                // Room is full - reject this player
                console.log(`❌ Room ${roomId} is full! Rejecting player ${playerId}`);
                sendJSON(res, 403, { error: 'Game room is full' });
                return;
            }
            
            rooms.set(roomId, room);
            players.set(playerId, { roomId, playerNumber, gameId: roomId });

            console.log(`[Game ${roomId}] Player ${playerNumber} joined (${playerId}). Total in room: ${(room.player1 ? 1 : 0) + (room.player2 ? 1 : 0)}`);

            sendJSON(res, 200, {
                gameId: roomId,
                playerId,
                playerNumber,
                roomId,
                map: getMapData(),
                pandas: room.pandas || [],
                players: [
                    { playerNumber: 1, x: room.player1.x, y: room.player1.y, health: room.player1.health },
                    room.player2 ? { playerNumber: 2, x: room.player2.x, y: room.player2.y, health: room.player2.health } : null
                ].filter(p => p)
            });
        });
        return;
    }

    // POST /api/move - Update player position
    if (pathname === '/api/move' && req.method === 'POST') {
        parseBody(req, (data) => {
            if (!data || !data.playerId) {
                sendJSON(res, 400, { error: 'Missing playerId' });
                return;
            }

            const playerInfo = players.get(data.playerId);
            if (!playerInfo) {
                sendJSON(res, 404, { error: 'Player not found' });
                return;
            }

            const room = rooms.get(playerInfo.roomId);
            if (!room) {
                sendJSON(res, 404, { error: 'Room not found' });
                return;
            }

            const playerKey = playerInfo.playerNumber === 1 ? 'player1' : 'player2';
            const player = room[playerKey];
            if (!player) {
                sendJSON(res, 404, { error: 'Player state not found' });
                return;
            }

            // Update rotation
            if (data.rot !== undefined) {
                player.rot = data.rot;
            }

            // Update position
            if (data.speed !== undefined) {
                const moveStep = data.speed * GAME_CONFIG.PLAYER_SPEED;
                const strafeStep = (data.strafe || 0) * GAME_CONFIG.PLAYER_SPEED;

                let newX = player.x + Math.cos(player.rot) * moveStep;
                let newY = player.y + Math.sin(player.rot) * moveStep;

                newX -= Math.sin(player.rot) * strafeStep;
                newY += Math.cos(player.rot) * strafeStep;

                // Collision check with map bounds
                const map = getMapData();
                const PLAYER_RADIUS = 0.3;
                const checkX = Math.floor(newX);
                const checkY = Math.floor(newY);

                // Check if new position is valid
                let canMove = false;
                if (checkX > 0 && checkX < map[0].length - 1 &&
                    checkY > 0 && checkY < map.length - 1 &&
                    map[checkY][checkX] === 0) {
                    canMove = true;
                }

                if (canMove) {
                    player.x = newX;
                    player.y = newY;
                } else if (Math.abs(moveStep) > 0.001 || Math.abs(strafeStep) > 0.001) {
                    // Log collision only if player is actually trying to move
                    console.log(`[Room ${playerInfo.roomId}] Player ${playerInfo.playerNumber} blocked: ` +
                        `current (${player.x.toFixed(2)}, ${player.y.toFixed(2)}) ` +
                        `wanted (${newX.toFixed(2)}, ${newY.toFixed(2)}) ` +
                        `tile: ${map[checkY] ? map[checkY][checkX] : 'OUT'}`);
                }
            }

            player.lastUpdate = Date.now();
            
            // Always return current player position for verification
            sendJSON(res, 200, { 
                success: true,
                player: {
                    x: player.x,
                    y: player.y,
                    rot: player.rot
                }
            });
        });
        return;
    }

    // POST /api/shoot - Register shot
    if (pathname === '/api/shoot' && req.method === 'POST') {
        parseBody(req, (data) => {
            if (!data || !data.playerId) {
                sendJSON(res, 400, { error: 'Missing playerId' });
                return;
            }

            const playerInfo = players.get(data.playerId);
            if (!playerInfo) {
                sendJSON(res, 404, { error: 'Player not found' });
                return;
            }

            const room = rooms.get(playerInfo.roomId);
            if (!room) {
                sendJSON(res, 404, { error: 'Room not found' });
                return;
            }

            const shooter = playerInfo.playerNumber === 1 ? room.player1 : room.player2;
            const target = playerInfo.playerNumber === 1 ? room.player2 : room.player1;

            // First, check for panda hits
            if (room.pandas) {
                for (let panda of room.pandas) {
                    if (!panda.alive) continue;
                    
                    const dx = panda.x - shooter.x;
                    const dy = panda.y - shooter.y;
                    const distance = Math.sqrt(dx * dx + dy * dy);
                    
                    const angleToTarget = Math.atan2(dy, dx);
                    let angleDiff = Math.abs(shooter.rot - angleToTarget);
                    if (angleDiff > Math.PI) {
                        angleDiff = Math.PI * 2 - angleDiff;
                    }
                    
                    // VERY HIGH hit chance for pandas (they're big and game objective)
                    // Distance factor: pandas far away have lower hit chance
                    // Angle factor: if you're aiming at panda, high chance to hit
                    const hitChance = Math.max(0.4, Math.min(1.0, 0.95 - (distance / 40) - (angleDiff / (Math.PI * 1.5))));
                    const random = Math.random();
                    
                    console.log(`[Room ${playerInfo.roomId}] Player ${playerInfo.playerNumber} shoots. Panda distance: ${distance.toFixed(2)}, Angle diff: ${angleDiff.toFixed(3)}, Hit chance: ${(hitChance * 100).toFixed(1)}%, Random: ${(random * 100).toFixed(1)}%`);
                    
                    if (random < hitChance) {
                        panda.health -= GAME_CONFIG.SHOT_DAMAGE;
                        console.log(`[Room ${playerInfo.roomId}] Player ${playerInfo.playerNumber} hit panda! Health: ${panda.health}`);
                        
                        if (panda.health <= 0) {
                            panda.alive = false;
                            shooter.pandaKills++;
                            console.log(`[Room ${playerInfo.roomId}] 🐼 Panda killed! Player ${playerInfo.playerNumber} now has ${shooter.pandaKills} panda kills`);
                            
                            // Check if this player has won
                            if (shooter.pandaKills >= GAME_CONFIG.PANDAS_TO_WIN) {
                                console.log(`[Room ${playerInfo.roomId}] 🏆 Player ${playerInfo.playerNumber} WINS with ${shooter.pandaKills} panda kills!`);
                                room.gameWon = playerInfo.playerNumber;
                                room.winnerKills = shooter.pandaKills;
                            }
                        }
                        
                        sendJSON(res, 200, { hit: true, targetType: 'panda', targetHealth: panda.health, pandaKills: shooter.pandaKills, gameWon: room.gameWon || null });
                        return;
                    }
                }
            }

            // No panda hit, check for opponent hit
            if (!shooter || !target || !target.alive) {
                sendJSON(res, 200, { hit: false });
                return;
            }

            // Calculate hit chance for opponent
            const dx = target.x - shooter.x;
            const dy = target.y - shooter.y;
            const distance = Math.sqrt(dx * dx + dy * dy);

            const angleToTarget = Math.atan2(dy, dx);
            let angleDiff = Math.abs(shooter.rot - angleToTarget);
            if (angleDiff > Math.PI) {
                angleDiff = Math.PI * 2 - angleDiff;
            }

            const hitChance = Math.max(0.1, Math.min(1.0, 0.8 - (distance / 20) - (angleDiff / (Math.PI / 2))));
            const random = Math.random();

            console.log(`[Room ${playerInfo.roomId}] Player ${playerInfo.playerNumber} shoots at opponent. Distance: ${distance.toFixed(2)}, HitChance: ${(hitChance * 100).toFixed(1)}%`);

            if (random < hitChance) {
                target.health -= GAME_CONFIG.SHOT_DAMAGE;
                console.log(`[Room ${playerInfo.roomId}] ✅ HIT! Player ${playerInfo.playerNumber} hit Player ${3 - playerInfo.playerNumber}. Health: ${target.health}`);

                if (target.health <= 0) {
                    target.health = 0;
                    target.alive = false;
                    shooter.kills++;
                    target.deaths++;

                    console.log(`[Room ${playerInfo.roomId}] 💀 Player ${3 - playerInfo.playerNumber} died!`);

                    // Respawn after delay
                    setTimeout(() => {
                        target.health = GAME_CONFIG.INITIAL_HEALTH;
                        target.alive = true;
                        target.x = playerInfo.playerNumber === 1 ? 25 : 3;
                        target.y = playerInfo.playerNumber === 1 ? 10 : 3;
                        console.log(`[Room ${playerInfo.roomId}] 👻 Player ${3 - playerInfo.playerNumber} respawned!`);
                    }, GAME_CONFIG.RESPAWN_TIME);

                    sendJSON(res, 200, { hit: true, targetType: 'player', killed: true, targetHealth: target.health });
                } else {
                    sendJSON(res, 200, { hit: true, targetType: 'player', killed: false, targetHealth: target.health });
                }
            } else {
                sendJSON(res, 200, { hit: false });
            }
        });
        return;
    }

    // GET /api/opponent - Get opponent state
    if (pathname === '/api/opponent' && req.method === 'GET') {
        const playerId = query.playerId;
        if (!playerId) {
            sendJSON(res, 400, { error: 'Missing playerId' });
            return;
        }

        const playerInfo = players.get(playerId);
        if (!playerInfo) {
            sendJSON(res, 404, { error: 'Player not found' });
            return;
        }

        const room = rooms.get(playerInfo.roomId);
        if (!room) {
            sendJSON(res, 404, { error: 'Room not found' });
            return;
        }

        const opponent = playerInfo.playerNumber === 1 ? room.player2 : room.player1;
        if (!opponent) {
            sendJSON(res, 200, { opponent: null });
            return;
        }

        sendJSON(res, 200, {
            opponent: {
                x: opponent.x,
                y: opponent.y,
                rot: opponent.rot,
                health: opponent.health,
                alive: opponent.alive
            }
        });
        return;
    }

    // GET /api/game-state - Get full game state
    if (pathname === '/api/game-state' && req.method === 'GET') {
        const playerId = query.playerId;
        if (!playerId) {
            sendJSON(res, 400, { error: 'Missing playerId' });
            return;
        }

        const playerInfo = players.get(playerId);
        if (!playerInfo) {
            sendJSON(res, 404, { error: 'Player not found' });
            return;
        }

        const room = rooms.get(playerInfo.roomId);
        if (!room) {
            sendJSON(res, 404, { error: 'Room not found' });
            return;
        }

        const myself = playerInfo.playerNumber === 1 ? room.player1 : room.player2;
        const opponent = playerInfo.playerNumber === 1 ? room.player2 : room.player1;

        sendJSON(res, 200, {
            player: {
                x: myself.x,
                y: myself.y,
                rot: myself.rot,
                health: myself.health,
                alive: myself.alive,
                pandaKills: myself.pandaKills
            },
            opponent: opponent ? {
                x: opponent.x,
                y: opponent.y,
                rot: opponent.rot,
                health: opponent.health,
                alive: opponent.alive,
                pandaKills: opponent.pandaKills
            } : null,
            pandas: room.pandas || [],
            gameWon: room.gameWon || null,
            winnerKills: room.winnerKills || null
        });
        return;
    }

    // GET /api/debug - Debug endpoint to see all active players
    if (pathname === '/api/debug' && req.method === 'GET') {
        const debug = {
            timestamp: new Date().toISOString(),
            rooms: {},
            totalPlayers: players.size
        };

        rooms.forEach((room, roomId) => {
            debug.rooms[roomId] = {
                player1: room.player1 ? {
                    x: room.player1.x.toFixed(2),
                    y: room.player1.y.toFixed(2),
                    rot: room.player1.rot.toFixed(2),
                    health: room.player1.health,
                    alive: room.player1.alive
                } : null,
                player2: room.player2 ? {
                    x: room.player2.x.toFixed(2),
                    y: room.player2.y.toFixed(2),
                    rot: room.player2.rot.toFixed(2),
                    health: room.player2.health,
                    alive: room.player2.alive
                } : null
            };
        });

        sendJSON(res, 200, debug);
        return;
    }

    // === GAME ROUTING - Simple version, no gameId complexity ===
    // Just serve main.html for root
    if (pathname === '/' || pathname === '') {
        const filePath = path.join(__dirname, 'main.html');
        fs.readFile(filePath, (err, content) => {
            if (err) {
                res.writeHead(500);
                res.end('Error loading game');
                return;
            }
            res.writeHead(200, { 'Content-Type': 'text/html' });
            res.end(content, 'utf-8');
        });
        return;
    }

    // === STATIC FILES ===

    let filePath = path.join(__dirname, pathname);
    if (pathname === '/' || pathname === '') {
        filePath = path.join(__dirname, 'main.html');
    }

    const extname = String(path.extname(filePath)).toLowerCase();
    const contentTypeMap = {
        '.html': 'text/html',
        '.js': 'text/javascript',
        '.css': 'text/css',
        '.json': 'application/json',
        '.png': 'image/png',
        '.jpg': 'image/jpg',
        '.gif': 'image/gif',
        '.svg': 'image/svg+xml',
        '.wav': 'audio/wav',
        '.ogg': 'audio/ogg',
        '.mp3': 'audio/mpeg'
    };

    const contentType = contentTypeMap[extname] || 'application/octet-stream';

    fs.stat(filePath, (err, stats) => {
        if (err || stats.isDirectory()) {
            res.writeHead(404, { 'Content-Type': 'text/html' });
            res.end('<h1>404 - Not Found</h1>', 'utf-8');
            return;
        }

        fs.readFile(filePath, (err, content) => {
            if (err) {
                res.writeHead(500);
                res.end('Error loading file');
                return;
            }
            res.writeHead(200, { 'Content-Type': contentType });
            res.end(content, 'utf-8');
        });
    });
});

server.listen(PORT, () => {
    console.log('\n🎮 WGS Multiplayer FPS Server (AJAX)');
    console.log(`📡 Listening on http://localhost:${PORT}`);
    console.log('🕹️  Open http://localhost:8080 in two browser tabs to play!\n');
});
