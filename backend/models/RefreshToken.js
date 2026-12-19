const mongoose = require("mongoose");

// One row per issued refresh token. Only a SHA-256 hash is stored, never the token.
// Tokens rotate: using one revokes it and issues the next in the same `family`.
// If a revoked token is ever used again (stolen and replayed), the whole family is revoked.
const refreshTokenSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    tokenHash: { type: String, required: true, unique: true },
    family: { type: String, required: true, index: true },
    expiresAt: { type: Date, required: true },
    revokedAt: { type: Date, default: null },
    replacedByHash: { type: String, default: null },
    userAgent: { type: String, default: "" },
  },
  { timestamps: true }
);

// MongoDB deletes expired rows by itself.
refreshTokenSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

module.exports = mongoose.model("RefreshToken", refreshTokenSchema);
