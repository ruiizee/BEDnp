const express = require('express');
const sql = require('mssql');
const dbConfig = require('./dbConfig');
const Joi = require('joi');

const app = express();

// Allow Express to receive JSON data
app.use(express.json());


// ==================================================
// LAB 2: BASIC SERVER ROUTES
// ==================================================

// 1. Root Route
app.get('/', (req, res) => {
  res.send('Welcome to the Book Category API');
});


// 2. Categories Route
app.get('/categories', (req, res) => {
  res.json([
    { id: 1, name: 'Fiction' },
    { id: 2, name: 'Non-Fiction' },
    { id: 3, name: 'Biography' }
  ]);
});


// 3. About Route
app.get('/about', (req, res) => {
  res.send('Welcome to our bookstore API project. This application serves book categories and connects to our database backend. Built during our Backend Development practicals.');
});


// ==================================================
// LAB 3 AND 4: DATABASE CONNECTION
// Database configuration is stored in dbConfig.js
// ==================================================


// ==================================================
// LAB 5: AUTHOR ROUTES
// ==================================================

// 4. GET all authors
app.get('/authors', async (req, res) => {
  let connection;

  try {
    connection = new sql.ConnectionPool(dbConfig);
    await connection.connect();

    const request = connection.request();

    const result = await request.query(
      'SELECT AuthorID, Name FROM Author'
    );

    res.status(200).json(result.recordset);

  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Database error' });

  } finally {
    if (connection) await connection.close();
  }
});


// 5. GET one author by ID
app.get('/authors/:id', async (req, res) => {
  const authorId = Number(req.params.id);

  // Validate the author ID
  if (!/^\d+$/.test(req.params.id) ||
      !Number.isInteger(authorId) ||
      authorId > 32767) {
    return res.status(400).json({
      error: 'Invalid author id'
    });
  }

  let connection;

  try {
    connection = new sql.ConnectionPool(dbConfig);
    await connection.connect();

    const request = connection.request();

    request.input('id', sql.SmallInt, authorId);

    const result = await request.query(
      'SELECT AuthorID, Name FROM Author WHERE AuthorID = @id'
    );

    if (result.recordset.length === 0) {
      return res.status(404).json({
        error: 'Not found'
      });
    }

    res.status(200).json(result.recordset[0]);

  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Database error' });

  } finally {
    if (connection) await connection.close();
  }
});


// 6. POST a new author
app.post('/authors', async (req, res) => {

  // Validate the request body
  if (!req.body ||
      !Number.isInteger(req.body.id) ||
      typeof req.body.name !== 'string' ||
      !req.body.name.trim()) {
    return res.status(400).json({
      error: 'Invalid author body'
    });
  }

  let connection;

  try {
    connection = new sql.ConnectionPool(dbConfig);
    await connection.connect();

    const request = connection.request();

    request.input('id', req.body.id);
    request.input('name', req.body.name);

    const result = await request.query(
      'INSERT INTO Author (AuthorID, Name) ' +
      'OUTPUT INSERTED.* VALUES (@id, @name)'
    );

    res.status(201).json(result.recordset[0]);

  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Database error' });

  } finally {
    if (connection) await connection.close();
  }
});


// 7. PUT - Update an author
app.put('/authors/:id', async (req, res) => {
  const authorId = Number(req.params.id);

  // Validate the author ID
  if (!/^\d+$/.test(req.params.id) ||
      !Number.isInteger(authorId) ||
      authorId > 32767) {
    return res.status(400).json({
      error: 'Invalid author id'
    });
  }

  // Validate the author's name
  if (!req.body ||
      typeof req.body.name !== 'string' ||
      !req.body.name.trim()) {
    return res.status(400).json({
      error: 'Invalid author body'
    });
  }

  let connection;

  try {
    connection = new sql.ConnectionPool(dbConfig);
    await connection.connect();

    const request = connection.request();

    request.input('id', sql.SmallInt, authorId);
    request.input('name', req.body.name);

    const result = await request.query(
      'UPDATE Author SET Name = @name ' +
      'OUTPUT INSERTED.* WHERE AuthorID = @id'
    );

    if (result.rowsAffected[0] === 0) {
      return res.status(404).json({
        error: 'Not found'
      });
    }

    res.status(200).json(result.recordset[0]);

  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Database error' });

  } finally {
    if (connection) await connection.close();
  }
});


