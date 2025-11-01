import mongoose from 'mongoose';
const { Schema } = mongoose;

const shoppingListItemSchema = new Schema({
  // Reference to the Event this item belongs to
  event: {
    type: Schema.Types.ObjectId,
    ref: 'Event',
    required: true,
    index: true // Index for faster lookups of items by event
  },
  // Reference to the User bringing the item
  user: {
    type: Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  // Name of the item being brought (e.g., "Caesar Salad", "Water Bottles")
  itemName: {
    type: String,
    required: [true, 'Item name is required.'],
    trim: true // Remove leading/trailing whitespace
  },
  // Quantity of the item (e.g., 1, 6)
  quantity: {
    type: Number,
    required: [true, 'Quantity is required.'],
    min: [1, 'Quantity must be at least 1.']
  },
  // Estimated arrival time with the item (e.g., "19:30")
  arrivalTime: {
    type: String // Using String for simplicity, Date could be more precise
  }
}, {
  // Schema options
  timestamps: true, // Automatically add createdAt and updatedAt fields
  collection: 'shopping_list_items', // Explicitly name the MongoDB collection

  // Define indexes directly in the options object
  indexes: [
    // Unique compound index to ensure item names are unique per event
    {
      fields: { event: 1, itemName: 1 }, // Index on event and itemName
      unique: true                       // Make this combination unique
    }
  ]
});

// JSON Transformation: Modify the object returned when converted to JSON
shoppingListItemSchema.set('toJSON', {
  transform: (doc, ret) => {
    ret.id = ret._id; // Rename _id to id
    delete ret._id;   // Remove the original _id
    delete ret.__v;  // Remove the version key (__v)
    return ret; // Return the modified object
  }
});

export default shoppingListItemSchema;