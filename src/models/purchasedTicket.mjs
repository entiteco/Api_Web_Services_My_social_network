import mongoose from 'mongoose';
const { Schema } = mongoose;

const purchasedTicketSchema = new Schema({
  // Reference to the Event this ticket belongs to
  event: {
    type: Schema.Types.ObjectId,
    ref: 'Event',
    required: true,
    index: true // Index for faster lookups of tickets by event
  },
  // Reference to the specific TicketType purchased
  ticketType: {
    type: Schema.Types.ObjectId,
    ref: 'TicketType',
    required: true
  },
  // Buyer's information
  buyerFirstName: {
    type: String,
    required: [true, 'Buyer first name is required.'],
    trim: true // Remove leading/trailing whitespace
  },
  buyerLastName: {
    type: String,
    required: [true, 'Buyer last name is required.'],
    trim: true
  },
  buyerAddress: { // Full address
    type: String,
    required: [true, 'Buyer address is required.'],
    trim: true
  },
  // Buyer's email, used to enforce the "one ticket per person" rule
  buyerEmail: {
    type: String,
    required: [true, 'Buyer email is required.'],
    lowercase: true, // Store email in lowercase
    trim: true,
    index: true // Index for faster lookups by email
  },
  // Date when the ticket was purchased
  purchaseDate: {
    type: Date,
    default: Date.now // Defaults to the current date/time
  }
}, {
  // Schema options
  timestamps: true, // Automatically add createdAt and updatedAt fields
  collection: 'purchased_tickets', // Explicitly name the MongoDB collection

  // Define indexes directly in the options object
  indexes: [
    // Unique compound index to ensure one ticket per email per event
    {
      fields: { event: 1, buyerEmail: 1 }, // Index on event and buyerEmail
      unique: true,                      // Make this combination unique
      // Partial filter: Apply uniqueness only if buyerEmail exists (useful if email could be optional)
      partialFilterExpression: { buyerEmail: { $exists: true } }
    }
  ]
});

// JSON Transformation: Modify the object returned when converted to JSON
purchasedTicketSchema.set('toJSON', {
  transform: (doc, ret) => {
    ret.id = ret._id; // Rename _id to id
    delete ret._id;   // Remove the original _id
    delete ret.__v;  // Remove the version key (__v)
    // Optionally remove sensitive buyer info if not needed in all responses
    // delete ret.buyerEmail;
    // delete ret.buyerAddress;
    return ret; // Return the modified object
  }
});

export default purchasedTicketSchema;