import cloudinary from '../config/cloudinary.js';

export const uploadImageToCloudinary = (fileBuffer, folder = 'society_app') => {
  return new Promise((resolve) => {
    if (process.env.CLOUDINARY_CLOUD_NAME && process.env.CLOUDINARY_API_KEY && process.env.CLOUDINARY_API_SECRET) {
      const uploadStream = cloudinary.uploader.upload_stream(
        { folder, resource_type: 'auto' },
        (error, result) => {
          if (error) {
            console.warn('[Cloudinary Stream Upload Warning]:', error.message);
            return resolve(`data:image/png;base64,${fileBuffer.toString('base64')}`);
          }
          resolve(result.secure_url);
        }
      );
      uploadStream.end(fileBuffer);
    } else {
      resolve(`data:image/png;base64,${fileBuffer.toString('base64')}`);
    }
  });
};
