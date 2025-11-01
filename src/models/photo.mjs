import mongoose from 'mongoose';
const { Schema } = mongoose; // Destructure Schema from mongoose

// Define a sub-schema for comments embedded within a Photo document
const commentSchema = new Schema({
  // Reference to the User who authored the comment
  author: {
    type: Schema.Types.ObjectId, // Mongoose ObjectId type for referencing another document
    ref: 'User', // Specifies that this ObjectId refers to a document in the 'User' collection
    required: true // A comment must have an author
  },
  // The text content of the comment
  text: {
    type: String,
    required: true, // Comment text cannot be empty
    trim: true // Automatically remove leading/trailing whitespace
  }
}, {
  // Sub-schema options
  timestamps: true // Automatically add `createdAt` and `updatedAt` to each comment
});

// Define the main schema for a Photo document
const photoSchema = new Schema({
  // --- Core Photo Fields ---

  // Reference to the PhotoAlbum document this photo belongs to
  album: {
    type: Schema.Types.ObjectId, // Mongoose ObjectId type
    ref: 'PhotoAlbum', // Links to the 'PhotoAlbum' collection
    required: true, // A photo must belong to an album
    index: true // Creates an index on this field for faster querying of photos by album
  },
  // Reference to the User document who uploaded this photo (must be a participant/organizer)
  uploader: {
    type: Schema.Types.ObjectId, // Mongoose ObjectId type
    ref: 'User', // Links to the 'User' collection
    required: true // A photo must have an uploader
  },
  // The URL where the image file is hosted/stored
  // (Assuming the API handles image upload separately and stores the resulting URL)
  url: {
    type: String,
    required: true // The image URL is mandatory
  },
  // An array embedding comment documents using the commentSchema defined above
  // Allows for zero or more comments directly within the photo document
  comments: [commentSchema]
}, {
  // --- Schema Options ---

  timestamps: true, // Automatically manage `createdAt` and `updatedAt` fields for the photo
  collection: 'photos' // Explicitly set the name of the MongoDB collection
  // Consider adding versionKey: false if the __v field is not needed
});

// --- JSON Transformation ---
// Modify the output when the document is converted to JSON (e.g., in API responses)
photoSchema.set('toJSON', {
  transform: (doc, ret) => { // 'ret' is the plain object representation of the document
    ret.id = ret._id; // Rename the default `_id` field to `id`
    delete ret._id;   // Remove the original `_id` field
    // Also transform the embedded comment subdocuments
    if (ret.comments) {
      ret.comments = ret.comments.map(comment => { // Iterate through each comment
        comment.id = comment._id; // Rename the comment's `_id` to `id`
        delete comment._id;       // Remove the comment's original `_id`
        // Consider removing comment.__v if not needed
        return comment; // Return the transformed comment
      });
    }
    // Consider removing photo.__v if not using versionKey: false
    // delete ret.__v;
    return ret; // Return the transformed photo object
  }
});

// Export the schema so it can be used to create a Mongoose model
export default photoSchema;