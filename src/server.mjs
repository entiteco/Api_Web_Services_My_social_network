// src/server.mjs

// --- Core Dependencies ---
import express from 'express';
import mongoose from 'mongoose';
import https from 'https'; // For SSL/TLS
import fs from 'fs'; // File System (for reading SSL certs)
import path from 'path'; // For handling file paths
import { fileURLToPath } from 'url'; // Utility to get file path from 'import.meta.url'
import 'dotenv/config'; // Loads environment variables from .env file immediately

// --- Security Middlewares ---
import bodyParser from 'body-parser'; // Parses incoming request bodies
import compression from 'compression'; // Compresses response bodies (gzip)
import cors from 'cors'; // Enables Cross-Origin Resource Sharing
import helmet from 'helmet'; // Sets various security-related HTTP headers
import rateLimit from 'express-rate-limit'; // Basic rate-limiting middleware

// --- Route Controllers ---
import routes from './controllers/routes.mjs';

// --- Configuration ---
import config from './config/config.mjs';

// --- ES Module __dirname Workaround ---
// Required to simulate __dirname (directory name) behavior with ES modules
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

/**
 * Server class encapsulating the Express application
 */
const Server = class Server {
  constructor() {
    this.app = express();
    // Load configuration based on the NODE_ENV environment variable
    this.config = config[process.env.NODE_ENV] || config.development;
    // Placeholder for the Mongoose connection object
    this.connect = null;
  }

  /**
   * Connects to the MongoDB database
   */
  async dbConnect() {
    try {
      const host = this.config.mongodb; // Get connection string from config

      // Define connection options
      const options = {
        dbName: 'mysocialnetwork' // Explicitly specify the database name
      };

      // Create the Mongoose connection
      // Using createConnection is useful if you need multiple connections
      this.connect = await mongoose.createConnection(host, options);

      console.log('[SUCCESS] MongoDB connected successfully.');

      // --- Mongoose Connection Event Listeners ---
      // Listen for connection errors
      this.connect.on('error', (err) => {
        // Log: [ERROR] MongoDB connection error: ...
        console.error(`[ERROR] MongoDB connection error: ${err}`);
      });
      // Listen for disconnection
      this.connect.on('disconnected', () => {
        // Log: [WARN] MongoDB disconnected.
        console.warn('[WARN] MongoDB disconnected.');
      });
    } catch (err) {
      // Log: [FATAL] Could not connect to MongoDB: ...
      console.error(`[FATAL] Could not connect to MongoDB: ${err}`);
      process.exit(1); // Exit the application on fatal DB connection error
    }
  }

  /**
   * Applies security-focused middlewares
   */
  security() {
    // Sets various HTTP headers for security (e.g., CSP, XSS protection)
    this.app.use(helmet());
    // Disables the 'x-powered-by' header (minor security obscurity)
    this.app.disable('x-powered-by');
  }

  /**
   * Applies functional and request-handling middlewares
   */
  middleware() {
    // Configure CORS options
    const corsOptions = {
      // Allow requests only from the specified frontend URL
      origin: this.config.frontendURL || '*'
    };
    this.app.use(cors(corsOptions));

    // Enable gzip compression for responses
    this.app.use(compression());

    // Configure rate limiting
    const limiter = rateLimit({
      windowMs: 15 * 60 * 1000, // 15 minutes window
      max: 100, // Limit each IP to 100 requests per windowMs
      standardHeaders: true, // Return rate limit info in 'RateLimit-*' headers
      legacyHeaders: false, // Disable 'X-RateLimit-*' headers
      message: 'Too many requests from this IP, please try again after 15 minutes'
    });
    this.app.use(limiter); // Apply the rate limiter to all requests

    // Parse URL-encoded bodies (e.g., from forms)
    this.app.use(bodyParser.urlencoded({ extended: true }));
    // Parse JSON bodies (common for APIs)
    this.app.use(bodyParser.json());
  }

  /**
   * Initializes all API routes
   * Passes the app instance and the DB connection to the route controllers
   */
  routes() {
    // Instantiate and set up routes for different API resources
    new routes.Users(this.app, this.connect);
    new routes.Groups(this.app, this.connect);
    new routes.Events(this.app, this.connect);
    new routes.PhotoAlbums(this.app, this.connect);
    new routes.Polls(this.app, this.connect);
    new routes.Ticketing(this.app, this.connect);
    new routes.Messages(this.app, this.connect);

    // --- 404 Not Found Handler ---
    // This middleware catches any requests that didn't match a defined route
    this.app.use((req, res) => {
      res.status(404).json({
        code: 404,
        message: 'Not Found'
      });
    });
  }

  /**
   * Orchestrates the server startup sequence
   */
  async run() {
    try {
      // 1. Connect to the database
      await this.dbConnect();
      // 2. Apply security middlewares
      this.security();
      // 3. Apply functional middlewares
      this.middleware();
      // 4. Initialize API routes
      this.routes();

      // Configure HTTPS options
      // Uses paths relative to the project root (process.cwd())
      const httpsOptions = {
        key: fs.readFileSync(path.resolve(process.cwd(), 'ssl/nginx.key')),
        cert: fs.readFileSync(path.resolve(process.cwd(), 'ssl/nginx.crt'))
      };

      // 5. Start the HTTPS server
      https.createServer(httpsOptions, this.app).listen(this.config.port, () => {
        // Log: [SUCCESS] Server is running on https://localhost:PORT
        console.log(`[SUCCESS] Server is running on https://localhost:${this.config.port}`);
      });
    } catch (err) {
      // Log: [FATAL] Server startup failed: ...
      console.error(`[FATAL] Server startup failed: ${err}`);
      process.exit(1); // Exit if startup fails
    }
  }
};

export default Server;