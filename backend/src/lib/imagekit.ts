import ImageKit from 'imagekit';

const imagekit = new ImageKit({
    publicKey: process.env.IMAGEKIT_PUBLIC_KEY || 'mock_public_key',
    privateKey: process.env.IMAGEKIT_PRIVATE_KEY || 'mock_private_key',
    urlEndpoint: process.env.IMAGEKIT_URL_ENDPOINT || 'https://ik.imagekit.io/mock/',
});

export interface UploadResult {
    url: string;
    fileId: string;
    name: string;
    thumbnailUrl?: string;
}

export async function uploadImage(
    file: Buffer | string,
    fileName: string,
    folder: string = 'hall-management'
): Promise<UploadResult> {
    try {
        const result = await imagekit.upload({
            file,
            fileName,
            folder,
            useUniqueFileName: true,
        });

        return {
            url: result.url,
            fileId: result.fileId,
            name: result.name,
            thumbnailUrl: result.thumbnailUrl,
        };
    } catch (error) {
        console.error('ImageKit upload error:', error);
        throw new Error('Failed to upload image');
    }
}

export async function deleteImage(fileId: string): Promise<boolean> {
    try {
        await imagekit.deleteFile(fileId);
        return true;
    } catch (error) {
        console.error('ImageKit delete error:', error);
        return false;
    }
}

export function getAuthenticationParameters() {
    return imagekit.getAuthenticationParameters();
}

export function getOptimizedUrl(
    url: string,
    options: { width?: number; height?: number; quality?: number } = {}
): string {
    const { width, height, quality = 80 } = options;
    const params: string[] = [`q-${quality}`];

    if (width) params.push(`w-${width}`);
    if (height) params.push(`h-${height}`);

    const transformation = params.join(',');
    return url.replace('/upload/', `/upload/tr:${transformation}/`);
}

export default imagekit;
