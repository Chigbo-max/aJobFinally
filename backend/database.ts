import mongoose from 'mongoose';

export const connectDatabase = async () => {
  const uri = process.env.MONGODB_URI;
  if (!uri) {
    console.warn('MONGODB_URI is not set; CV submissions will be unavailable until MongoDB is configured.');
    return;
  }

  await mongoose.connect(uri, { serverSelectionTimeoutMS: 10000 });
  console.log('Connected to MongoDB');
};

export const isDatabaseConnected = () => mongoose.connection.readyState === 1;