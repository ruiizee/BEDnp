const express = require('express');
const sql = require('mssql'); 
const app = express();

// Database configuration
const dbConfig = {
  server: 'localhost',
  port: 1433,
  database: 'NPBookstore',
  user: 'bedrz',
  password: 'Ongruize@2009',
  options: {
    encrypt: false, // Set to false for local SQL Server instances
    trustServerCertificate: true
  }
};

app.get('/', (req, res) => {
  res.send('Welcome to the Book Category API');
});

app.get('/categories', (req, res) => {
  res.json([
    { id: 1, name: 'Fiction' },
    { id: 2, name: 'Non-Fiction' },
    { id: 3, name: 'Biography' }
  ]);
});

app.get('/about', (req, res) => {
  res.send('Welcome to our Book Category API! This application is designed to help you easily explore and discover different literary genres. Whether you love fiction, non-fiction, or biographies, we have categories ready for you.');
});

app.get('/db-test', async (req, res) => {
  try {
    // Using the dbConfig variable we defined at the top
    const pool = await sql.connect(dbConfig);
    
    const result = await pool.request()
      .query('SELECT COUNT(*) AS Total FROM Author');
      
    await pool.close();
    res.json({ connected: true, authors: result.recordset[0].Total });
  } catch (err) {
    res.status(500).json({ connected: false, error: err.message });
  }
});

app.listen(5500, () => {
  console.log('Listening on port 5500');
});