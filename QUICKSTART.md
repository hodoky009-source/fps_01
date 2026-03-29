# WGS Multiplayer FPS - Quick Start

## Installation (5 minutes)

### Windows
```bash
cd e:\WGS
npm install
npm start
```

### Mac/Linux
```bash
cd WGS
npm install
npm start
```

## What happens:
1. ✅ Server starts on `http://localhost:8080`
2. ✅ Two browser tabs auto-open
3. ✅ First tab = Player 1
4. ✅ Second tab = Player 2
5. ✅ Both connect automatically

## Game Controls

### Movement
- **↑↓** - Move forward/backward
- **←→** - Turn left/right
- **Shift + ←→** - Strafe left/right

### Combat
- **Space** / **Y** / **Z** - Shoot

## How to Play

1. **Wait for opponent** - Game starts when both players connect
2. **Press Space** - Countdown starts, both players ready up
3. **See opponent** - As a guard on the map
4. **Aim and shoot** - Center of screen is target center
5. **Take damage** - Health bar (top-right) shows HP
6. **Respawn** - Auto-respawn after 3 seconds when killed
7. **Rack up kills** - K/D ratio shown (top-left)

## Minimap
- **Blue dot** = You
- **Red dot** = Opponent
- **Dark squares** = Walls

## Troubleshooting

### Port 8080 in use?
```bash
npm start -- --port 3000
```

### No opponent visible?
- Check console (F12) for errors
- Make sure both browser tabs are loaded
- Check Network tab for WebSocket (ws://) connection

### Opponent not moving?
- Check server console for "STATE_UPDATE" messages
- Verify both clients are connected in server logs

## Next Steps

- **Customize**: Edit `js/stfp-multiplayer.js` for gameplay tweaks
- **Maps**: Add more in `server.js` getMapData()
- **Weapons**: Add damage types
- **Modes**: Implement TDM, CTF, etc.

Enjoy! 🎮
