import mongoose from 'mongoose';
const { Schema } = mongoose; // Destructure Schema from mongoose

// Define the schema for an Event document
const eventSchema = new Schema({
  // --- Core Event Details ---
  name: {
    type: String, // Data type is String
    required: [true, 'Event name is required.'], // Field is mandatory, with custom error message
    trim: true // Automatically remove leading/trailing whitespace
  },
  description: {
    type: String // Optional description of the event
  },
  startDate: {
    type: Date, // Data type is Date
    required: [true, 'Start date is required.'] // Field is mandatory
  },
  endDate: {
    type: Date, // Data type is Date
    required: [true, 'End date is required.'] // Field is mandatory
  },
  location: {
    type: String, // Physical location of the event
    trim: true // Automatically remove leading/trailing whitespace
  },
  coverPhoto: {
    type: String // URL or path to the event's cover image
  },
  isPrivate: {
    type: Boolean, // Flag to indicate if the event is private or public
    default: false // Defaults to public if not specified
  },

  // --- User Relationships ---
  // Array of User ObjectIds representing the event organizers
  organizers: [{
    type: Schema.Types.ObjectId, // Mongoose ObjectId type for referencing another document
    ref: 'User', // Specifies that these ObjectIds refer to documents in the 'User' collection
    required: true // At least one organizer is required
  }],
  // Array of User ObjectIds representing the event participants (attendees)
  participants: [{
    type: Schema.Types.ObjectId, // Mongoose ObjectId type
    ref: 'User' // Links to the 'User' collection
  }],

  // --- Feature Links ---
  // Optional reference to a Group if the event was created within one
  group: {
    type: Schema.Types.ObjectId, // Mongoose ObjectId type
    ref: 'Group', // Links to the 'Group' collection
    default: null // Defaults to null if not associated with a group
  },
  // Reference to the associated DiscussionThread document for this event
  discussionThread: {
    type: Schema.Types.ObjectId, // Mongoose ObjectId type
    ref: 'DiscussionThread' // Links to the 'DiscussionThread' collection
  },

  // --- Feature Toggles (Booleans to enable/disable bonus features) ---
  shoppingListEnabled: {
    type: Boolean,
    default: false // Shopping list feature is disabled by default
  },
  carpoolingEnabled: { // Corrected typo: removed '$' prefix
    type: Boolean,
    default: false // Carpooling feature is disabled by default
  }
}, {
  // --- Schema Options ---
  timestamps: true, // Automatically manage `createdAt` and `updatedAt` fields
  collection: 'events', // Explicitly set the name of the MongoDB collection
  versionKey: false // Disable Mongoose's default version key `__v`
});

// --- JSON Transformation ---
// Modify the output when the document is converted to JSON (e.g., in API responses)
eventSchema.set('toJSON', {
  transform: (doc, ret) => { // 'ret' is the plain object representation of the document
    ret.id = ret._id; // Rename the default `_id` field to `id` for API consistency
    delete ret._id;   // Remove the original `_id` field
    // Note: __v is removed due to versionKey: false option above
    return ret; // Return the transformed object
  }
});

// Export the schema so it can be used to create a Mongoose model
export default eventSchema;