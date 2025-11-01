// src/controllers/routes.mjs

// Import controller classes for each feature/resource
import Users from './users.mjs';           // Handles user registration, login, profile management
import Groups from './groups.mjs';         // Handles group creation, membership, details, messages
import Events from './events.mjs';         // Handles event creation, details, participation, messages, bonus features
import PhotoAlbums from './photoAlbums.mjs'; // Handles photo uploads, viewing photos, commenting on photos
import Polls from './polls.mjs';           // Handles poll creation, viewing polls, submitting responses
import Ticketing from './ticketing.mjs';   // Handles ticket type creation and ticket purchasing
import Messages from './messages.mjs';     // Handles update and delete discussions threads messages

// Export all imported controllers in a single object
export default {
  Users,       // Make Users controller available
  Groups,      // Make Groups controller available
  Events,      // Make Events controller available
  PhotoAlbums, // Make PhotoAlbums controller available
  Polls,       // Make Polls controller available
  Ticketing,   // Make Ticketing controller available
  Messages     // Make Messages controller available
};