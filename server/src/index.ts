import { app } from './app';

const PORT = process.env.PORT || 5000;

app.listen(PORT, () => {
  console.log(`🚀 OMSCSync Backend API server running on http://localhost:${PORT}`);
});