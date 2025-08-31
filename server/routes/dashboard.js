const express = require('express');
const { getDatabase } = require('../database/init');
const { authenticateToken } = require('../middleware/auth');

const router = express.Router();

// Get dashboard data
router.get('/', authenticateToken, (req, res) => {
  const db = getDatabase();
  
  const queries = {
    totalBills: `SELECT COUNT(*) as count FROM bills WHERE user_id = ?`,
    totalAmount: `SELECT SUM(amount) as total FROM bills WHERE user_id = ?`,
    paidAmount: `
      SELECT SUM(bc.amount) as total 
      FROM bill_contributions bc 
      JOIN bills b ON bc.bill_id = b.id 
      WHERE b.user_id = ? AND bc.paid = 1
    `,
    pendingAmount: `
      SELECT SUM(bc.amount) as total 
      FROM bill_contributions bc 
      JOIN bills b ON bc.bill_id = b.id 
      WHERE b.user_id = ? AND bc.paid = 0
    `,
    recentBills: `
      SELECT b.*, 
             COUNT(bc.id) as member_count,
             SUM(CASE WHEN bc.paid = 1 THEN bc.amount ELSE 0 END) as paid_amount,
             SUM(bc.amount) as total_split_amount
      FROM bills b
      LEFT JOIN bill_contributions bc ON b.id = bc.bill_id
      WHERE b.user_id = ?
      GROUP BY b.id
      ORDER BY b.created_at DESC
      LIMIT 5
    `,
    memberCount: `SELECT COUNT(*) as count FROM members WHERE user_id = ?`,
    monthlySpending: `
      SELECT 
        strftime('%Y-%m', bill_date) as month,
        SUM(amount) as total
      FROM bills 
      WHERE user_id = ? 
      GROUP BY strftime('%Y-%m', bill_date)
      ORDER BY month DESC
      LIMIT 6
    `
  };

  const results = {};
  let completed = 0;
  const totalQueries = Object.keys(queries).length;

  function checkComplete() {
    completed++;
    if (completed === totalQueries) {
      db.close();
      res.json(results);
    }
  }

  // Execute all queries
  db.get(queries.totalBills, [req.user.id], (err, result) => {
    results.totalBills = result?.count || 0;
    checkComplete();
  });

  db.get(queries.totalAmount, [req.user.id], (err, result) => {
    results.totalAmount = result?.total || 0;
    checkComplete();
  });

  db.get(queries.paidAmount, [req.user.id], (err, result) => {
    results.paidAmount = result?.total || 0;
    checkComplete();
  });

  db.get(queries.pendingAmount, [req.user.id], (err, result) => {
    results.pendingAmount = result?.total || 0;
    checkComplete();
  });

  db.all(queries.recentBills, [req.user.id], (err, bills) => {
    results.recentBills = bills || [];
    checkComplete();
  });

  db.get(queries.memberCount, [req.user.id], (err, result) => {
    results.memberCount = result?.count || 0;
    checkComplete();
  });

  db.all(queries.monthlySpending, [req.user.id], (err, spending) => {
    results.monthlySpending = spending || [];
    checkComplete();
  });
});

// Get pending payments
router.get('/pending', authenticateToken, (req, res) => {
  const db = getDatabase();
  
  db.all(
    `SELECT bc.*, m.name as member_name, m.email as member_email, 
            b.title as bill_title, b.due_date
     FROM bill_contributions bc
     JOIN members m ON bc.member_id = m.id
     JOIN bills b ON bc.bill_id = b.id
     WHERE b.user_id = ? AND bc.paid = 0
     ORDER BY b.due_date ASC, b.created_at DESC`,
    [req.user.id],
    (err, pendingPayments) => {
      if (err) {
        return res.status(500).json({ error: 'Failed to fetch pending payments' });
      }
      res.json(pendingPayments);
    }
  );

  db.close();
});

module.exports = router;