# WGS - 2 Player Multiplayer FPS

A WebSocket-based 2-player multiplayer first-person shooter using JavaScript raycasting.

## Features

✅ **2-Player Multiplayer** - Real-time PvP combat
✅ **WebSocket Networking** - Fast server sync
✅ **Raycasting Engine** - 240° field of view pseudo-3D rendering
✅ **Tab Multiplayer** - Just open two browser tabs, both auto-connect
✅ **Gun & Shooting** - Real-time hit detection
✅ **Health System** - 100 HP per player with damage feedback
✅ **Respawn System** - Auto-respawn after death
✅ **Minimap** - See your opponent's position
✅ **Kill/Death Tracker** - Live scoreboard

## Quick Start

### 1. Install Dependencies
```bash
cd e:\WGS
npm install
```

### 2. Start Server
```bash
npm start
```

You should see:
```
🎮 WGS Multiplayer FPS Server
📡 WebSocket listening on ws://localhost:8080
🕹️  Open http://localhost:8080 in two browser tabs to play!
```

### 3. Open Game in Browser
- Open `http://localhost:8080` in **two separate browser tabs**
- Each tab is a different player
- The server auto-matches players when both connect

### 4. Play!

**Player 1** (starts at bottom-left):
- **Arrow Keys** - Move/Look around
- **Shift** - Strafe
- **Space/Y/Z** - Shoot

**Player 2** (starts at top-right):
- Same controls
- Each player sees the other as a "guard" (enemy sprite)

## Game Mechanics

### Combat
- Shoot your opponent with accurate aiming
- Damage is 10 HP per shot at close range
- More damage at closer distances
- Reduced damage with poor aim (off-center)

### Movement
- Forward/Backward: Up/Down Arrow Keys
- Rotate: Left/Right Arrow Keys while not holding Shift
- Strafe: Shift + Left/Right Arrow Keys

### Health
- Start with 100 HP
- Opponent's shots are damage based on distance
- When health reaches 0, you die and respawn after 3 seconds
- Health bar shows your current HP (green/yellow/red)

### Scoreboard
- Top-left shows K/D ratio
- Updates in real-time

## Architecture

### Server (Node.js WebSocket)
- `server.js` - Main server with game state management
- Handles player connections and room management
- Authoritative hit detection
- 30Hz game state broadcast

### Client (JavaScript/Canvas)
- `main.html` - Game page
- `js/stfp-network.js` - WebSocket client handler
- `js/stfp-multiplayer.js` - Multiplayer game logic
- `src/gladiator.js` - Raycasting 3D engine
- `js/stfp-lib.js` - Sprite and animation classes

### Network Protocol

**MOVE** - Client to Server
```json
{ "type": "MOVE", "speed": 1, "dir": 0, "strafe": 0 }
```

**STATE_UPDATE** - Server to Client (30Hz)
```json
{ 
  "type": "STATE_UPDATE",
  "opponent": { "id", "x", "y", "rot", "health", "alive" }
}
```

**SHOOT** - Client to Server
```json
{ "type": "SHOOT" }
```

**HIT** - Server to Client
```json
{ "type": "HIT", "targetId", "health" }
```

## Troubleshooting

### "Cannot find module 'ws'"
```bash
npm install
```

### Server won't start
- Check if port 8080 is already in use
- Try: `netstat -ano | findstr :8080` (Windows)
- Kill the process or change PORT in server.js

### Can't connect from browser
- Make sure server is running
- Check browser console for errors (F12)
- Try clearing browser cache and refreshing

### Opponent not moving
- Check network tab for WebSocket connection (green)
- Verify server is sending STATE_UPDATE messages
- Check console for connection errors

## Performance

- **Latency**: ~30ms movement updates from server
- **FPS**: 50 FPS client-side rendering, 30 Hz server sync
- **Network**: ~1KB/s per player sustained

## Future Enhancements

- [ ] Multiple game modes (TDM, CTF, etc.)
- [ ] More players (4v4, FFA)
- [ ] Weapon variety
- [ ] Map voting
- [ ] Matchmaking/lobby
- [ ] Spectator mode
- [ ] Replay system
- [ ] Voice chat

## Credits

- **Gladiator Engine** - Matthias Ladkau's raycasting engine
- **STFP** - Original single-player game by Matthias Ladkau
- **Multiplayer Port** - 2026

## License

MIT
