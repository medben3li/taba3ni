import express from "express";
import { createServer as createViteServer } from "vite";
import { WebSocketServer, WebSocket } from "ws";
import Database from "better-sqlite3";
import { createServer } from "http";
import path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const db = new Database("nexus.db");

// Initialize Database
db.exec(`
  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    username TEXT UNIQUE,
    display_name TEXT,
    avatar TEXT,
    banner TEXT,
    bio TEXT,
    region TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS posts (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER,
    content TEXT,
    media_url TEXT,
    media_type TEXT, -- 'IMAGE', 'VIDEO', 'FILE'
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    likes_count INTEGER DEFAULT 0,
    FOREIGN KEY(user_id) REFERENCES users(id)
  );

  CREATE TABLE IF NOT EXISTS comments (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    post_id INTEGER,
    user_id INTEGER,
    content TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY(post_id) REFERENCES posts(id),
    FOREIGN KEY(user_id) REFERENCES users(id)
  );

  CREATE TABLE IF NOT EXISTS notifications (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER,
    from_user_id INTEGER,
    type TEXT, -- 'LIKE', 'COMMENT', 'FOLLOW'
    post_id INTEGER,
    is_read INTEGER DEFAULT 0,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY(user_id) REFERENCES users(id),
    FOREIGN KEY(from_user_id) REFERENCES users(id)
  );
`);

// Seed a default user if none exists
const userCount = db.prepare("SELECT COUNT(*) as count FROM users").get() as { count: number };
if (userCount.count === 0) {
  db.prepare("INSERT INTO users (username, display_name, avatar, banner, bio, region) VALUES (?, ?, ?, ?, ?, ?)").run(
    "NexusExplorer",
    "Nexus Explorer",
    "https://picsum.photos/seed/nexus/200/200",
    "https://picsum.photos/seed/nexus-banner/800/200",
    "Exploring the digital frontier of Nexus.",
    "Nexus City"
  );
}

const app = express();
app.use(express.json());

const server = createServer(app);
const wss = new WebSocketServer({ server });

// WebSocket broadcast
const broadcast = (data: any) => {
  wss.clients.forEach((client) => {
    if (client.readyState === WebSocket.OPEN) {
      client.send(JSON.stringify(data));
    }
  });
};

// API Routes
app.get("/api/user/:id", (req, res) => {
  const user = db.prepare("SELECT * FROM users WHERE id = ?").get(req.params.id);
  if (!user) return res.status(404).json({ error: "User not found" });
  res.json(user);
});

app.post("/api/user/:id", (req, res) => {
  const { id } = req.params;
  const { username, display_name, avatar, banner, bio, region } = req.body;
  
  try {
    db.prepare(`
      UPDATE users 
      SET username = ?, display_name = ?, avatar = ?, banner = ?, bio = ?, region = ?
      WHERE id = ?
    `).run(username, display_name, avatar, banner, bio, region, id);
    
    const updatedUser = db.prepare("SELECT * FROM users WHERE id = ?").get(id);
    res.json(updatedUser);
  } catch (error: any) {
    if (error.message.includes("UNIQUE constraint failed")) {
      return res.status(400).json({ error: "Username already taken" });
    }
    res.status(500).json({ error: "Failed to update profile" });
  }
});

app.post("/api/signup", (req, res) => {
  const { username, display_name, email, password } = req.body;
  // In a real app, we'd hash passwords and store email/password in a separate table
  try {
    const result = db.prepare(`
      INSERT INTO users (username, display_name, avatar, banner, bio, region) 
      VALUES (?, ?, ?, ?, ?, ?)
    `).run(
      username, 
      display_name || username, 
      `https://picsum.photos/seed/${username}/200/200`,
      `https://picsum.photos/seed/${username}-banner/800/200`,
      "New explorer in the Nexus.",
      "Unknown Region"
    );
    const newUser = db.prepare("SELECT * FROM users WHERE id = ?").get(result.lastInsertRowid);
    res.json(newUser);
  } catch (error: any) {
    if (error.message.includes("UNIQUE constraint failed")) {
      return res.status(400).json({ error: "Username already taken" });
    }
    res.status(500).json({ error: "Failed to create account" });
  }
});

