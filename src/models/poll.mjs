import mongoose from 'mongoose';
const { Schema } = mongoose; // Destructure Schema from mongoose

// --- Sub-schema Definition ---
// Define a sub-schema for individual questions embedded within a Poll document
const questionSchema = new Schema({
  // The text of the question
  text: {
    type: String,
    required: [true, 'Question text is required.'], // Mandatory, with custom error message
    trim: true // Automatically remove leading/trailing whitespace
  },
  // An array of possible answer choices for the question
  choices: [{
    type: String,
    required: true, // Each choice must be a non-empty string
    trim: true // Automatically remove leading/trailing whitespace from choices
    // Consider adding a validation rule to ensure at least 2 choices per question
  }]
}, {
  // Sub-schema options
  _id: true // Explicitly ensure Mongoose assigns a unique _id to each question subdocument
});

// --- Main Schema Definition ---
// Define the main schema for a Poll document
const pollSchema = new Schema({
  // Reference to the Event document this poll belongs to
  event: {
    type: Schema.Types.ObjectId, // Mongoose ObjectId type for referencing another document
    ref: 'Event', // Specifies that this ObjectId refers to a document in the 'Event' collection
    required: true, // A poll must be associated with an event
    index: true // Creates an index on this field for faster querying of polls by event
  },
  // Reference to the User document (organizer) who created this poll
  creator: {
    type: Schema.Types.ObjectId, // Mongoose ObjectId type
    ref: 'User', // Links to the 'User' collection
    required: true // A poll must have a creator
  },
  // The title or main topic of the poll (e.g., "Vote for the next activity")
  title: {
    type: String,
    required: [true, 'Poll title is required.'], // Mandatory, with custom error message
    trim: true // Automatically remove leading/trailing whitespace
  },
  // An array embedding question documents using the questionSchema defined above
  questions: {
    type: [questionSchema], // Specifies an array where each element must match questionSchema
    required: true, // The questions array itself is mandatory
    // Custom validation function to ensure the array is not empty
    validate: [
        (v) => Array.isArray(v) && v.length > 0, // Validator function checks if it's an array with at least one element
        'Poll must have at least one question.' // Custom error message if validation fails
    ]
  }
}, {
  // --- Schema Options ---
  timestamps: true, // Automatically manage `createdAt` and `updatedAt` fields
  collection: 'polls' // Explicitly set the name of the MongoDB collection for these documents
  // Consider adding versionKey: false if the __v field is not needed
});

// --- JSON Transformation ---
// Modify the output when the document is converted to JSON (e.g., in API responses)
pollSchema.set('toJSON', {
  transform: (doc, ret) => { // 'ret' is the plain object representation of the document
    ret.id = ret._id; // Rename the default `_id` field to `id` for the main poll document
    delete ret._id;   // Remove the original `_id` field
    // Also transform the embedded question subdocuments
    if (ret.questions) {
      ret.questions.forEach(q => { // Iterate through each question in the array
        q.id = q._id; // Rename the question's `_id` to `id`
        delete q._id; // Remove the question's original `_id`
        // Consider removing question.__v if not needed and if _id:true doesn't disable it
      });
    }
    // Consider removing poll.__v if not using versionKey: false
    // delete ret.__v;
    return ret; // Return the transformed poll object
  }
});

// Export the schema so it can be used to create a Mongoose model
export default pollSchema;