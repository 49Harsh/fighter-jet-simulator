const express = require('express');
const http = require('http');
const socketIo = require('socket.io');
const cors = require('cors');
const { v4: uuidv4 } = require('uuid');

const app = express();
const server = http.createServer(app);
const io = socketIo(server, {
  cors: {
    origin: "*",
    methods: ["GET", "POST"]
  }
});

app.use(cors());
app.use(express.json());

// Store connected users and game rooms
const connectedUsers = new Map(); // {socketId, User} - maintains online player list
const gameRooms = new Map();
const invitations = new Map();

// Online players dictionary: {playerId, playerName, socket}
const onlinePlayers = new Map(); // Enhanced for real-time broadcasting

// User management
class User {
  constructor(socketId, name, email) {
    this.id = uuidv4();
    this.socketId = socketId;
    this.name = name;
    this.email = email;
    this.isOnline = true;
    this.currentRoom = null;
    this.inGame = false;
    this.wins = 0;
    this.losses = 0;
  }
}

// Game room management
class GameRoom {
  constructor(player1, player2) {
    this.id = uuidv4();
    this.player1 = player1;
    this.player2 = player2;
    this.gameState = 'waiting'; // waiting, playing, finished
    this.player1Data = {
      x: 0,
      y: 0,
      health: 300, // Increased health as requested
      score: 0,
      missiles: [],
      alive: true
    };
    this.player2Data = {
      x: 0,
      y: 0,
      health: 300, // Increased health as requested
      score: 0,
      missiles: [],
      alive: true
    };
    this.enemies = [];
    this.lastUpdate = Date.now();
  }

  getPlayerData(playerId) {
    return this.player1.id === playerId ? this.player1Data : this.player2Data;
  }

  getOpponentData(playerId) {
    return this.player1.id === playerId ? this.player2Data : this.player1Data;
  }
}

