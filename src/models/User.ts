import mongoose, { Schema, Document } from 'mongoose';
export interface IUser extends Document {
    email: string;
    password?: string;
    name: string;
    avatar?: string;
    role: 'guest' | 'user' | 'admin';
    isVerified: boolean;
    verificationCode?: string;
    otpExpiresAt?: Date;
    verificationExpiresAt?: Date;
    verificationAttempts?: number;
    passwordResetTokenHash?: string;
    passwordResetExpiresAt?: Date;
    passwordResetSentAt?: Date;
    passwordResetCompletedAt?: Date;
    passwordChangedAt?: Date;
    createdAt: Date;
    updatedAt: Date;
}
const UserSchema = new Schema<IUser>(
    {
        email: {
            type: String,
            required: [true, 'Nhập email.'],
            unique: true,
            lowercase: true,
            trim: true,
        },
        password: {
            type: String,
            required: [true, 'Nhập mật khẩu.'],
            minlength: [6, 'Mật khẩu cần ít nhất 6 ký tự.'],
            select: false,
        },
        name: {
            type: String,
            required: [true, 'Nhập họ và tên.'],
            trim: true,
        },
        avatar: {
            type: String,
            default: '',
        },
        role: {
            type: String,
            enum: ['guest', 'user', 'admin'],
            default: 'guest',
        },
        isVerified: {
            type: Boolean,
            default: false,
        },
        verificationCode: {
            type: String,
            select: false,
        },
        otpExpiresAt: {
            type: Date,
        },
        verificationExpiresAt: {
            type: Date,
        },
        verificationAttempts: {
            type: Number,
            default: 0,
        },
        passwordResetTokenHash: {
            type: String,
            select: false,
        },
        passwordResetExpiresAt: {
            type: Date,
            select: false,
        },
        passwordResetSentAt: {
            type: Date,
        },
        passwordResetCompletedAt: {
            type: Date,
        },
        passwordChangedAt: {
            type: Date,
        },
    },
    {
        timestamps: true,
    }
);

UserSchema.pre('save', function (this: IUser) {
    if (this.isVerified) {
        this.verificationExpiresAt = undefined;
        this.otpExpiresAt = undefined;
        return;
    }

    if (this.role === 'admin') {
        this.verificationExpiresAt = undefined;
        return;
    }

    // Chỉ gán TTL 24h khi tạo mới hoặc khi trường isVerified thực sự được tải (tránh ghi đè nhầm khi .select() thiếu trường)
    if ((this.isNew || this.isSelected('isVerified')) && !this.verificationExpiresAt) {
        this.verificationExpiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000);
    }
});

UserSchema.index(
    { verificationExpiresAt: 1 },
    {
        name: 'unverified_user_ttl_24h',
        expireAfterSeconds: 0,
        partialFilterExpression: {
            isVerified: false,
            verificationExpiresAt: { $exists: true },
            role: { $in: ['guest', 'user'] },
        },
    }
);

if (mongoose.models.User) {
    delete (mongoose.models as Record<string, unknown>).User;
}

export const User = mongoose.models.User || mongoose.model<IUser>('User', UserSchema);
