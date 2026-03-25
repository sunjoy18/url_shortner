import mongoose, { Schema, Document, Model } from "mongoose";

export interface IUrl extends Document {
  originalUrl: string;
  slug: string;
  /** Same as slug; satisfies legacy MongoDB unique indexes named shortCode */
  shortCode: string;
  clicks: number;
  createdAt: Date;
  expiresAt?: Date;
  customAlias?: string;
}

const UrlSchema = new Schema<IUrl>(
  {
    originalUrl: {
      type: String,
      required: true,
      trim: true,
    },
    slug: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      index: true,
    },
    shortCode: {
      type: String,
      required: true,
      trim: true,
    },
    clicks: {
      type: Number,
      default: 0,
    },
    expiresAt: {
      type: Date,
      default: null,
    },
    customAlias: {
      type: String,
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

// TTL index — MongoDB will auto-delete expired documents
UrlSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0, sparse: true });

// Backfill shortCode for legacy docs / indexes that expect it
UrlSchema.pre("save", function (next) {
  if (!this.shortCode && this.slug) {
    this.set("shortCode", this.slug);
  }
  next();
});

const Url: Model<IUrl> =
  mongoose.models.Url || mongoose.model<IUrl>("Url", UrlSchema);

export default Url;
