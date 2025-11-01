import mongoose from 'mongoose';
const { Schema } = mongoose; // Destructure Schema from mongoose

// Define the schema for a Ticket Type document, representing a category of tickets for an event
const ticketTypeSchema = new Schema({
  // --- Core Ticket Type Fields ---

  // Reference to the Event document this ticket type belongs to
  event: {
    type: Schema.Types.ObjectId, // Mongoose ObjectId type for referencing another document
    ref: 'Event', // Specifies that this ObjectId refers to a document in the 'Event' collection
    required: true, // A ticket type must be associated with an event
    index: true // Creates an index on this field for faster querying of ticket types by event
  },
  // The name of the ticket type (e.g., "General Admission", "VIP", "Early Bird")
  name: {
    type: String,
    required: [true, 'Ticket type name is required.'], // Mandatory, with a custom error message
    trim: true // Automatically remove leading/trailing whitespace
  },
  // The price for one ticket of this type
  price: {
    type: Number,
    required: [true, 'Ticket price is required.'], // Mandatory, with a custom error message
    min: [0, 'Price cannot be negative.'] // Sets a minimum value constraint (0) with a custom error message
  },
  // The total number of tickets initially available for this type
  quantity: {
    type: Number,
    required: [true, 'Ticket quantity is required.'], // Mandatory, with a custom error message
    min: [1, 'Quantity must be at least 1.'] // Sets a minimum value constraint (1) with a custom error message
  },
  // A counter for how many tickets of this type have been sold
  // This is updated atomically during the purchase process
  soldCount: {
    type: Number,
    default: 0 // Starts at 0 when the ticket type is created
  }
}, {
  // --- Schema Options ---

  timestamps: true, // Automatically manage `createdAt` and `updatedAt` fields
  collection: 'ticket_types' // Explicitly set the name of the MongoDB collection
  // Consider adding versionKey: false if the __v field is not needed
});

// --- JSON Transformation ---
// Modify the output when the document is converted to JSON (e.g., in API responses)
ticketTypeSchema.set('toJSON', {
  transform: (doc, ret) => { // 'ret' is the plain object representation of the document
    ret.id = ret._id; // Rename the default `_id` field to `id` for API consistency
    delete ret._id;   // Remove the original `_id` field
    // Consider removing __v if not using versionKey: false
    // delete ret.__v;
    return ret; // Return the transformed object
  }
});

// Export the schema so it can be used to create a Mongoose model
export default ticketTypeSchema