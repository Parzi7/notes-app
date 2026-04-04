const express = require('express');
const Note = require('../models/Note');
const { isAuth } = require('../middleware/auth');

const router = express.Router();

// ===== НОРМАЛІЗАЦІЯ QUERY =====
function normalizeNotesQuery(query) {
  const allowedPeriods = ['all', '7d', '30d'];
  const allowedSorts = ['newest', 'oldest'];
  const allowedLimits = [5, 10, 20, 50];

  const search = typeof query.search === 'string' ? query.search.trim() : '';
  const period = allowedPeriods.includes(query.period) ? query.period : 'all';
  const sort = allowedSorts.includes(query.sort) ? query.sort : 'newest';

  const pageNum = parseInt(query.page, 10);
  const page = Number.isInteger(pageNum) && pageNum > 0 ? pageNum : 1;

  const limitNum = parseInt(query.limit, 10);
  const limit = allowedLimits.includes(limitNum) ? limitNum : 10;

  return { search, period, sort, page, limit };
}

// ===== CSV ЕКРАНУВАННЯ =====
function escapeCsv(value) {
  if (value == null) return '';
  const str = String(value);

  if (/[",\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }

  return str;
}

// ===== GET /notes =====
router.get('/', isAuth, async (req, res) => {
  try {
    const { search, period, sort, page, limit } = normalizeNotesQuery(req.query);

    // базовий фільтр — тільки поточний користувач
    const filter = { user: req.user._id };

    // ===== ПОШУК =====
    if (search) {
      filter.$or = [
        { title: { $regex: search, $options: 'i' } },
        { content: { $regex: search, $options: 'i' } }
      ];
    }

    // ===== ПЕРІОД =====
    if (period === '7d' || period === '30d') {
      const days = period === '7d' ? 7 : 30;
      const fromDate = new Date();
      fromDate.setDate(fromDate.getDate() - days);

      filter.createdAt = { $gte: fromDate };
    }

    // ===== СОРТУВАННЯ =====
    const sortOption =
      sort === 'oldest'
        ? { createdAt: 1, _id: 1 }
        : { createdAt: -1, _id: -1 };

    // ===== ПАГІНАЦІЯ =====
    const total = await Note.countDocuments(filter);
    const totalPages = Math.max(1, Math.ceil(total / limit));
    const safePage = Math.min(page, totalPages);
    const skip = (safePage - 1) * limit;

    const notes = await Note.find(filter)
      .sort(sortOption)
      .skip(skip)
      .limit(limit);

    res.render('notes/index', {
      notes,
      filters: {
        search,
        period,
        sort,
        limit,
        page: safePage
      },
      pagination: {
        page: safePage,
        totalPages,
        hasPrev: safePage > 1,
        hasNext: safePage < totalPages
      }
    });
  } catch (error) {
    console.error(error);
    res.status(500).send('Помилка сервера');
  }
});

// ===== GET /notes/export.csv =====
router.get('/export.csv', isAuth, async (req, res) => {
  try {
    const { search, period, sort } = normalizeNotesQuery(req.query);

    const filter = { user: req.user._id };

    if (search) {
      filter.$or = [
        { title: { $regex: search, $options: 'i' } },
        { content: { $regex: search, $options: 'i' } }
      ];
    }

    if (period === '7d' || period === '30d') {
      const days = period === '7d' ? 7 : 30;
      const fromDate = new Date();
      fromDate.setDate(fromDate.getDate() - days);

      filter.createdAt = { $gte: fromDate };
    }

    const sortOption =
      sort === 'oldest'
        ? { createdAt: 1, _id: 1 }
        : { createdAt: -1, _id: -1 };

    const notes = await Note.find(filter).sort(sortOption);

    const header = 'id,title,content,createdAt,updatedAt';

    const rows = notes.map((note) =>
      [
        escapeCsv(note._id),
        escapeCsv(note.title),
        escapeCsv(note.content),
        escapeCsv(note.createdAt),
        escapeCsv(note.updatedAt)
      ].join(',')
    );

    const csv = [header, ...rows].join('\n');

    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="notes.csv"');
    res.send(csv);
  } catch (error) {
    console.error(error);
    res.status(500).send('Помилка сервера');
  }
});

// ===== ВСЕ ІНШЕ НЕ ЧІПАЄМО =====

// GET /notes/new
router.get('/new', isAuth, (req, res) => {
  res.render('notes/new');
});

// POST /notes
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

// GET /notes/:id/edit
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

// POST /notes/:id
router.post('/:id', isAuth, async (req, res) => {
  try {
    const { title, content } = req.body;

    const updatedNote = await Note.findOneAndUpdate(
      {
        _id: req.params.id,
        user: req.user._id,
      },
      { title, content },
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

// POST /notes/:id/delete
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