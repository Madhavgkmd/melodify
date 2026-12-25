const express = require('express');
const cors = require('cors');
const path = require('path');
const musicRoutes = require('./routes/musicRoutes');

const app = express();
const PORT = process.env.PORT || 5000;

app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', app: 'Melodify' });
});

app.use('/api/music', musicRoutes);

app.listen(PORT, () => {
  console.log(`Melodify running at http://localhost:${PORT}`);
});
