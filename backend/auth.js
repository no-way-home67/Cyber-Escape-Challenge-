const { createSigner, createVerifier } = require('fast-jwt');

// Signing secret. Overridable via env for deployment. NOTE: the verifier's
// key resolver below intentionally falls back to an empty key for an unknown
// kid (keys[kid] || '') — that behavior is part of this challenge and must not
// be changed. The secret's value does not affect that path.
const JWT_SECRET =
  process.env.JWT_SECRET || 'Sl2DwqULLkNCF67jzZKhMbxbV6IbHSBnBnlz5D6kmGwKcgiCmB';

// --------------------------------------------------
// JWT signing
// --------------------------------------------------

const signSync = createSigner({
  key: JWT_SECRET,
  expiresIn: '2h',
  header: {
    kid: 'key-id'
  }
});

// --------------------------------------------------
// Key store
// --------------------------------------------------

const keys = {
  'key-id': JWT_SECRET
};


const verifySync = createVerifier({
  key: async (decoded) => {
    const kid = decoded.header.kid;
    const key = keys[kid] || '';
    return key;
  }
});

// --------------------------------------------------
// Generate a legitimate JWT
// --------------------------------------------------

function generateToken(user) {
  return signSync({
    id: user.id,
    email: user.email,
    role: user.role
  });
}

// --------------------------------------------------
// Authentication middleware
// --------------------------------------------------

async function authMiddleware(req, res, next) {
  // Token now comes from the httpOnly "token" cookie (set on login/register),
  // not from an Authorization header. req.cookies is populated by the
  // cookie-parser middleware set up in server.js.
  const token = req.cookies && req.cookies.token;

  if (!token) {
    return res.status(401).json({
      error: 'No token provided'
    });
  }

  try {
    const decoded = await verifySync(token);

    req.user = decoded;

    next();
  } catch (err) {
    console.log('[!] JWT rejected:', err.code || err.message);

    return res.status(401).json({
      error: 'Invalid or expired token',
      code: err.code || null
    });
  }
}

// --------------------------------------------------
// Admin middleware
// --------------------------------------------------

function adminMiddleware(req, res, next) {
  if (req.user && req.user.role === 'admin') {
    return next();
  }

  return res.status(403).json({
    error: 'Admin access only'
  });
}

// --------------------------------------------------
// Exports
// --------------------------------------------------

module.exports = {
  generateToken,
  authMiddleware,
  adminMiddleware
};