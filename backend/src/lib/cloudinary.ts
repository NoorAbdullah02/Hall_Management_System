import { v2 as cloudinary } from 'cloudinary';

cloudinary.config({
    cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
    api_key: process.env.CLOUDINARY_API_KEY,
    api_secret: process.env.CLOUDINARY_API_SECRET,
});

export interface UploadResult {
    url: string;
    publicId: string;
    name: string;
    thumbnailUrl?: string;
}

export async function uploadImage(
    file: Buffer | string,
    fileName: string,
    folder: string = 'hall-management'
): Promise<UploadResult> {
    try {
        return new Promise((resolve, reject) => {
            const uploadStream = cloudinary.uploader.upload_stream(
                {
                    resource_type: 'auto',
                    public_id: `${folder}/${fileName}`,
                    folder: folder,
                    overwrite: true,
                    quality: 'auto',
                    fetch_format: 'auto',
                },
                (error, result) => {
                    if (error) reject(error);
                    else if (result) {
                        resolve({
                            url: result.secure_url,
                            publicId: result.public_id,
                            name: result.original_filename || fileName,
                            thumbnailUrl: result.secure_url.replace(
                                '/upload/',
                                '/upload/w_150,h_150,c_fill,q_auto,f_auto/'
                            ),
                        });
                    }
                }
            );

            if (typeof file === 'string') {
                uploadStream.end(Buffer.from(file));
            } else {
                uploadStream.end(file);
            }
        });
    } catch (error) {
        console.error('Cloudinary upload error:', error);
        throw new Error('Failed to upload image');
    }
}

export async function deleteImage(publicId: string): Promise<boolean> {
    try {
        const result = await cloudinary.uploader.destroy(publicId);
        return result.result === 'ok';
    } catch (error) {
        console.error('Cloudinary delete error:', error);
        return false;
    }
}

export function getOptimizedUrl(
    url: string,
    options: { width?: number; height?: number; quality?: number } = {}
): string {
    const { width, height, quality = 'auto' } = options;
    const params: string[] = [`q_${quality}`, 'f_auto'];

    if (width) params.push(`w_${width}`);
    if (height) params.push(`h_${height}`);

    const transformation = params.join(',');
    return url.replace('/upload/', `/upload/${transformation}/`);
}

export default cloudinary;
