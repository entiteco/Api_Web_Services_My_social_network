import mongoose from 'mongoose';
const { Schema } = mongoose;

// Define the schema for a carpool offer
const carpoolOfferSchema = new Schema({
  // --- Fields defining the carpool offer ---

  // Reference to the Event this carpool offer is associated with
  event: {
    type: Schema.Types.ObjectId, // Mongoose ObjectId type for referencing another document
    ref: 'Event', // Specifies that this ObjectId refers to a document in the 'Event' collection
    required: true, // This field must be provided
    index: true // Creates an index on this field for faster querying of offers by event
  },
  // Reference to the User (participant) who is offering the ride (the driver)
  driver: {
    type: Schema.Types.ObjectId, // Mongoose ObjectId type
    ref: 'User', // Links to the 'User' collection
    required: true // This field must be provided
  },
  // The starting location address or description for the carpool
  departureLocation: {
    type: String,
    required: [true, 'Departure location is required.'], // Mandatory, with a custom error message if missing
    trim: true // Automatically remove leading/trailing whitespace
  },
  // The scheduled departure time (e.g., "18:00", "ASAP")
  departureTime: {
    type: String, // Using String for flexibility, could also use Date for more precise time handling
    required: [true, 'Departure time is required.'] // Mandatory, with a custom error message
  },
  // The proposed price per passenger for the ride
  price: {
    type: Number,
    required: [true, 'Price is required.'], // Mandatory, with a custom error message
    min: [0, 'Price cannot be negative.'] // Sets a minimum value constraint (0) with a custom error message
  },
  // The number of seats available for passengers (excluding the driver)
  availableSeats: {
    type: Number,
    required: [true, 'Number of available seats is required.'], // Mandatory, with a custom error message
    min: [1, 'Must offer at least 1 seat.'] // Sets a minimum value constraint (1) with a custom error message
  },
  // The maximum detour time (in minutes) the driver is willing to accommodate for pickups/dropoffs
  maxDetourMinutes: {
    type: Number,
    required: [true, 'Maximum detour time is required.'], // Mandatory, with a custom error message
    min: [0, 'Detour time cannot be negative.'] // Sets a minimum value constraint (0) with a custom error message
  }
}, {
  // --- Schema Options ---

  timestamps: true, // Automatically manage `createdAt` and `updatedAt` fields
  collection: 'carpool_offers', // Explicitly set the name of the MongoDB collection for these documents

  // Optional: Could add a unique index here if a driver can only offer one ride per event
  // indexes: [
  //   { fields: { event: 1, driver: 1 }, unique: true } // Creates a compound unique index
  // ]
});

// --- JSON Transformation ---
// Modify the output when the document is converted to JSON (e.g., in API responses)
carpoolOfferSchema.set('toJSON', {
  transform: (doc, ret) => {
    ret.id = ret._id; // Rename the default `_id` field to `id` for API consistency
    delete ret._id;   // Remove the original `_id` field
    delete ret.__v;  // Remove the Mongoose version key `__v`
    return ret; // Return the transformed object
  }
});

// Export the schema so it can be used to create a Mongoose model
export default carpoolOfferSchema;