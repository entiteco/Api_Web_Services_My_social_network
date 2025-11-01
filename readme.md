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

This is the proposed API design based on the project specifications. Most routes (except `register` and `login`) require a valid `Authorization: Bearer <token>` header.

### 1. Users & Authentication

#### User Self-Service

Routes for users to manage their own accounts. All require authentication except register and login.

* `POST /users/register`: Create a new user account.
* `POST /users/login`: Authenticate a user and receive a JWT.
* `GET /users/me`: Get the profile of the currently logged-in user.
* `PUT /users/me`: Update the profile of the currently logged-in user.

#### Admin Management

Routes for managing all users. (Note: These routes require authentication and should ideally be protected by an admin-only authorization check).

* `GET /users`: Get a list of all users in the database.
* `GET /users/:id`: Get a specific user by their ID.
* `PUT /users/:id`: Update a specific user's information by their ID.
* `DELETE /users/:id`: Delete a specific user by their ID.

### 2. Groups

#### Group Management

Routes for creating and managing group details.

* `POST /groups`: Create a new group (requires auth). The creator becomes the first admin/member.
* `GET /groups`: Get a list of all **public** groups.
* `GET /groups/:id`: Get detailed information for a specific group. Access is restricted for private/secret groups.
* `PUT /groups/:id`: Update a group's details (Admin only).
* `DELETE /groups/:id`: Delete a group (Admin only).

#### Member Management

Routes for joining, leaving, and viewing group members.

* `GET /groups/:id/members`: List all members of a group.
* `POST /groups/:id/join`: Request to join a **public** group.
* `POST /groups/:id/leave`: Leave a group.

#### Group Discussion

Routes related to the built-in discussion thread for a group.

* `GET /groups/:id/messages`: Get all messages from the group's discussion thread.
* `POST /groups/:id/messages`: Post a new message to the group's discussion thread.

### 3. Events

Routes for creating, managing, and participating in events.

* `POST /events`: Create a new standalone event.
* `POST /groups/:groupId/events`: Create a new event linked to a group (auto-invites members).
* `GET /events`: Get a list of all public events.
* `GET /events/:id`: Get detailed information for a specific event.
* `PUT /events/:id`: Update an event's details (Organizer only).
* `DELETE /events/:id`: Cancel an event (Organizer only).
* `POST /events/:id/join`: RSVP or join an event as a participant.

### 4. Discussion Threads

Routes for interacting with event/group discussion threads and managing messages.

* `GET /groups/:id/messages`: Get all messages for a group's discussion thread.
* `POST /groups/:id/messages`: Post a new message in a group's thread.
* `POST /events/:id/messages`: Post a new message in an event's thread.
* `GET /events/:id/messages`: Get all messages for an event's discussion thread.
* `PUT /thread/messages/:messageId`: Edit a message (Author only).
* `DELETE /thread/messages/:messageId`: Delete a message (Author or Admin/Organizer).

### 5. Photo Albums

Routes for managing event photo albums, uploading photos, and commenting.

* `GET /events/:eventId/albums`: Get all photo albums for a specific event.
* `POST /events/:eventId/albums`: Create a new photo album for an event (Organizer or participant).
* `GET /albums/:albumId`: Get details and all photos for a specific album.
* `POST /albums/:albumId/photos`: Upload one or more photos to a specific album (Participant only).
* `DELETE /photos/:photoId`: Delete a photo (Author or Organizer).
* `POST /photos/:photoId/comments`: Add a comment to a photo.
* `GET /photos/:photoId/comments`: Get all comments for a photo.

### 6. Polls

Routes for creating, managing, and participating in event polls.

* `GET /events/:eventId/polls`: Get all polls for an event.
* `POST /events/:eventId/polls`: Create a new poll (Organizer only).
* `GET /polls/:pollId`: Get a specific poll with its questions and answer options.
* `DELETE /polls/:pollId`: Delete a poll (Organizer only).
* `POST /polls/:pollId/vote`: Submit a vote for a poll (Participant only).

### 7. Ticketing

Routes for managing event ticket types, purchasing tickets, and viewing attendees.

* `GET /events/:eventId/ticket-types`: List all available ticket types for a public event.
* `POST /events/:eventId/ticket-types`: Create a new ticket type (Organizer only).
* `PUT /ticket-types/:typeId`: Update a ticket type (Organizer only).
* `DELETE /ticket-types/:typeId`: Delete a ticket type (Organizer only).
* `POST /events/:eventId/purchase`: "Purchase" a ticket (acquires one ticket of a specific type).
* `GET /events/:eventId/attendees`: List all registered ticket holders (Organizer only).

### 8. Bonus Features (Shopping List & Carpooling)

#### Shopping List

Routes for managing a collaborative event shopping list.

* `GET /events/:eventId/shopping-list`: Get the complete shopping list for an event.
* `POST /events/:eventId/shopping-list`: Add a new item to the shopping list (requires auth).
* `PUT /shopping-list/:itemId`: Update an item you added (e.g., change quantity or arrival time).
* `DELETE /shopping-list/:itemId`: Remove an item you added (Author or Organizer only).

#### Carpooling (Ridesharing)

Routes for offering and viewing carpool rides for an event.

* `GET /events/:eventId/carpool-offers`: Get all carpool rides offered for an event.
* `POST /events/:eventId/carpool-offers`: Offer a new ride for the event (requires auth).
* `PUT /carpooling/:rideId`: Update a ride you offered (Author only).
* `DELETE /carpooling/:rideId`: Cancel a ride you offered (Author or Organizer).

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

## License

This project is licensed under the  **ISC License** .


Project by Kévin HEUGAS.
