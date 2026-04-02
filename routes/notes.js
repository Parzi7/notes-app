const express = require('express');
const Note = require('../models/Note');
const { isAuth } = require('../middleware/auth');

const router = express.Router();

// GET /notes — список нотаток поточного користувача
router.get('/', isAuth, async (req, res) => {
  try {
    const notes = await Note.find({ user: req.user._id }).sort({ createdAt: -1 });
    res.render('notes/index', { notes });
  } catch (error) {
    console.error(error);
    res.status(500).send('Помилка сервера');
  }
});

// GET /notes/new — форма створення
router.get('/new', isAuth, (req, res) => {
  res.render('notes/new');
});

// POST /notes — створити нотатку
router.post('/', isAuth, async (req, res) => {
  try {
    const { title, content } = req.body;

    if (!title || !content) {
      return res.send('Заповни title і content');
    }

    await Note.create({
      title,
      content,
      user: req.user._id,
    });

    res.redirect('/notes');
  } catch (error) {
    console.error(error);
    res.status(500).send('Помилка сервера');
  }
});

// GET /notes/:id/edit — форма редагування
router.get('/:id/edit', isAuth, async (req, res) => {
  try {
    const note = await Note.findOne({
      _id: req.params.id,
      user: req.user._id,
    });

    if (!note) {
      return res.status(404).send('Нотатку не знайдено');
    }

    res.render('notes/edit', { note });
  } catch (error) {
    console.error(error);
    res.status(500).send('Помилка сервера');
  }
});

// POST /notes/:id — оновити нотатку
router.post('/:id', isAuth, async (req, res) => {
  try {
    const { title, content } = req.body;

    const updatedNote = await Note.findOneAndUpdate(
      {
        _id: req.params.id,
        user: req.user._id,
      },
      {
        title,
        content,
      },
      { new: true }
    );

    if (!updatedNote) {
      return res.status(404).send('Нотатку не знайдено');
    }

    res.redirect('/notes');
  } catch (error) {
    console.error(error);
    res.status(500).send('Помилка сервера');
  }
});

// POST /notes/:id/delete — видалити нотатку
router.post('/:id/delete', isAuth, async (req, res) => {
  try {
    const deletedNote = await Note.findOneAndDelete({
      _id: req.params.id,
      user: req.user._id,
    });

    if (!deletedNote) {
      return res.status(404).send('Нотатку не знайдено');
    }

    res.redirect('/notes');
  } catch (error) {
    console.error(error);
    res.status(500).send('Помилка сервера');
  }
});

module.exports = router;