app.get("/api/user/:id/posts", (req, res) => {
  const posts = db.prepare(`
    SELECT posts.*, users.username, users.avatar 
    FROM posts 
    JOIN users ON posts.user_id = users.id 
    WHERE posts.user_id = ?
    ORDER BY created_at DESC
  `).all(req.params.id);
  res.json(posts);
});

app.get("/api/notifications", (req, res) => {
  const notifications = db.prepare(`
    SELECT n.*, u.username as from_username, u.avatar as from_avatar
    FROM notifications n
    JOIN users u ON n.from_user_id = u.id
    ORDER BY created_at DESC
  `).all();
  res.json(notifications);
});

app.post("/api/notifications/read", (req, res) => {
  db.prepare("UPDATE notifications SET is_read = 1").run();
  res.json({ success: true });
});

app.get("/api/posts", (req, res) => {
  const posts = db.prepare(`
    SELECT posts.*, users.username, users.avatar 
    FROM posts 
    JOIN users ON posts.user_id = users.id 
    ORDER BY created_at DESC
  `).all();
  res.json(posts);
});

app.post("/api/posts", (req, res) => {
  const { content, media_url, media_type, user_id = 1 } = req.body;
  if (!content && !media_url) return res.status(400).json({ error: "Content or media is required" });

  const result = db.prepare("INSERT INTO posts (user_id, content, media_url, media_type) VALUES (?, ?, ?, ?)").run(user_id, content, media_url, media_type);
  const newPost = db.prepare(`
    SELECT posts.*, users.username, users.avatar 
    FROM posts 
    JOIN users ON posts.user_id = users.id 
    WHERE posts.id = ?
  `).get(result.lastInsertRowid);

  broadcast({ type: "POST_CREATED", payload: newPost });
  res.json(newPost);
});

app.delete("/api/posts/:id", (req, res) => {
  const { id } = req.params;
  db.prepare("DELETE FROM posts WHERE id = ?").run(id);
  broadcast({ type: "POST_DELETED", payload: { id: Number(id) } });
  res.json({ success: true });
});

app.post("/api/posts/:id/like", (req, res) => {
  const { id } = req.params;
  const post = db.prepare("SELECT * FROM posts WHERE id = ?").get(id) as any;
  if (!post) return res.status(404).json({ error: "Post not found" });

  db.prepare("UPDATE posts SET likes_count = likes_count + 1 WHERE id = ?").run(id);
  const updatedPost = db.prepare("SELECT * FROM posts WHERE id = ?").get(id);
  
  // Create notification for the post owner (if not the same person, but here we only have one user mostly)
  // For demo, we'll just create it anyway
  const notifResult = db.prepare(`
    INSERT INTO notifications (user_id, from_user_id, type, post_id) 
    VALUES (?, ?, ?, ?)
  `).run(post.user_id, 1, 'LIKE', id);

  const newNotif = db.prepare(`
    SELECT n.*, u.username as from_username, u.avatar as from_avatar
    FROM notifications n
    JOIN users u ON n.from_user_id = u.id
    WHERE n.id = ?
  `).get(notifResult.lastInsertRowid);

  broadcast({ type: "POST_LIKED", payload: { id: Number(id), likes_count: (updatedPost as any).likes_count } });
  broadcast({ type: "NOTIFICATION_CREATED", payload: newNotif });
  
  res.json(updatedPost);
});

// Vite middleware for development
if (process.env.NODE_ENV !== "production") {
  const vite = await createViteServer({
    server: { middlewareMode: true },
    appType: "spa",
  });
  app.use(vite.middlewares);
} else {
  app.use(express.static(path.join(__dirname, "dist")));
  app.get("*", (req, res) => {
    res.sendFile(path.join(__dirname, "dist", "index.html"));
  });
}

const PORT = 3000;
server.listen(PORT, "0.0.0.0", () => {
  console.log(`Server running on http://localhost:${PORT}`);
});
