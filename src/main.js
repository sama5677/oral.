import 'dotenv/config';
import express from "express";
import { createServer } from "http";
import { Server } from "socket.io";
import { database_connection } from "./DB/connection.js";
import routerHandler from "./utils/router-handler.utils.js";
import { initializeChatSocket } from "./Services/socket.service.js";
import cors from "cors";
import path from "path";
import { fileURLToPath } from "url";

console.log('main.js: loading environment and starting bootstrap');
// Masked secret debug helper (dev only)
const maskSecret = (s = "") => {
    try {
        if (!s) return { set: false, len: 0 };
        const len = s.length;
        const prefix = s.slice(0, 4);
        const suffix = s.slice(-4);
        return { set: true, len, prefix, suffix };
    } catch (e) {
        return { set: false, len: 0 };
    }
};

const jwtSecretInfo = maskSecret(process.env.JWT_SECRET);
const jwtLoginInfo = maskSecret(process.env.JWT_SECRET_LOGIN);
const jwtRefreshInfo = maskSecret(process.env.JWT_SECRET_REFRESH);
console.info('[env-debug] JWT_SECRET set:', jwtSecretInfo.set, 'len:', jwtSecretInfo.len, jwtSecretInfo.set ? `pref:${jwtSecretInfo.prefix} suf:${jwtSecretInfo.suffix}` : '');
console.info('[env-debug] JWT_SECRET_LOGIN set:', jwtLoginInfo.set, 'len:', jwtLoginInfo.len, jwtLoginInfo.set ? `pref:${jwtLoginInfo.prefix} suf:${jwtLoginInfo.suffix}` : '');
console.info('[env-debug] JWT_SECRET_REFRESH set:', jwtRefreshInfo.set, 'len:', jwtRefreshInfo.len, jwtRefreshInfo.set ? `pref:${jwtRefreshInfo.prefix} suf:${jwtRefreshInfo.suffix}` : '');

// Resolve __dirname in ES module
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const bootstrap = async () => {
    console.log('main.js: bootstrap() start');
    const app = express();

    // Create HTTP server for Socket.IO
    const httpServer = createServer(app);
    const io = new Server(httpServer, {
        cors: {
            origin: "*",
            methods: ["GET", "POST"],
        },
    });

    app.use(cors({ origin: "*" }));
    app.use(express.json());

    // ✅ Serve static files from the 'public' folder
    app.use(express.static("public"));
    // Serve uploaded files under /uploads (from src/uploads)
    app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

    // Attach io instance to app for use in routes if needed
    app.set('io', io);

    const dbConnected = await database_connection();
    if (!dbConnected) {
        console.warn(
            'Warning: Database connection failed. Server will continue, but DB-dependent routes may fail.'
        );
    }

    routerHandler(app);

    // Initialize Socket.IO chat events
    initializeChatSocket(io);
    console.log('Socket.IO chat service initialized');

    const port = process.env.PORT || 3000;
    httpServer.listen(port, () => {
        console.log(`Server is running on port ${port}!`);
    });
    console.log('main.js: bootstrap() end');
};

export default bootstrap;
