# Fighter Jet Combat - Multiplayer Edition 🚀

A thrilling multiplayer fighter jet combat game with guest login system and friend invitations!

## Features ✨

### Single Player Mode
- Fight against AI enemies
- Chain explosion mechanics
- Health: 300 HP (takes ~15 hits to die)
- Score tracking

### Multiplayer Mode
- **Guest Login**: Enter name and email to join
- **Friends System**: See online friends and search by name
- **Invitations**: Send and receive game invitations
- **Real-time Combat**: Fight against other players
- **Stats Tracking**: Wins and losses counter
- **Health: 300 HP** - Takes much longer battles!

## How to Play 🎮

### Setup
1. **Start the Backend Server:**
   ```bash
   cd backend
   npm start
   ```
   Server will run on `http://localhost:3000`

2. **Open the Game:**
   Open `game.html` in your web browser

### Controls
- **Mouse**: Move your fighter jet
- **Enter**: Fire missiles
- **R**: Restart game (when game over)

### Game Modes

#### Single Player
- Click "Single Player" to play alone
- Fight AI enemies and achieve high scores

#### Multiplayer
1. Click "Login as Guest"
2. Enter your name and email
3. Click "Play with Friends" button (left side)
4. See online friends list
5. **Search**: Type friend's name to search
6. **Invite**: Click "Invite" to send game invitation
7. **Accept/Decline**: Respond to incoming invitations
8. **Play**: Enjoy multiplayer combat!

## Game Mechanics 🛡️

### Enhanced Health System
- **Player Health**: 300 HP (was 100 HP)
- **Enemy Damage**: 20 HP per collision
- **Takes 15 hits** to destroy a player (much longer battles!)

### Combat Features
- **Chain Explosions**: Missiles create chain reactions
- **Real-time Sync**: See opponent's movements and missiles
- **Score Competition**: Compete for highest score

### Multiplayer Features
- **Friend Discovery**: Find online players by name
- **Invitation System**: Send/receive game invites
- **Live Stats**: Track wins and losses
- **Disconnect Handling**: Automatic game cleanup

## Technical Details 🔧

### Backend (Node.js + Socket.io)
- Real-time multiplayer communication
- User session management
- Game room creation and management
- Invitation system

### Frontend (HTML5 Canvas + JavaScript)
- Smooth graphics and animations
- Real-time game rendering
- Responsive UI design
- Socket.io client integration

## Files Structure 📁
```
game/
├── game.html          # Main game file
├── backend/           # Multiplayer server
│   ├── server.js      # Main server file
│   ├── package.json   # Dependencies
│   └── node_modules/  # Installed packages
└── README.md          # This file
```

## Quick Start Commands 🚀

```bash
# Install dependencies (one-time setup)
cd backend
npm install

# Start multiplayer server
npm start

# Open game.html in browser and enjoy!
```

## Multiplayer Workflow 🎯

1. **Login**: Both players login as guests
2. **Connect**: Find each other in friends list
3. **Invite**: One player sends invitation
4. **Accept**: Other player accepts
5. **Play**: Game starts automatically
6. **Compete**: Fight until one player's health reaches 0
7. **Results**: Winner and final scores displayed

## Tips for Better Gameplay 💡

- **Strategic Movement**: Use mouse to dodge enemy fire
- **Chain Reactions**: Target groups of enemies for bonus points
- **Health Management**: With 300 HP, you can take more risks!
- **Multiplayer Strategy**: Watch opponent's movements and anticipate attacks

Enjoy the enhanced multiplayer Fighter Jet Combat experience! 🛩️💥
