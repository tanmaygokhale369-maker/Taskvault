import mongoose from 'mongoose';

export async function connectDB(uri) {
  if (!uri) {
    throw new Error('MONGODB_URI is not defined in environment variables.');
  }
  const conn = await mongoose.connect(uri);
  return conn;
}