// 8. DELETE an author
app.delete('/authors/:id', async (req, res) => {
  const authorId = Number(req.params.id);

  // Validate the author ID
  if (!/^\d+$/.test(req.params.id) ||
      !Number.isInteger(authorId) ||
      authorId > 32767) {
    return res.status(400).json({
      error: 'Invalid author id'
    });
  }

  let connection;

  try {
    connection = new sql.ConnectionPool(dbConfig);
    await connection.connect();

    const request = connection.request();

    request.input('id', sql.SmallInt, authorId);

    const result = await request.query(
      'DELETE FROM Author WHERE AuthorID = @id'
    );

    if (result.rowsAffected[0] === 0) {
      return res.status(404).json({
        error: 'Not found'
      });
    }

    res.status(204).send();

  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Database error' });

  } finally {
    if (connection) await connection.close();
  }
});


// ==================================================
// LAB 6: BOOK ROUTES
// Includes Lab 10 search functionality
// ==================================================

// 9. GET all books or search by title
app.get('/books', async (req, res) => {

  // LAB 10: Retrieve the search query
  const { title } = req.query;

  if (title !== undefined &&
      (typeof title !== 'string' || title.length > 200)) {
    return res.status(400).json({
      error: 'Invalid title'
    });
  }

  let connection;

  try {
    connection = new sql.ConnectionPool(dbConfig);
    await connection.connect();

    const request = connection.request();

    let query =
      'SELECT ISBN, Title, YearPublish, PublisherID, BookCat FROM Book';

    // LAB 10: Search books by title
    if (title) {
      query += " WHERE Title LIKE '%' + @title + '%'";

      request.input('title', sql.VarChar(200), title);
    }

    const result = await request.query(query);

    res.status(200).json(result.recordset);

  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });

  } finally {
    if (connection) await connection.close();
  }
});


// 10. GET one book by ISBN
app.get('/books/:isbn', async (req, res) => {
  let connection;

  try {
    connection = new sql.ConnectionPool(dbConfig);
    await connection.connect();

    const request = connection.request();

    request.input('isbn', sql.Char(10), req.params.isbn);

    const result = await request.query(
      'SELECT ISBN, Title, YearPublish, PublisherID, BookCat ' +
      'FROM Book WHERE ISBN = @isbn'
    );

    if (result.recordset.length === 0) {
      return res.status(404).json({
        error: 'Not found'
      });
    }

    res.status(200).json(result.recordset[0]);

  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Database error' });

  } finally {
    if (connection) await connection.close();
  }
});


// 11. POST a new book using a transaction
app.post('/books', async (req, res) => {

  // Retrieve information from the request body
  const {
    isbn,
    title,
    yearPublish,
    publisherId,
    bookCat,
    authorId
  } = req.body || {};

  // Validate book information
  if (typeof isbn !== 'string' ||
      isbn.length !== 10 ||
      typeof title !== 'string' ||
      typeof yearPublish !== 'string' ||
      yearPublish.length !== 4 ||
      !Number.isInteger(publisherId) ||
      !Number.isInteger(authorId)) {
    return res.status(400).json({
      error: 'Invalid book body'
    });
  }

  let connection;
  let transaction;
  let started = false;

  try {
    connection = new sql.ConnectionPool(dbConfig);
    await connection.connect();

    // Begin the transaction
    transaction = new sql.Transaction(connection);
    await transaction.begin();

    started = true;

    // Create the first transaction request
    const bookRequest = transaction.request();

    bookRequest.input('isbn', sql.Char(10), isbn);
    bookRequest.input('title', sql.VarChar(200), title);
    bookRequest.input('yearPublish', sql.Char(4), yearPublish);
    bookRequest.input('publisherId', sql.SmallInt, publisherId);
    bookRequest.input('bookCat', sql.Char(2), bookCat ?? null);

    // Insert the book into the Book table
    const result = await bookRequest.query(
      'INSERT INTO Book ' +
      '(ISBN, Title, YearPublish, PublisherID, BookCat) ' +
      'OUTPUT INSERTED.* ' +
      'VALUES (@isbn, @title, @yearPublish, @publisherId, @bookCat)'
    );

    // Create the second transaction request
    const linkRequest = transaction.request();

    linkRequest.input('isbn', sql.Char(10), isbn);
    linkRequest.input('authorId', sql.SmallInt, authorId);

    // Link the book to its author
    await linkRequest.query(
      'INSERT INTO BookAuthor (ISBN, AuthorID) ' +
      'VALUES (@isbn, @authorId)'
    );

    // Save both changes
    await transaction.commit();

    started = false;

    res.status(201).json(result.recordset[0]);

  } catch (err) {
    console.error(err);

    // Undo the transaction if an error occurs
    if (started) {
      try {
        await transaction.rollback();
      } catch (rollbackError) {
        console.error(rollbackError);
      }
    }

    res.status(500).json({ error: 'Database error' });

  } finally {
    if (connection) await connection.close();
  }
});


