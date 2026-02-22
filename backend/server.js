const cron = require('node-cron');
const app = require('./app');
const { processValidationJob } = require('./services/validation.service');

process.on('uncaughtException', (err) => {
  console.error('Uncaught Exception:', err);
  process.exit(1);
});

process.on('unhandledRejection', (reason, promise) => {
  console.error('Unhandled Rejection at:', promise, 'reason:', reason);
});

const PORT = process.env.PORT || 5000;

const cronJob = cron.schedule(
  '* * * * * *',
  () => {
    const timestamp = new Date().toLocaleString();
    console.log(`[${timestamp}] Running validation job (every 1 second)...`);
    processValidationJob().catch((err) => {
      console.error('Error in validation job:', err);
    });
  },
  { scheduled: false }
);

app.listen(PORT, (err) => {
  if (err) {
    console.error('Failed to start server:', err);
    process.exit(1);
  }
  console.log(`✓ Server running on port ${PORT}`);
  console.log(
    `✓ OpenAI API Key: ${process.env.OPENAI_API_KEY && process.env.OPENAI_API_KEY !== 'your-openai-api-key-here' ? 'Configured' : 'NOT CONFIGURED - Please set OPENAI_API_KEY in .env'}`
  );
  console.log(`✓ Cron job scheduled: Every 1 second (for testing)`);
  console.log(`✓ Validation endpoints:`);
  console.log(`  - POST /validator/driving-license`);
  console.log(`  - POST /validator/vehicle-insurance`);
  cronJob.start();
  console.log(`✓ Cron job started`);
});
