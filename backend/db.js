// db.js
// Very simple "database": users are stored in a JSON file on disk.
// This keeps the project easy to understand (no real database needed).

const fs = require('fs');
const path = require('path');

const DB_FILE = path.join(__dirname, 'users.json');

// Make sure the file exists. We seed it with one admin account
// so you can test the /admin page immediately.
// Default admin login: admin@example.com / admin123
function ensureDbFile() {
  if (!fs.existsSync(DB_FILE)) {
    const bcrypt = require('bcryptjs');
    const seedUsers = [
      {
        id: 1,
        email: 'admin@blackchat.com',
        password: bcrypt.hashSync('HHDGVHNCGVGD5454s5dsd4ffefehuf', 10),
        role: 'admin'
      }
    ];
    fs.writeFileSync(DB_FILE, JSON.stringify(seedUsers, null, 2));
  }
}

function readUsers() {
  ensureDbFile();
  const raw = fs.readFileSync(DB_FILE, 'utf-8');
  return JSON.parse(raw);
}

function saveUsers(users) {
  fs.writeFileSync(DB_FILE, JSON.stringify(users, null, 2));
}

function findUserByEmail(email) {
  return readUsers().find((u) => u.email === email);
}

function addUser(user) {
  const users = readUsers();
  users.push(user);
  saveUsers(users);
  return user;
}

module.exports = {
  readUsers,
  saveUsers,
  findUserByEmail,
  addUser
};
