# My Social Network API

This is the backend API for a new social event and group management service. It provides a complete, secure, and scalable RESTful API built with Node.js, Express, and MongoDB.

This API handles all data management for users, groups, events, ticketing, internal discussions, photo albums, and more.

## Features

* **User Management:** Secure user registration and JWT-based authentication.
* **Group Management:** Create and manage public, private, or secret groups. Includes member management and admin roles.
* **Event Management:** Create detailed events, either standalone or associated with a group (which auto-invites group members).
* **Discussion Threads:** Dedicated discussion threads for both groups and events.
* **Photo Albums:** Event-specific photo albums where participants can upload photos and add comments.
* **Polls:** Organizers can create polls with multiple-choice questions for event participants.
* **Event Ticketing:** Built-in ticketing system for public events, allowing organizers to create and manage ticket types (paid or free) with set quantities.
* **Security:** Implements password hashing (`bcrypt`), rate limiting, secure HTTP headers (`helmet`), and CORS protection.

### Bonus Features

* **Shopping List:** A collaborative shopping list for events where participants can claim items they are bringing.
* **Carpooling (Ridesharing):** A system for event attendees to offer or find rides, specifying departure, price, and available seats.

## Tech Stack

* **Backend:** Node.js, Express.js
* **Database:** MongoDB (with Mongoose ODM)
* **Authentication:** `bcrypt` for password hashing, `jsonwebtoken` (JWT) for session management.
* **Security:** `helmet` (Secure HTTP headers), `cors` (Cross-Origin Resource Sharing), `express-rate-limit` (Brute-force/DoS protection).
* **Environment:** `dotenv` for environment variable management.
* **Modules:** ES Modules (`import`/`export` syntax).
* **Linting:** ESLint with recommended JavaScript rules.

---

## Prerequisites

Before you begin, ensure you have the following installed on your local machine:

* [Node.js](https://nodejs.org/en/) (v18.x or later recommended)
* [npm](https://www.npmjs.com/) (comes with Node.js)
* [MongoDB](https://www.mongodb.com/try/download/community) (a running instance, either locally or on a service like MongoDB Atlas)
* **SSL Certificates:** This server is configured to run on  **HTTPS** . You must have SSL certificate files (`.key` and `.crt`) available. For local development, you can generate self-signed certificates.

## Installation & Setup

**1. Clone the repository:**

```bash
git clone https://github.com/your-username/my-social-network-api.git
cd my-social-network-api
```

**2. Install dependencies:**

```bash
npm install
```

**3. Create SSL Directory: The server (`src/server.mjs`) expects SSL certificates in an `ssl/` directory at the project root.**

```bash
mkdir ssl
```

Place your `nginx.key` (or equivalent) and `nginx.crt` (or equivalent) files inside this `ssl/` folder.

**4. Set up Environment Variables: Create a `.env` file in the root of the project. This file stores your secret keys and configuration.**

```bash
touch .env
```

Add the following content to your `.env` file, replacing the placeholder values:

```
# Application Configuration
NODE_ENV=development
PORT=8443

# MongoDB Connection
# (Example for a local instance)
MONGODB_URI=mongodb://localhost:27017/mysocialnetwork

# Security
# (Generate a strong, random string for your JWT secret)
JWT_SECRET=your_super_secret_jwt_key_here

# Frontend URL (for CORS)
FRONTEND_URL=http://localhost:3000
```

---

## Running the Application

This application includes scripts for development, production, and linting.

* **Development Mode:**
  Runs the server with linting.

  ```bash
  npm run dev
  ```

The server will start on `https://localhost:3000` (or the port specified in your `.env`).

* **Production Mode:**
  Runs the server in production mode.

  ```bash
  npm run prod
  ```
* **Linting:**
  You can check the code for syntax and style issues separately

  ```bash
  # Check for linting errors
  npm run lint

  # Automatically fix linting errors
  npm run lint:fix
  ```

---

## API Endpoint Design

https://documenter.getpostman.com/view/41787216/2sBXc8p3pb

---

## Security

This API implements several security best practices:

* **Password Hashing:** User passwords are never stored in plaintext. They are hashed using `bcrypt` with a salt.
* **Secure Headers:** `helmet` is used to set various HTTP headers (e.g., `X-Content-Type-Options`, `Strict-Transport-Security`, `X-Frame-Options`) to prevent common web vulnerabilities.
* **Rate Limiting:** `express-rate-limit` is configured to prevent brute-force login attempts and API abuse.
* **CORS:** `cors` is configured to only accept requests from the whitelisted `FRONTEND_URL` specified in the `.env` file.
* **Data Validation:** Mongoose schemas enforce strict data validation, including required fields, minimum lengths, and email regex matching, to ensure data integrity.
* **JSON Sanitization:** `body-parser` and Mongoose validation help prevent NoSQL injection attacks.
* **HTTPS:** The server runs exclusively over HTTPS to encrypt all traffic.

---

## License

This project is licensed under the  **ISC License** .

Project by Kévin HEUGAS.
