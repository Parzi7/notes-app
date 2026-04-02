const express = require('express');
const bcrypt = require('bcryptjs');
const passport = require('passport');
const User = require('../models/User');

const router = express.Router();

// Форма реєстрації
router.get('/register', (req, res) => {
  res.render('register');
});

// Реєстрація
router.post('/register', async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.send('Email і пароль обов’язкові');
    }

    const existingUser = await User.findOne({ email });

    if (existingUser) {
      return res.send('Користувач з таким email вже існує');
    }

    const hashedPassword = await bcrypt.hash(password, 10);

    await User.create({
      email,
      password: hashedPassword,
    });

    res.redirect('/login');
  } catch (error) {
    console.error(error);
    res.status(500).send('Помилка сервера');
  }
});

// Форма логіну
router.get('/login', (req, res) => {
  res.render('login');
});

// Логін
router.post(
  '/login',
  passport.authenticate('local', {
    successRedirect: '/notes',
    failureRedirect: '/login',
  })
);

// Вихід
router.get('/logout', (req, res, next) => {
  req.logout(function (err) {
    if (err) {
      return next(err);
    }

    res.redirect('/login');
  });
});

module.exports = router;