import multer from 'multer';
import path from 'path';

const fileFilter = (req, file, cb) => {
  const allowedExt = /\.(jpeg|jpg|png|webp|pdf|txt|md|csv)$/i;
  if (allowedExt.test(path.extname(file.originalname))) return cb(null, true);
  cb(new Error('Allowed files: jpg, jpeg, png, webp, pdf, txt, md, csv'));
};

export const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter,
});
