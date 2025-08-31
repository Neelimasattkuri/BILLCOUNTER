const express = require('express');
const { getDatabase } = require('../database/init');
const { authenticateToken } = require('../middleware/auth');

const router = express.Router();

// Get all members for a user
router.get('/', authenticateToken, (req, res) => {
  const db = getDatabase();
  
  db.all(
    'SELECT * FROM members WHERE user_id = ? ORDER BY created_at DESC',
    [req.user.id],
    (err, members) => {
      if (err) {
        return res.status(500).json({ error: 'Failed to fetch members' });
      }
      res.json(members);
    }
  );

  db.close();
});

// Add a new member
router.post('/', authenticateToken, (req, res) => {
  const { name, email, phone } = req.body;

  if (!name) {
    return res.status(400).json({ error: 'Member name is required' });
  }

  const db = getDatabase();

  db.run(
    'INSERT INTO members (user_id, name, email, phone) VALUES (?, ?, ?, ?)',
    [req.user.id, name, email || null, phone || null],
    function(err) {
      if (err) {
        return res.status(500).json({ error: 'Failed to add member' });
      }

      db.get(
        'SELECT * FROM members WHERE id = ?',
        [this.lastID],
        (err, member) => {
          if (err) {
            return res.status(500).json({ error: 'Failed to fetch created member' });
          }
          res.status(201).json(member);
        }
      );
    }
  );

  db.close();
});

// Update member
router.put('/:id', authenticateToken, (req, res) => {
  const { name, email, phone } = req.body;
  const memberId = req.params.id;

  if (!name) {
    return res.status(400).json({ error: 'Member name is required' });
  }

  const db = getDatabase();

  db.run(
    'UPDATE members SET name = ?, email = ?, phone = ? WHERE id = ? AND user_id = ?',
    [name, email || null, phone || null, memberId, req.user.id],
    function(err) {
      if (err) {
        return res.status(500).json({ error: 'Failed to update member' });
      }

      if (this.changes === 0) {
        return res.status(404).json({ error: 'Member not found' });
      }

      res.json({ message: 'Member updated successfully' });
    }
  );

  db.close();
});

// Delete member
router.delete('/:id', authenticateToken, (req, res) => {
  const memberId = req.params.id;
  const db = getDatabase();

  db.run(
    'DELETE FROM members WHERE id = ? AND user_id = ?',
    [memberId, req.user.id],
    function(err) {
      if (err) {
        return res.status(500).json({ error: 'Failed to delete member' });
      }

      if (this.changes === 0) {
        return res.status(404).json({ error: 'Member not found' });
      }

      res.json({ message: 'Member deleted successfully' });
    }
  );

  db.close();
});

module.exports = router;