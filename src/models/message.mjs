import mongoose from 'mongoose';
const { Schema } = mongoose; // Destructure Schema from mongoose

// Define the schema for a Message document within a discussion thread
const messageSchema = new Schema({
  // --- Core Message Fields ---

  // Reference to the DiscussionThread document this message belongs to
  thread: {
    type: Schema.Types.ObjectId, // Mongoose ObjectId type for referencing another document
    ref: 'DiscussionThread', // Specifies that this ObjectId refers to a document in the 'DiscussionThread' collection
    required: true, // A message must belong to a thread
    index: true // Creates an index on this field for faster querying of messages by thread
  },
  // Reference to the User document who authored this message (member, admin, organizer)
  author: {
    type: Schema.Types.ObjectId, // Mongoose ObjectId type
    ref: 'User', // Links to the 'User' collection
    required: true // A message must have an author
  },
  // The actual text content of the message
  content: {
    type: String,
    required: [true, 'Message content cannot be empty.'], // Mandatory, with a custom error message
    trim: true // Automatically remove leading/trailing whitespace
  },
  // Optional reference to another Message document if this message is a reply
  parentMessage: {
    type: Schema.Types.ObjectId, // Mongoose ObjectId type
    ref: 'Message', // Links back to the 'Message' collection (self-reference)
    default: null // Defaults to null if it's not a reply
  }
}, {
  // --- Schema Options ---

  timestamps: true, // Automatically manage `createdAt` and `updatedAt` fields
  collection: 'messages' // Explicitly set the name of the MongoDB collection for these documents
  // Consider adding versionKey: false if the __v field is not needed
});

// --- JSON Transformation ---
// Modify the output when the document is converted to JSON (e.g., in API responses)
messageSchema.set('toJSON', {
  transform: (doc, ret) => { // 'ret' is the plain object representation of the document
    ret.id = ret._id; // Rename the default `_id` field to `id` for API consistency
    delete ret._id;   // Remove the original `_id` field
    // Consider removing __v if not using versionKey: false
    // delete ret.__v;
    return ret; // Return the transformed object
  }
});

// Export the schema so it can be used to create a Mongoose model
export default messageSchema;