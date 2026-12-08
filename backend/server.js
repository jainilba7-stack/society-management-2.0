import './src/config/env.js';
import app from './src/app.js';
import connectDB from './src/config/db.js';

const PORT = process.env.PORT || 5000;

connectDB().then(() => {
  app.listen(PORT, () => {
    console.log('====================================================');
    console.log('🏢 SocietyOS AI Backend API Running');
    console.log(`🌐 URL: http://localhost:${PORT}`);
    console.log('🤖 AI Model: gemini-3.1-flash-lite (@google/genai)');
    console.log('====================================================');
  });
});