// ==================================================
// LAB 7: BOOK COPY ROUTES
// ==================================================

// 12. GET a specific book copy
app.get('/books/:isbn/copies/:copyNo', async (req, res) => {
  let connection;

  try {
    connection = new sql.ConnectionPool(dbConfig);
    await connection.connect();

    const request = connection.request();

    request.input('isbn', sql.Char(10), req.params.isbn);

    request.input(
      'copyNo',
      sql.TinyInt,
      Number(req.params.copyNo)
    );

    const result = await request.query(
      'SELECT ISBN, CopyNo, RentalRate, Status ' +
      'FROM BookCopy WHERE ISBN = @isbn AND CopyNo = @copyNo'
    );

    if (result.recordset.length === 0) {
      return res.status(404).json({
        error: 'Not found'
      });
    }

    res.status(200).json(result.recordset[0]);

  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Database error' });

  } finally {
    if (connection) await connection.close();
  }
});


// 13. PUT - Update a book copy's rental rate
app.put('/books/:isbn/copies/:copyNo', async (req, res) => {

  // Validate the rental rate
  if (!req.body ||
      typeof req.body.rentalRate !== 'number' ||
      !Number.isFinite(req.body.rentalRate)) {
    return res.status(400).json({
      error: 'Invalid rental rate'
    });
  }

  let connection;

  try {
    connection = new sql.ConnectionPool(dbConfig);
    await connection.connect();

    const request = connection.request();

    request.input('isbn', sql.Char(10), req.params.isbn);

    request.input(
      'copyNo',
      sql.TinyInt,
      Number(req.params.copyNo)
    );

    request.input(
      'rentalRate',
      sql.SmallMoney,
      req.body.rentalRate
    );

    const result = await request.query(
      'UPDATE BookCopy SET RentalRate = @rentalRate ' +
      'OUTPUT INSERTED.* ' +
      'WHERE ISBN = @isbn AND CopyNo = @copyNo'
    );

    if (result.rowsAffected[0] === 0) {
      return res.status(404).json({
        error: 'Not found'
      });
    }

    res.status(200).json(result.recordset[0]);

  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Database error' });

  } finally {
    if (connection) await connection.close();
  }
});


// 14. DELETE a specific book copy
app.delete('/books/:isbn/copies/:copyNo', async (req, res) => {
  let connection;

  try {
    connection = new sql.ConnectionPool(dbConfig);
    await connection.connect();

    const request = connection.request();

    request.input('isbn', sql.Char(10), req.params.isbn);

    request.input(
      'copyNo',
      sql.TinyInt,
      Number(req.params.copyNo)
    );

    const result = await request.query(
      'DELETE FROM BookCopy ' +
      'WHERE ISBN = @isbn AND CopyNo = @copyNo'
    );

    if (result.rowsAffected[0] === 0) {
      return res.status(404).json({
        error: 'Not found'
      });
    }

    res.status(204).send();

  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Database error' });

  } finally {
    if (connection) await connection.close();
  }
});


// ==================================================
// LAB 8: RENT A BOOK COPY
// ==================================================

// Helper function to check availability
async function checkAvailable(isbn, copyNo) {
  let connection;

  try {
    connection = new sql.ConnectionPool(dbConfig);
    await connection.connect();

    const request = connection.request();

    request.input('isbn', sql.Char(10), isbn);
    request.input('copyNo', sql.TinyInt, copyNo);

    const result = await request.query(
      'SELECT Status FROM BookCopy ' +
      'WHERE ISBN = @isbn AND CopyNo = @copyNo'
    );

    // Return null if the copy does not exist
    if (result.recordset.length === 0) {
      return null;
    }

    // Return true if available, otherwise false
    return result.recordset[0].Status === 'D';

  } finally {
    if (connection) await connection.close();
  }
}


