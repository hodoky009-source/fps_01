# WGS Multiplayer FPS - Architecture

## System Overview

```
┌─────────────────────────────────────────────────────────────┐
│                    Browser Tab 1 (Player 1)                │
│  ┌──────────────────────────────────────────────────────┐  │
│  │ main.html loads:                                     │  │
│  │  - gladiator.js (Raycasting engine)                 │  │
│  │  - stfp-lib.js (Sprite classes)                     │  │
│  │  - stfp-network.js (Network client)                 │  │
│  │  - stfp-multiplayer.js (Game logic)                 │  │
│  └──────────────────────────────────────────────────────┘  │
│  ┌──────────────────────────────────────────────────────┐  │
│  │ Game Loop (50 FPS):                                  │  │
│  │  - moveLoop() - Player input handling                │  │
│  │  - drawLoop() - 3D raycasting render                 │  │
│  │  - sendMove() every 50ms to server                   │  │
│  └──────────────────────────────────────────────────────┘  │
└─────────────────────────────────────────────────────────────┘
                             △
                             │ WebSocket
                             │ 30 Hz sync
                             │ (MOVE, SHOOT)
                             ▽
        ┌────────────────────────────────────────┐
        │     Node.js Server (port 8080)        │
        │                                        │
        │  Game State:                           │
        │  - Room 1                              │
        │    ├─ Player 1 (3,3) 100 HP           │
        │    └─ Player 2 (25,10) 100 HP        │
        │                                        │
        │  Server Loop (30 Hz):                 │
        │  - updatePlayerMovement()              │
        │  - handleShot()                        │
        │  - syncGameState()                     │
        │  - broadcastToRoom()                   │
        └────────────────────────────────────────┘
                             △
                             │ WebSocket
                             │ 30 Hz sync
                             │ (STATE_UPDATE, HIT)
                             │
                             ▼
┌─────────────────────────────────────────────────────────────┐
│               Browser Tab 2 (Player 2)                      │
│  ┌──────────────────────────────────────────────────────┐  │
│  │ Same setup as Player 1                               │  │
│  └──────────────────────────────────────────────────────┘  │
└─────────────────────────────────────────────────────────────┘
```

## Data Flow

### 1. Player Movement Input
```
Player presses Arrow Key
    ↓
Browser: keydown event
    ↓
MultiplayerPlayer.onkeydown()
    ↓
Update state.player.speed/dir/strafe
    ↓
sendNetworkUpdate() every 50ms
    ↓
stfp_network.client.sendMove(speed, dir, strafe)
    ↓
WebSocket: {"type":"MOVE", "speed":1, "dir":0, "strafe":0}
    ↓
Server: updatePlayerMovement(player, data)
    ↓
Update player.x, player.y, player.rot
```

### 2. Server Updates Client
```
Server moveLoop() processes all movements
    ↓
Server: syncGameState() broadcasts every 30ms
    ↓
For each player: send opponent's state
    ↓
WebSocket: {"type":"STATE_UPDATE", "opponent":{x,y,rot,health,...}}
    ↓
Client: stfp_network.client.handleMessage(data)
    ↓
Update stfp.opponentSprite._state.x/y/rot
    ↓
Next drawLoop() renders opponent at new position
```

### 3. Shooting
```
Player presses Space/Y/Z
    ↓
MultiplayerPlayer.onkeydown() triggers fire()
    ↓
Gun animation plays locally (80ms per frame)
    ↓
Check if opponent in crosshair (killzone)
    ↓
stfp_network.client.sendShot()
    ↓
WebSocket: {"type":"SHOOT"}
    ↓
Server: handleShot(player, data)
    ↓
Calculate hit chance based on distance/angle
    ↓
If hit: opponent.health -= 10
    ↓
Broadcast: {"type":"HIT", "targetId":"...", "health":80}
    ↓
Both clients: Update opponent health
    ↓
If health <= 0: Trigger death/respawn
```

## Component Architecture

### Server Components

```javascript
// Game Constants
GAME_CONFIG = {
    MAX_PLAYERS_PER_ROOM: 2,
    PLAYER_SPEED: 0.05,
    PLAYER_ROT_SPEED: 0.1,
    INITIAL_HEALTH: 100,
    SHOT_DAMAGE: 10,
    SYNC_RATE: 30  // ms
}

// Room Management
rooms = Map<roomId, {
    id: string,
    players: [Player1, Player2],
    gameActive: boolean,
    startTime: number
}>

// Player State
player = {
    id: string,
    roomId: string,
    playerNumber: 1|2,
    x: number,
    y: number,
    rot: number,  // radians
    health: number,
    alive: boolean,
    kills: number,
    deaths: number
}
```

