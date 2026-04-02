const express = require('express');
const mongoose = require('mongoose');
const session = require('express-session');
const passport = require('passport');
const path = require('path');

const app = express();

// Підключаємо passport config
require('./config/passport')(passport);

// Підключення до MongoDB
mongoose
  .connect('mongodb://127.0.0.1:27017/notes-app')
  .then(() => console.log('MongoDB connected'))
  .catch((err) => console.log(err));

// Налаштування EJS
app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));

// Щоб читати дані з form
app.use(express.urlencoded({ extended: true }));

// Session
app.use(
  session({
    secret: 'super-secret-key',
    resave: false,
    saveUninitialized: false,
  })
);

// Passport
app.use(passport.initialize());
app.use(passport.session());

// Щоб у шаблонах був доступ до user
app.use((req, res, next) => {
  res.locals.user = req.user || null;
  next();
});

// Маршрути
app.use('/', require('./routes/auth'));
app.use('/notes', require('./routes/notes'));

// Головна сторінка
app.get('/', (req, res) => {
  res.redirect('/notes');
});

// Запуск сервера
app.listen(3000, () => {
  console.log('Server started: http://localhost:3000');
});