// Socket.io connection handling
io.on('connection', (socket) => {
  console.log('User connected:', socket.id);

  // User login as guest
  socket.on('guest-login', (userData) => {
    const { name, email } = userData;
    const user = new User(socket.id, name, email);
    connectedUsers.set(socket.id, user);
    
    // Add to online players dictionary
    onlinePlayers.set(user.id, {
      playerId: user.id,
      playerName: user.name,
      socket: socket,
      email: user.email,
      wins: user.wins,
      losses: user.losses,
      inGame: user.inGame,
      socketId: socket.id
    });
    
    socket.emit('login-success', {
      userId: user.id,
      name: user.name,
      email: user.email
    });

    // Broadcast player-joined message to all clients
    socket.broadcast.emit('player-joined', {
      playerId: user.id,
      playerName: user.name,
      email: user.email,
      wins: user.wins,
      losses: user.losses
    });
    
    // Send online users list to all clients
    broadcastOnlineUsers();
    console.log(`User ${name} logged in`);
  });

  // Get online friends
  socket.on('get-online-friends', () => {
    const onlineFriends = Array.from(connectedUsers.values())
      .filter(user => user.socketId !== socket.id && !user.inGame)
      .map(user => ({
        id: user.id,
        name: user.name,
        email: user.email,
        wins: user.wins,
        losses: user.losses
      }));
    
    socket.emit('online-friends', onlineFriends);
  });

  // Search for friends by name
  socket.on('search-friend', (searchName) => {
    const matchingUsers = Array.from(connectedUsers.values())
      .filter(user => 
        user.socketId !== socket.id && 
        !user.inGame &&
        user.name.toLowerCase().includes(searchName.toLowerCase())
      )
      .map(user => ({
        id: user.id,
        name: user.name,
        email: user.email,
        wins: user.wins,
        losses: user.losses
      }));
    
    socket.emit('search-results', matchingUsers);
  });

  // Send game invitation
  socket.on('invite-friend', (friendId) => {
    const inviter = connectedUsers.get(socket.id);
    const friendSocket = Array.from(connectedUsers.values())
      .find(user => user.id === friendId);
    
    if (friendSocket && inviter) {
      const invitationId = uuidv4();
      invitations.set(invitationId, {
        inviter: inviter,
        invitee: friendSocket,
        timestamp: Date.now()
      });

      io.to(friendSocket.socketId).emit('game-invitation', {
        invitationId: invitationId,
        inviterName: inviter.name,
        inviterEmail: inviter.email
      });

      socket.emit('invitation-sent', friendSocket.name);
    }
  });

  // Accept game invitation
  socket.on('accept-invitation', (invitationId) => {
    const invitation = invitations.get(invitationId);
    if (invitation) {
      const player1 = invitation.inviter;
      const player2 = invitation.invitee;

      // Create game room
      const gameRoom = new GameRoom(player1, player2);
      gameRooms.set(gameRoom.id, gameRoom);

      // Update user states
      player1.currentRoom = gameRoom.id;
      player1.inGame = true;
      player2.currentRoom = gameRoom.id;
      player2.inGame = true;
      
      // Update online players dictionary
      const onlinePlayer1 = onlinePlayers.get(player1.id);
      const onlinePlayer2 = onlinePlayers.get(player2.id);
      if (onlinePlayer1) onlinePlayer1.inGame = true;
      if (onlinePlayer2) onlinePlayer2.inGame = true;

      // Join socket rooms
      io.sockets.sockets.get(player1.socketId)?.join(gameRoom.id);
      io.sockets.sockets.get(player2.socketId)?.join(gameRoom.id);

      // Notify both players
      io.to(gameRoom.id).emit('game-started', {
        roomId: gameRoom.id,
        player1: { id: player1.id, name: player1.name },
        player2: { id: player2.id, name: player2.name },
        yourPlayerId: null // Will be set individually
      });

      io.to(player1.socketId).emit('game-started', {
        roomId: gameRoom.id,
        player1: { id: player1.id, name: player1.name },
        player2: { id: player2.id, name: player2.name },
        yourPlayerId: player1.id
      });

      io.to(player2.socketId).emit('game-started', {
        roomId: gameRoom.id,
        player1: { id: player1.id, name: player1.name },
        player2: { id: player2.id, name: player2.name },
        yourPlayerId: player2.id
      });

      invitations.delete(invitationId);
      broadcastOnlineUsers();
    }
  });

  // Decline game invitation
  socket.on('decline-invitation', (invitationId) => {
    const invitation = invitations.get(invitationId);
    if (invitation) {
      io.to(invitation.inviter.socketId).emit('invitation-declined', 
        invitation.invitee.name);
      invitations.delete(invitationId);
    }
  });

  // Game state updates
  socket.on('player-update', (data) => {
    const user = connectedUsers.get(socket.id);
    if (user && user.currentRoom) {
      const gameRoom = gameRooms.get(user.currentRoom);
      if (gameRoom) {
        // Set game state to playing if not already
        if (gameRoom.gameState === 'waiting') {
          gameRoom.gameState = 'playing';
        }
      
        if (gameRoom.gameState === 'playing') {
          const playerData = gameRoom.getPlayerData(user.id);
          
          // Update player position and state
          playerData.x = data.x;
          playerData.y = data.y;
          playerData.health = data.health;
          playerData.score = data.score;
          
          // Broadcast to opponent
          const opponentSocketId = gameRoom.player1.id === user.id ? 
            gameRoom.player2.socketId : gameRoom.player1.socketId;
          
          io.to(opponentSocketId).emit('opponent-update', {
            x: data.x,
            y: data.y,
            health: data.health,
            score: data.score,
            missiles: data.missiles
          });
        }
      }
    }
  });

  // Missile fired
  socket.on('missile-fired', (missileData) => {
    const user = connectedUsers.get(socket.id);
    if (user && user.currentRoom) {
      const gameRoom = gameRooms.get(user.currentRoom);
      if (gameRoom) {
        const opponentSocketId = gameRoom.player1.id === user.id ? 
          gameRoom.player2.socketId : gameRoom.player1.socketId;
        
        io.to(opponentSocketId).emit('opponent-missile', missileData);
      }
    }
  });

  // Player died
  socket.on('player-died', () => {
    const user = connectedUsers.get(socket.id);
    if (user && user.currentRoom) {
      const gameRoom = gameRooms.get(user.currentRoom);
      if (gameRoom) {
        const playerData = gameRoom.getPlayerData(user.id);
        const opponentData = gameRoom.getOpponentData(user.id);
        
        playerData.alive = false;
        gameRoom.gameState = 'finished';

        // Determine winner
        const winner = gameRoom.player1.id === user.id ? gameRoom.player2 : gameRoom.player1;
        const loser = user;

        winner.wins++;
        loser.losses++;
        
        // Update online players dictionary with new stats
        const onlineWinner = onlinePlayers.get(winner.id);
        const onlineLoser = onlinePlayers.get(loser.id);
        if (onlineWinner) {
          onlineWinner.wins = winner.wins;
          onlineWinner.losses = winner.losses;
        }
        if (onlineLoser) {
          onlineLoser.wins = loser.wins;
          onlineLoser.losses = loser.losses;
        }

        // Notify both players of game end
        io.to(gameRoom.id).emit('game-ended', {
          winner: {
            id: winner.id,
            name: winner.name,
            score: opponentData.score
          },
          loser: {
            id: loser.id,
            name: loser.name,
            score: playerData.score
          }
        });

        // Clean up
        setTimeout(() => {
          endGame(gameRoom.id);
        }, 5000);
      }
    }
  });

  // Leave game
  socket.on('leave-game', () => {
    const user = connectedUsers.get(socket.id);
    if (user && user.currentRoom) {
      endGame(user.currentRoom);
    }
  });

  // Disconnect handling
  socket.on('disconnect', () => {
    console.log('User disconnected:', socket.id);
    const user = connectedUsers.get(socket.id);
    
    if (user) {
      // If user was in a game, end it
      if (user.currentRoom) {
        const gameRoom = gameRooms.get(user.currentRoom);
        if (gameRoom) {
          const opponentSocketId = gameRoom.player1.id === user.id ? 
            gameRoom.player2.socketId : gameRoom.player1.socketId;
          
          io.to(opponentSocketId).emit('opponent-disconnected');
          endGame(user.currentRoom);
        }
      }
      
      // Remove from online players dictionary and broadcast player-left message
      onlinePlayers.delete(user.id);
      io.emit('player-left', {
        playerId: user.id,
        playerName: user.name
      });
      
      connectedUsers.delete(socket.id);
      broadcastOnlineUsers();
    }
  });
});

