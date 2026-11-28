module.exports = (err, req, res, next) => {
  console.error(err.stack || err.message);
  res.status(err.status || 500).json({
    error: err.message || "Internal server error",
    ...(err.code ? { code: err.code } : {}),
  });
};
