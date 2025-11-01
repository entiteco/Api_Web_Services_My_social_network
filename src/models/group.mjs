import mongoose from 'mongoose';
const { Schema } = mongoose; // Destructure Schema from mongoose

// Define the schema for a Group document
const groupSchema = new Schema({
  // --- Core Group Details ---
  name: {
    type: String,
    required: true, // Group name is mandatory
    trim: true // Added: Remove whitespace
  },
  description: {
    type: String, // Optional description of the group
    trim: true // Added: Good practice for descriptions too
  },
  icon: {
    type: String // URL or path to the group's icon image
  },
  coverPhoto: {
    type: String // URL or path to the group's cover photo
  },
  // Type of group, controlling visibility and membership rules
  groupType: {
    type: String,
    enum: ['public', 'private', 'secret'], // Restricts the value to one of these options
    required: true // Group type must be specified
  },

  // --- User Relationships ---
  // Array of User ObjectIds representing the group administrators
  admins: [{
    type: Schema.Types.ObjectId, // Mongoose ObjectId type for referencing another document
    ref: 'User', // Specifies that these ObjectIds refer to documents in the 'User' collection
    required: true // At least one admin is required (enforced also by controller logic)
  }],
  // Array of User ObjectIds representing the group members
  members: [{
    type: Schema.Types.ObjectId, // Mongoose ObjectId type
    ref: 'User' // Links to the 'User' collection
  }],

  // --- Group Settings ---
  // Object containing various settings/permissions for the group
  settings: {
    // Flag to control if regular members can post messages in the discussion thread
    membersCanPost: { type: Boolean, default: true }, // Defaults to true (members can post)
    // Flag to control if regular members can create events within the group
    membersCanCreateEvents: { type: Boolean, default: false } // Defaults to false (members cannot create events)
  },

  // --- Feature Links ---
  // Reference to the associated DiscussionThread document for this group
  discussionThread: {
    type: Schema.Types.ObjectId, // Mongoose ObjectId type
    ref: 'DiscussionThread' // Links to the 'DiscussionThread' collection
  }
}, {
  // --- Schema Options ---
  timestamps: true, // Automatically manage `createdAt` and `updatedAt` fields
  collection: 'groups', // Explicitly set the name of the MongoDB collection for these documents
  versionKey: false // Added: Disables the __v version key
});

// Export the schema so it can beG used to create a Mongoose model
export default groupSchema;