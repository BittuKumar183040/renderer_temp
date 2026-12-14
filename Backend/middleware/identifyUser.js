// The browser keeps one static id in localStorage. The frontend sends it
// in the X-User-Id header, so models and settings stay per user.

// A full UUID (36 characters, with dashes) is the normal id.
// Old 32-character ids without dashes still pass the check.
const USER_ID_PATTERN = /^[a-z0-9-]{8,64}$/i;

// Read the id from the header, or from ?u= for file requests
// (an <img> or a model loader cannot set a header).
export function readUserId(req) {
  const value = req.get("x-user-id") || req.query.u || "";
  return USER_ID_PATTERN.test(value) ? value : null;
}

// Routes that own data need a valid id.
export default function requireUser(req, res, next) {
  const userId = readUserId(req);

  if (!userId) {
    return res.status(400).json({
      message: "Missing or invalid user id. Send it in the X-User-Id header.",
    });
  }

  req.userId = userId;
  next();
}