// Helper functions
function broadcastOnlineUsers() {
  const onlineUsers = Array.from(connectedUsers.values())
    .filter(user => !user.inGame)
    .map(user => ({
      id: user.id,
      name: user.name,
      email: user.email,
      wins: user.wins,
      losses: user.losses
    }));
  
  io.emit('online-users-updated', onlineUsers);
}

function endGame(roomId) {
  const gameRoom = gameRooms.get(roomId);
  if (gameRoom) {
    // Update user states
    if (connectedUsers.has(gameRoom.player1.socketId)) {
      gameRoom.player1.inGame = false;
      gameRoom.player1.currentRoom = null;
      
      // Update online players dictionary
      const onlinePlayer1 = onlinePlayers.get(gameRoom.player1.id);
      if (onlinePlayer1) onlinePlayer1.inGame = false;
    }
    if (connectedUsers.has(gameRoom.player2.socketId)) {
      gameRoom.player2.inGame = false;
      gameRoom.player2.currentRoom = null;
      
      // Update online players dictionary
      const onlinePlayer2 = onlinePlayers.get(gameRoom.player2.id);
      if (onlinePlayer2) onlinePlayer2.inGame = false;
    }
    
    // Remove from game rooms
    gameRooms.delete(roomId);
    
    // Update online users list
    broadcastOnlineUsers();
  }
}

// Clean up old invitations (every 5 minutes)
setInterval(() => {
  const now = Date.now();
  for (const [invitationId, invitation] of invitations.entries()) {
    if (now - invitation.timestamp > 300000) { // 5 minutes
      invitations.delete(invitationId);
    }
  }
}, 300000);

// API endpoint to get current online players (for debugging/monitoring)
app.get('/api/online-players', (req, res) => {
  const players = Array.from(onlinePlayers.values()).map(player => ({
    playerId: player.playerId,
    playerName: player.playerName,
    email: player.email,
    wins: player.wins,
    losses: player.losses,
    inGame: player.inGame
  }));
  res.json({
    total: players.length,
    players: players
  });
});

// Real-time player status update function
function broadcastPlayerStatusChange(playerId, status) {
  const player = onlinePlayers.get(playerId);
  if (player) {
    io.emit('player-status-changed', {
      playerId: playerId,
      playerName: player.playerName,
      status: status, // 'online', 'in-game', 'offline'
      inGame: player.inGame
    });
  }
}

// Enhanced online users broadcasting with real-time updates
function broadcastOnlineUsersRealtime() {
  const onlineUsers = Array.from(onlinePlayers.values())
    .filter(player => !player.inGame)
    .map(player => ({
      id: player.playerId,
      name: player.playerName,
      email: player.email,
      wins: player.wins,
      losses: player.losses
    }));
  
  io.emit('online-users-updated-realtime', {
    players: onlineUsers,
    totalOnline: onlinePlayers.size,
    availableForGame: onlineUsers.length
  });
}

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => {
  console.log(`Multiplayer server running on port ${PORT}`);
});
