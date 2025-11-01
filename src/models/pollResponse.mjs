import mongoose from 'mongoose';
const { Schema } = mongoose;

const pollResponseSchema = new Schema({
  // Reference to the Poll document this response belongs to
  poll: {
    type: Schema.Types.ObjectId,
    ref: 'Poll',
    required: true,
    index: true // Index for faster lookups of responses by poll
  },
  // Reference to the User document who submitted this response
  user: {
    type: Schema.Types.ObjectId,
    ref: 'User',
    required: true,
    index: true // Index for faster lookups of responses by user
  },
  // Array storing the user's answers to the questions in the poll
  answers: [{
    // Reference to the specific question's _id within the Poll's 'questions' array
    questionId: {
      type: Schema.Types.ObjectId,
      required: true
    },
    // The text of the choice selected by the user for this question
    chosenChoice: {
      type: String,
      required: true
    }
  }]
}, {
  // Schema options
  timestamps: true, // Automatically add createdAt and updatedAt fields
  collection: 'poll_responses', // Explicitly name the MongoDB collection

  // Define indexes directly in the options object
  indexes: [
    // Ensure a user can only respond once per poll
    // Creates a unique compound index on the 'poll' and 'user' fields
    { fields: { poll: 1, user: 1 }, unique: true } // <<< CORRECTION HERE
  ]
});

// JSON Transformation: Modify the object returned when converted to JSON
pollResponseSchema.set('toJSON', {
  transform: (doc, ret) => {
    ret.id = ret._id; // Rename _id to id
    delete ret._id;   // Remove the original _id
    delete ret.__v;  // Remove the version key (__v)
    // Also transform the subdocuments in the 'answers' array
    if (ret.answers) {
      ret.answers.forEach(a => {
        a.id = a._id; // Rename _id to id for each answer
        delete a._id;   // Remove the original _id
      });
    }
    return ret; // Return the modified object
  }
});

export default pollResponseSchema;