### Client Components

```javascript
// Network Client
stfp_network.client = {
    ws: WebSocket,
    playerId: string,
    playerNumber: 1|2,
    roomId: string,
    connected: boolean,
    gameStarted: boolean,
    
    connect(url, onReady),
    sendMove(speed, dir, strafe),
    sendShot()
}

// Game Objects
stfp.main = {
    init(),
    showIntro(),
    onGameStart(gameData),
    initEngine(gameData)
}

stfp.localPlayer = MultiplayerPlayer {
    onkeydown(state, e),
    fire(state),
    draw(ctx, state, sprites),
    sendNetworkUpdate()
}

stfp.opponentSprite = OpponentGuard {
    _state: {x, y, rot, health, ...}
}
```

## Network Messages

### Client → Server

**MOVE**
```json
{
  "type": "MOVE",
  "speed": -1|0|1,      // -1=backward, 0=stop, 1=forward
  "dir": -1|0|1,        // -1=left, 0=straight, 1=right
  "strafe": 0           // 0 or unused in current version
}
```

**SHOOT**
```json
{
  "type": "SHOOT"
}
```

### Server → Client

**WELCOME** (on connect)
```json
{
  "type": "WELCOME",
  "playerId": "abc123",
  "playerNumber": 1,
  "roomId": "room001"
}
```

**GAME_START** (when room full)
```json
{
  "type": "GAME_START",
  "map": [[5,5,...],[5,0,...], ...],
  "players": [
    {"id":"a1","playerNumber":1,"x":3,"y":3,"rot":0,"health":100},
    {"id":"b2","playerNumber":2,"x":25,"y":10,"rot":3.14,"health":100}
  ]
}
```

**STATE_UPDATE** (30Hz broadcast)
```json
{
  "type": "STATE_UPDATE",
  "opponent": {
    "id": "...",
    "playerNumber": 2,
    "x": 25.5,
    "y": 10.3,
    "rot": 3.14159,
    "health": 90,
    "alive": true
  }
}
```

**HIT**
```json
{
  "type": "HIT",
  "targetId": "opponent_id",
  "health": 85
}
```

**PLAYER_DIED**
```json
{
  "type": "PLAYER_DIED",
  "playerId": "victim_id",
  "killer": "killer_id"
}
```

**PLAYER_RESPAWNED**
```json
{
  "type": "PLAYER_RESPAWNED",
  "playerId": "respawned_player_id",
  "x": 25,
  "y": 10
}
```

## Game Loop Timing

### Client Loop
- **moveLoop()**: Every 30ms (calculated with time delta)
- **drawLoop()**: Every 20ms (50 FPS)
- **sendNetworkUpdate()**: Every 50ms (only if state changed)
- **Raycasting**: Per-frame in drawLoop()

### Server Loop
- **moveLoop()**: Every 30ms (calculated with time delta)
- **syncGameState()**: Broadcast every 30ms
- **Collision detection**: Per update

## Performance Characteristics

- **Bandwidth per player**: ~1 KB/s sustained
- **Latency**: ~50-100ms round-trip typical
- **Hit registration**: Server-authoritative (no client-side prediction)
- **Rendering**: 50 FPS client-side
- **Network sync**: 30 Hz from server

## Collision Detection

### Wall Collision (simple)
```javascript
if (map[floor(y)][floor(x)] === 0) {
    // Clear, can move
} else {
    // Wall, blocked
}
```

### Shooting Hit Detection
```javascript
distance = sqrt((opponent.x - player.x)² + (opponent.y - player.y)²)
angle_diff = abs(player.rot - angleToOpponent)
hit_chance = max(0, 1 - (distance / 10) - (angle_diff / π/4))
if (random() < hit_chance) {
    damage = 10 * (distance / 20)  // Roughly
}
```

## Future Improvements

1. **Client-Side Prediction**
   - Predict opponent position locally
   - Smooth interpolation between updates

2. **Lag Compensation**
   - Replay player actions to hitbox time
   - Server-side backward reconciliation

3. **Optimizations**
   - Delta state updates (only changed fields)
   - Position quantization (reduce bandwidth)
   - Sprite culling (don't send off-screen sprites)

4. **Features**
   - Multiple weapons
   - Power-ups
   - Team mode
   - Spectators
   - Replay system

---

*Architecture last updated: 2026-03-29*