// Helper function to mark a copy as rented
async function markRented(isbn, copyNo) {
  let connection;

  try {
    connection = new sql.ConnectionPool(dbConfig);
    await connection.connect();

    const request = connection.request();

    request.input('isbn', sql.Char(10), isbn);
    request.input('copyNo', sql.TinyInt, copyNo);

    const result = await request.query(
      "UPDATE BookCopy SET Status = 'M' " +
      "WHERE ISBN = @isbn AND CopyNo = @copyNo " +
      "AND Status = 'D'"
    );

    return result.rowsAffected[0] === 1;

  } finally {
    if (connection) await connection.close();
  }
};


// ==================================================
// LAB 9: JOI VALIDATION
// ==================================================

// Create a schema to validate ISBN and copy number
const copySchema = Joi.object({
  isbn: Joi.string()
    .length(10)
    .required(),

  copyNo: Joi.number()
    .integer()
    .min(1)
    .max(255)
    .required()
});


// ==================================================
// LAB 8 RENT ROUTE WITH LAB 9 VALIDATION
// ==================================================

// 15. PUT - Rent a book copy
app.put('/books/:isbn/copies/:copyNo/rent', async (req, res) => {

  // Validate the path parameters
  const { error, value } = copySchema.validate(req.params);

  if (error) {
    return res.status(400).json({
      error: error.details[0].message
    });
  }

  const { isbn, copyNo } = value;

  try {

    // Check if the copy is available
    const available = await checkAvailable(isbn, copyNo);

    // Copy does not exist
    if (available === null) {
      return res.status(404).json({
        error: 'Not found'
      });
    }

    // Copy is already rented
    if (available === false) {
      return res.status(409).json({
        error: 'Copy is already rented'
      });
    }

    // Update the copy's status
    const updated = await markRented(isbn, copyNo);

    if (!updated) {
      if (await checkAvailable(isbn, copyNo) === null) {
        return res.status(404).json({
          error: 'Not found'
        });
      }

      return res.status(409).json({
        error: 'Copy is already rented'
      });
    }

    // Return the successful rental response
    res.status(200).json({
      ISBN: isbn,
      copyNo: copyNo,
      Status: 'M'
    });

  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});


// ==================================================
// LAB 9: RETURN A BOOK COPY
// ==================================================

// Helper function to mark a copy as returned
async function markReturned(isbn, copyNo) {
  let connection;

  try {
    connection = new sql.ConnectionPool(dbConfig);
    await connection.connect();

    const request = connection.request();

    request.input('isbn', sql.Char(10), isbn);
    request.input('copyNo', sql.TinyInt, copyNo);

    const result = await request.query(
      "UPDATE BookCopy SET Status = 'D' " +
      "WHERE ISBN = @isbn AND CopyNo = @copyNo " +
      "AND Status = 'M'"
    );

    return result.rowsAffected[0] === 1;

  } finally {
    if (connection) await connection.close();
  }
}


// 16. PUT - Return a rented book copy
app.put('/books/:isbn/copies/:copyNo/return', async (req, res) => {

  // Validate the path parameters
  const { error, value } = copySchema.validate(req.params);

  if (error) {
    return res.status(400).json({
      error: error.details[0].message
    });
  }

  const { isbn, copyNo } = value;

  try {

    // Check the current availability
    const available = await checkAvailable(isbn, copyNo);

    // Copy does not exist
    if (available === null) {
      return res.status(404).json({
        error: 'Not found'
      });
    }

    // Copy is not currently rented
    if (available === true) {
      return res.status(409).json({
        error: 'Copy is not rented'
      });
    }

    // Return the copy
    const updated = await markReturned(isbn, copyNo);

    if (!updated) {
      if (await checkAvailable(isbn, copyNo) === null) {
        return res.status(404).json({
          error: 'Not found'
        });
      }

      return res.status(409).json({
        error: 'Copy is not rented'
      });
    }

    // Return the successful response
    res.status(200).json({
      ISBN: isbn,
      copyNo: copyNo,
      Status: 'D'
    });

  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});


// ==================================================
// LAB 10: SEARCH BOOKS
// Already implemented in Route 9: GET /books
// Example: http://localhost:3000/books?title=the
// ==================================================


// ==================================================
// START SERVER
// ==================================================

app.listen(3000, () => {
  console.log('Listening on port 3000');
});