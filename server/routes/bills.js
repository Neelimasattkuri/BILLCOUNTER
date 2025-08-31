const express = require('express');
const { getDatabase } = require('../database/init');
const { authenticateToken } = require('../middleware/auth');

const router = express.Router();

// Get all bills for a user
router.get('/', authenticateToken, (req, res) => {
  const db = getDatabase();
  
  db.all(
    `SELECT b.*, 
            COUNT(bc.id) as member_count,
            SUM(CASE WHEN bc.paid = 1 THEN bc.amount ELSE 0 END) as paid_amount,
            SUM(bc.amount) as total_split_amount
     FROM bills b
     LEFT JOIN bill_contributions bc ON b.id = bc.bill_id
     WHERE b.user_id = ?
     GROUP BY b.id
     ORDER BY b.created_at DESC`,
    [req.user.id],
    (err, bills) => {
      if (err) {
        return res.status(500).json({ error: 'Failed to fetch bills' });
      }
      res.json(bills);
    }
  );

  db.close();
});

// Add a new bill
router.post('/', authenticateToken, (req, res) => {
  const { title, amount, bill_date, due_date, member_ids } = req.body;

  if (!title || !amount || !bill_date || !member_ids || member_ids.length === 0) {
    return res.status(400).json({ error: 'Title, amount, bill date, and at least one member are required' });
  }

  const db = getDatabase();

  db.run(
    'INSERT INTO bills (user_id, title, amount, bill_date, due_date) VALUES (?, ?, ?, ?, ?)',
    [req.user.id, title, parseFloat(amount), bill_date, due_date || null],
    function(err) {
      if (err) {
        return res.status(500).json({ error: 'Failed to create bill' });
      }

      const billId = this.lastID;
      const splitAmount = parseFloat(amount) / member_ids.length;

      // Create contributions for each member
      const contributions = member_ids.map(memberId => [billId, memberId, splitAmount]);
      
      db.run('BEGIN TRANSACTION');
      
      const stmt = db.prepare('INSERT INTO bill_contributions (bill_id, member_id, amount) VALUES (?, ?, ?)');
      
      contributions.forEach(contribution => {
        stmt.run(contribution);
      });
      
      stmt.finalize();
      db.run('COMMIT');

      res.status(201).json({
        id: billId,
        message: 'Bill created successfully',
        split_amount: splitAmount
      });
    }
  );

  db.close();
});

// Get bill details with contributions
router.get('/:id', authenticateToken, (req, res) => {
  const billId = req.params.id;
  const db = getDatabase();

  db.get(
    'SELECT * FROM bills WHERE id = ? AND user_id = ?',
    [billId, req.user.id],
    (err, bill) => {
      if (err) {
        return res.status(500).json({ error: 'Failed to fetch bill' });
      }

      if (!bill) {
        return res.status(404).json({ error: 'Bill not found' });
      }

      db.all(
        `SELECT bc.*, m.name as member_name, m.email as member_email
         FROM bill_contributions bc
         JOIN members m ON bc.member_id = m.id
         WHERE bc.bill_id = ?`,
        [billId],
        (err, contributions) => {
          if (err) {
            return res.status(500).json({ error: 'Failed to fetch contributions' });
          }

          res.json({
            ...bill,
            contributions
          });
        }
      );
    }
  );

  db.close();
});

// Mark contribution as paid
router.put('/contributions/:id/pay', authenticateToken, (req, res) => {
  const contributionId = req.params.id;
  const { payment_method, notes } = req.body;
  
  const db = getDatabase();

  db.run(
    `UPDATE bill_contributions 
     SET paid = 1, paid_date = CURRENT_TIMESTAMP 
     WHERE id = ? AND bill_id IN (SELECT id FROM bills WHERE user_id = ?)`,
    [contributionId, req.user.id],
    function(err) {
      if (err) {
        return res.status(500).json({ error: 'Failed to mark as paid' });
      }

      if (this.changes === 0) {
        return res.status(404).json({ error: 'Contribution not found' });
      }

      // Add payment record
      db.run(
        'INSERT INTO payments (contribution_id, amount, payment_method, notes) VALUES (?, (SELECT amount FROM bill_contributions WHERE id = ?), ?, ?)',
        [contributionId, contributionId, payment_method || null, notes || null],
        (err) => {
          if (err) {
            console.error('Failed to record payment:', err);
          }
        }
      );

      res.json({ message: 'Payment recorded successfully' });
    }
  );

  db.close();
});

// Delete bill
router.delete('/:id', authenticateToken, (req, res) => {
  const billId = req.params.id;
  const db = getDatabase();

  db.run('BEGIN TRANSACTION');
  
  // Delete contributions first
  db.run('DELETE FROM bill_contributions WHERE bill_id = ?', [billId]);
  
  // Delete the bill
  db.run(
    'DELETE FROM bills WHERE id = ? AND user_id = ?',
    [billId, req.user.id],
    function(err) {
      if (err) {
        db.run('ROLLBACK');
        return res.status(500).json({ error: 'Failed to delete bill' });
      }

      if (this.changes === 0) {
        db.run('ROLLBACK');
        return res.status(404).json({ error: 'Bill not found' });
      }

      db.run('COMMIT');
      res.json({ message: 'Bill deleted successfully' });
    }
  );

  db.close();
});

module.exports = router;