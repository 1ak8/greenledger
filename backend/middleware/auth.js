const { verifyToken } = require("../services/auth.service");

function readToken(req) {
  const header = req.headers.authorization || "";
  if (header.startsWith("Bearer ")) return header.slice(7).trim();
  return null;
}

/** Attaches req.userId when a valid token is present; never blocks. */
function optionalAuth(req, res, next) {
  const payload = verifyToken(readToken(req));
  if (payload) req.userId = payload.sub;
  next();
}

/** Blocks the request when no valid token is present. */
function requireAuth(req, res, next) {
  const payload = verifyToken(readToken(req));
  if (!payload) {
    return res.status(401).json({ error: "Please sign in to continue." });
  }
  req.userId = payload.sub;
  next();
}

module.exports = { optionalAuth, requireAuth };
