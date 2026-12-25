import mongoose, { Schema } from 'mongoose';

interface ICounter {
  _id: string;
  seq: number;
}

const counterSchema = new Schema<ICounter>({
  _id: { type: String, required: true },
  seq: { type: Number, default: 0 },
});

const Counter = mongoose.models.Counter || mongoose.model<ICounter>('Counter', counterSchema);

export const getNextSequence = async (name: string, prefix: string, padLength = 4): Promise<string> => {
  const counter = await Counter.findByIdAndUpdate(
    name,
    { $inc: { seq: 1 } },
    { new: true, upsert: true }
  );
  const seqNum = String(counter.seq).padStart(padLength, '0');
  return `${prefix}${seqNum}`;
};
