require('dotenv').config();
const express = require('express');
const cors = require('cors');
const app = express();
const bodyParser = require('body-parser');
const { MongoClient } = require('mongodb');
const dns = require('dns');
const urlParser = require('url');

// Basic Configuration
const port = process.env.PORT || 3000;

const client = new MongoClient(process.env.MONGO_URI);
let urls;

// Connect to DB first
async function connectDB() {
  try {
    await client.connect();
    const db = client.db('url-shortener');
    urls = db.collection('urls');
    console.log("✅ Connected to MongoDB");
  } catch (err) {
    console.error("❌ DB connection failed", err);
  }
}
connectDB();

app.use(cors());
app.use('/public', express.static(`${process.cwd()}/public`));
app.use(bodyParser.urlencoded({ extended: false }));

app.get('/', (req, res) => {
  res.sendFile(process.cwd() + '/views/index.html');
});

// POST shorturl
app.post('/api/shorturl', (req, res) => {
  const { url } = req.body;
  const hostname = urlParser.parse(url).hostname;

  if (!hostname) {
    return res.json({ error: 'invalid url' });
  }

  dns.lookup(hostname, async (err, address) => {
    if (err || !address) {
      return res.json({ error: 'invalid url' });
    }

    const count = await urls.estimatedDocumentCount();
    const urlDoc = {
      url: url,
      short_url: count + 1
    };

    await urls.insertOne(urlDoc);
    res.json({ original_url: url, short_url: urlDoc.short_url });
  });
});

// GET shorturl
app.get('/api/shorturl/:short', async (req, res) => {
  const short = parseInt(req.params.short);
  const longUrl = await urls.findOne({ short_url: short });

  if (!longUrl) {
    return res.json({ error: 'No short URL found' });
  }

  res.redirect(longUrl.url);
});

app.listen(port, function () {
  console.log(`Listening on port ${port}`);
});
