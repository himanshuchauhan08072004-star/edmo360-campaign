import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import { app } from './app';
import { User } from './models';

for (const k of ['MONGODB_URI', 'JWT_SECRET']) if (!process.env[k]) throw new Error(`${k} is not set`);
await mongoose.connect(process.env.MONGODB_URI!);
for (const [email, name, role] of [['marketing@example.edu', 'Demo Marketer', 'MARKETING'], ['advisor@example.edu', 'Demo Advisor', 'ADVISOR']])
  await User.updateOne({ email }, { $setOnInsert: { name, role, passwordHash: await bcrypt.hash('Demo@1234', 10) } }, { upsert: true });
app.listen(Number(process.env.PORT ?? 4000), () => console.log('API ready'));
