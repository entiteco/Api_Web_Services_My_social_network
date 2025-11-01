// src/models/photoAlbum.mjs
import mongoose from 'mongoose';
const { Schema } = mongoose; // Destructure Schema from mongoose

// Define the schema for a Photo Album document
const photoAlbumSchema = new Schema({
  // --- Core Fields ---

  // Reference to the Event document this album belongs to
  event: {
    type: Schema.Types.ObjectId, // Mongoose ObjectId type for referencing another document
    ref: 'Event', // Specifies that this ObjectId refers to a document in the 'Event' collection
    required: true // An album must be associated with an event
    // NO 'unique: true' HERE! (Allows multiple albums per event)
  },
  
  // ADD THESE FIELDS:
  // The name of the photo album (e.g., "Selfies", "Scenery")
  name: {
    type: String,
    required: [true, 'Album name is required.'], // Name is mandatory
    trim: true // Removes leading/trailing whitespace
  },
  // An optional description for the album
  description: {
    type: String,
    trim: true // Removes leading/trailing whitespace
  }
}, {
  // --- Schema Options ---

  timestamps: true, // Automatically manage `createdAt` and `updatedAt` fields
  collection: 'photo_albums', // Explicitly set the name of the MongoDB collection
  versionKey: false // Disables the __v version key from Mongoose
});

// Export the schema so it can be used to create a Mongoose model
export default photoAlbumSchema;