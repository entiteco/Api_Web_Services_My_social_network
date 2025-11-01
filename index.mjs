// index.mjs

// 1. Load environment variables from .env file FIRST
import 'dotenv/config';

// 2. Import the Server class from the server.mjs file
import Server from './src/server.mjs';

// 3. Create a new instance of the Server
const server = new Server();

// 4. Run the server's main startup method
server.run();