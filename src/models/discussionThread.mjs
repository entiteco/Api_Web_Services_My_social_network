import mongoose from 'mongoose';
const { Schema } = mongoose;

// Define the schema for a discussion thread container
const discussionThreadSchema = new Schema({
  // --- Fields establishing the link to the parent resource ---

  // Reference to the Group this thread might belong to.
  // Only one of 'group' or 'event' should typically be set.
  group: {
    type: Schema.Types.ObjectId, // Mongoose ObjectId type for referencing another document
    ref: 'Group', // Specifies that this ObjectId refers to a document in the 'Group' collection
    default: null // Defaults to null if not linked to a group
  },
  // Reference to the Event this thread might belong to.
  event: {
    type: Schema.Types.ObjectId, // Mongoose ObjectId type
    ref: 'Event', // Specifies that this ObjectId refers to a document in the 'Event' collection
    default: null // Defaults to null if not linked to an event
  }
  // Note: No direct link to messages here; messages will link back to this thread's ID.
}, {
  // --- Schema Options ---

  timestamps: true, // Automatically manage `createdAt` and `updatedAt` fields
  collection: 'discussion_threads' // Explicitly set the name of the MongoDB collection
});

// Export the schema so it can be used to create a Mongoose model
export default discussionThreadSchema;