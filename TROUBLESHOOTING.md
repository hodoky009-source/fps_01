# WGS Multiplayer FPS - Troubleshooting Guide

## Installation Issues

### "npm: command not found"
**Solution**: Install Node.js from https://nodejs.org/
- Download the LTS version
- Run installer and restart terminal

### "Cannot find module 'ws'"
```bash
npm install
```

### Port 8080 already in use
**Option 1**: Kill the process
```bash
# Windows
taskkill /PID <process_id> /F

# Mac/Linux
kill -9 <process_id>
```

**Option 2**: Use different port
```bash
PORT=3000 npm start
```

---

## Connection Issues

### "Cannot connect to server"
**Check:**
1. Is server running? (Check terminal output)
2. Is port 8080 accessible?
3. Try: `telnet localhost 8080`

### "ERR_INVALID_PROTOCOL_SCHEME"
- Make sure to visit `http://localhost:8080` not `ws://`
- Don't try to access WebSocket directly in browser

### Timeout connecting
```bash
# Restart server
npm start

# Make sure both tabs are loading the HTML
# Refresh both browser tabs
```

---

## Gameplay Issues

### Opponent not visible
**Debug steps:**
1. Open both browser tabs
2. Press F12 on both to see console
3. Check for any red errors
4. Verify Network tab shows WebSocket (ws://) connection
5. Look for "✅ Connected to server" messages

### Opponent not moving
1. Check server console for "STATE_UPDATE" messages
2. Verify both clients show "Player 1" and "Player 2"
3. Try restarting server: `npm start`
4. Refresh both browser tabs

### Shots don't hit
1. Aim for center of screen (crosshair)
2. Get closer - hit chance increases with distance
3. Check opponent's actual position (look at minimap)
4. If problem persists, restart game

### Health not updating
1. Check console for errors (F12)
2. Verify opponent sprite exists (see them on screen)
3. Try restarting server and both tabs

---

## Performance Issues

### Low FPS / Lagging
**Client-side:**
- Close other tabs/apps
- Lower browser resolution
- Check: Firefox vs Chrome (usually faster)
- Disable browser extensions

**Network:**
- Check ping: Should be <100ms
- Check bandwidth: Should use <500 KB/s
- Move closer to router

### Server CPU high
- Normal for continuous game
- If >50%: Only 2 players per room anyway
- Close and restart: `Ctrl+C` then `npm start`

---

## Network Debugging

### Check WebSocket Connection
1. Open browser DevTools (F12)
2. Go to Network tab
3. Filter by "WS"
4. Should show **ws://localhost:8080** with status "101"
5. Messages should show every 30ms (green up/down arrows)

### Check Server Logs
```
[Server] New connection attempt
👤 You are Player 1 in Room abc123
▶️  Game started!
[Room abc123] Player 1 hit Player 2. Health: 90
```

### Check Bandwidth
Typical sustained: ~1 KB/s per player
```
- MOVE: ~30 bytes × 20/sec = 600 bytes/sec
- STATE_UPDATE: ~80 bytes × 30/sec = 2400 bytes/sec
- Total: ~3 KB/s (network is efficient!)
```

---

## Common Errors

### "Cannot read property 'x' of undefined"
**Cause**: Opponent sprite not created
**Fix**: 
1. Make sure gameData has players array
2. Restart server
3. Refresh both tabs

### "WebSocket is closed before the connection is established"
**Cause**: Server disconnected
**Fix**:
1. Restart server: `npm start`
2. Refresh both browser tabs
3. Check internet connection

### "TypeError: Cannot read property '_state' of undefined"
**Cause**: Game didn't initialize properly
**Fix**:
1. Check browser console for earlier errors
2. Make sure JavaScript loaded: Press F12, check "Console" tab
3. Hard refresh: Ctrl+Shift+R (or Cmd+Shift+R on Mac)

### "SyntaxError: Unexpected token"
**Cause**: JavaScript file corruption or download error
**Fix**:
1. Clear browser cache: Ctrl+Shift+Delete
2. Hard refresh: Ctrl+Shift+R
3. Restart server: Stop (Ctrl+C) and `npm start`

---

## Browser Compatibility

### Recommended
✅ Chrome 80+
✅ Firefox 75+
✅ Safari 13+
✅ Edge 80+

### Known Issues
❌ IE 11 - ES6 not supported
⚠️ Mobile browsers - Touch controls not implemented
⚠️ Old Safari - Some WebSocket issues

---

## Network Conditions Testing

### Slow Network (throttle in DevTools)
1. F12 → Network tab
2. Change dropdown from "No throttling" to "Slow 3G"
3. Game should still work but feel sluggish
4. Opponent movement more delayed

### High Latency (simulate)
Can't easily simulate in browser, but:
- Works fine up to ~500ms latency
- Above 500ms: Severe gap between local and server state

---

## Multiplayer Issues

### Both players in same IP range
- Should work fine, WiFi or direct connection
- No special network config needed

### Behind firewall/NAT
- Should work - all communication initiated by client
- No port forwarding needed for localhost testing

### Want to play remotely?
**For LAN testing:**
```bash
# On server machine, find IP:
ipconfig (Windows) / ifconfig (Mac/Linux)
# Example: 192.168.1.100

# On client machine, connect to:
http://192.168.1.100:8080
```

**For internet:**
- Would need to run server on public IP
- Configure firewall to allow port 8080
- Consider using ngrok: `ngrok http 8080`

---

## Advanced Debugging

### Enable Debug Output (in server.js)
```javascript
// Uncomment to see more details
console.log(`[Room ${roomId}] Player position: ${player.x}, ${player.y}`);
```

### Network Replay
Open DevTools → Network tab → WS connection → Messages
- See all WebSocket messages in/out
- Timestamped
- Can inspect payload

### Performance Monitor
Open DevTools → Performance tab
- Record 5 seconds
- Look for gaps (disconnects)
- Check CPU usage

---

## Getting Help

### Check These Files
1. **Browser Console** (F12 → Console) - Most errors shown here
2. **Network Tab** (F12 → Network) - WebSocket status
3. **Server Terminal** - Connection/error messages

### Information to Provide
If reporting issues:
1. **Error message** - Exact text from console
2. **Steps to reproduce** - What you did
3. **Browser** - Chrome/Firefox/etc + version
4. **OS** - Windows/Mac/Linux
5. **Server logs** - Output from `npm start`

---

## Quick Fixes (Try These First)

```bash
# 1. Restart server
Ctrl+C
npm start

# 2. Refresh browser tabs
F5 or Ctrl+R

# 3. Hard refresh (clear cache)
Ctrl+Shift+R (or Cmd+Shift+R on Mac)

# 4. Reinstall dependencies
rm -r node_modules
npm install
npm start

# 5. Check if port works
telnet localhost 8080
(Should connect, then type "quit")
```

---

## Performance Optimization

### Reduce Bandwidth
```javascript
// In server.js - increase sync rate for lower bandwidth
SYNC_RATE: 100,  // 10 Hz instead of 30 Hz
```

### Reduce CPU
```javascript
// In client - lower raycasting resolution
stripWidth: 4,  // Instead of 2
```

### Reduce Memory
```javascript
// Smaller canvas
SCREEN_WIDTH: 480,
SCREEN_HEIGHT: 360,
```

---

**Still stuck?** Check the console output carefully - 90% of issues are explained there! 🔍
