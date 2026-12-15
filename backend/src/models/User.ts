import { Schema, model, type Document, type Types } from 'mongoose';

export interface IUser extends Document<Types.ObjectId> {
  name: string;
  email: string;
  passwordHash?: string;
  githubId?: number;
  githubLogin?: string;
  createdAt: Date;
  updatedAt: Date;
}

const userSchema = new Schema<IUser>(
  {
    name: {
      type: String,
      required: [true, 'Name is required'],
      trim: true,
      minlength: 2,
      maxlength: 80,
    },
    email: {
      type: String,
      required: [true, 'Email is required'],
      trim: true,
      lowercase: true,
      unique: true,
      maxlength: 254,
    },
    passwordHash: {
      // Optional: GitHub OAuth-only accounts have no local password.
      type: String,
      required: false,
      select: false,
    },
    githubId: {
      type: Number,
      required: false,
    },
    githubLogin: {
      type: String,
      required: false,
      trim: true,
      maxlength: 39,
    },
  },
  {
    timestamps: true,
    versionKey: false,
  },
);

userSchema.index({ githubId: 1 }, { unique: true, sparse: true });

export const User = model<IUser>('User', userSchema);

export interface ISearchHistory extends Document<Types.ObjectId> {
  userId: Types.ObjectId;
  githubUsername: string;
  searchedAt: Date;
}

const searchHistorySchema = new Schema<ISearchHistory>(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    githubUsername: {
      type: String,
      required: true,
      trim: true,
      lowercase: true,
      maxlength: 39,
    },
    searchedAt: {
      type: Date,
      default: Date.now,
    },
  },
  { versionKey: false },
);

searchHistorySchema.index({ userId: 1, searchedAt: -1 });
searchHistorySchema.index({ userId: 1, githubUsername: 1, searchedAt: -1 });

export const SearchHistory = model<ISearchHistory>('SearchHistory', searchHistorySchema);

export interface ISavedProfile extends Document<Types.ObjectId> {
  userId: Types.ObjectId;
  githubUsername: string;
  savedAt: Date;
}

const savedProfileSchema = new Schema<ISavedProfile>(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    githubUsername: {
      type: String,
      required: true,
      trim: true,
      lowercase: true,
      maxlength: 39,
    },
    savedAt: {
      type: Date,
      default: Date.now,
    },
  },
  { versionKey: false },
);

savedProfileSchema.index({ userId: 1, githubUsername: 1 }, { unique: true });
savedProfileSchema.index({ userId: 1, savedAt: -1 });

export const SavedProfile = model<ISavedProfile>('SavedProfile', savedProfileSchema);
