import mongoose, { Schema, Document } from 'mongoose';
export interface ITag extends Document {
    name: string;
    createdAt: Date;
}
const TagSchema: Schema = new Schema({
    name: {
        type: String,
        required: [true, 'Nhập tên thẻ.'],
        unique: true,
        trim: true,
        maxlength: [30, 'Tên thẻ tối đa 30 ký tự.'],
        set: (v: string) => v.toLowerCase()
    },
    createdAt: { type: Date, default: Date.now }
}, { collection: 'genres' });
export const Tag = mongoose.models.Tag || mongoose.model<ITag>('Tag', TagSchema);
