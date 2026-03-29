#!/usr/bin/env node
/**
 * WGS Multiplayer FPS - Start Script
 * Starts the server and opens the browser
 */

const { spawn } = require('child_process');
const os = require('os');

console.log('\n🎮 Starting WGS Multiplayer FPS Server...\n');

// Start the server
const server = spawn('node', ['server.js'], {
    cwd: __dirname,
    stdio: 'inherit'
});

// Wait for server to start
setTimeout(() => {
    const port = process.env.PORT || 8080;
    const url = `http://localhost:${port}`;
    
    console.log(`\n🌐 Opening ${url} in browser...\n`);
    
    // Open browser
    const start = (process.platform === 'darwin'? 'open': process.platform === 'win32'? 'start': 'xdg-open');
    spawn(start, [url]);
    
    // Open second tab after 2 seconds
    setTimeout(() => {
        console.log(`\n📲 Opening second player tab...\n`);
        spawn(start, [url]);
    }, 2000);
}, 1000);

server.on('error', (error) => {
    console.error('Failed to start server:', error);
    process.exit(1);
});

server.on('exit', (code) => {
    console.log('\nServer stopped with code:', code);
    process.exit(code);
});

// Handle CTRL+C
process.on('SIGINT', () => {
    console.log('\n\nShutting down server...');
    server.kill();
    process.exit(0);
});
