// src/config/config.mjs
import 'dotenv/config'; // Ensures .env variables are loaded at the start

const config = {
  // Configuration for the development environment
  development: {
    // Read the port from .env, or default to 3000
    port: process.env.PORT || 3000,

    // Read the MongoDB connection string from .env
    mongodb: process.env.MONGO_URI,

    // The URL of your frontend for CORS settings
    // (Adjust this port if your frontend runs on a different one)
    frontendURL: 'http://localhost:3000'
  },

  // Configuration for the production environment (when you deploy the site)
  production: {
    // Read the port from environment variables (usually set by the hosting provider)
    port: process.env.PORT,

    // Read the MongoDB connection string from environment variables
    mongodb: process.env.MONGO_URI,

    // The URL of your live frontend application
    frontendURL: 'https://your-production-site.com'
  }
};

// Export the config object to be used by other parts of the application
export default config;