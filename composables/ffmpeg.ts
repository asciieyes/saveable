import type { FFmpeg } from '@ffmpeg/ffmpeg'

export function useFfmpegWasm() {
    let ffmpegLoadPromise: Promise<FFmpeg> | undefined = undefined

    onMounted(() => {
        ffmpegLoadPromise = loadFfmpeg()
    })

    async function waitForFfmpeg() {
        const ffmpeg = await ffmpegLoadPromise

        if (!ffmpeg) {
            throw Error('Ffmpeg promise did not start')
        }

        return ffmpeg
    }

    return { waitForFfmpeg }
}
