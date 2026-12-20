import { FFmpeg } from '@ffmpeg/ffmpeg'
import { toBlobURL } from '@ffmpeg/util'

export async function convertM3u8ToMp3(playlistData: string) {
    const ffmpeg = new FFmpeg()
    const baseURL = 'https://cdn.jsdelivr.net/npm/@ffmpeg/core@0.12.10/dist/esm'
    ffmpeg.on('log', ({ message }) => {
        console.log(message)
    })
    ffmpeg.on('progress', ({ progress }) => {
        console.log(progress)
    })
    await ffmpeg.load({
        coreURL: await toBlobURL(
            `${baseURL}/ffmpeg-core.js`,
            'text/javascript',
        ),
        wasmURL: await toBlobURL(
            `${baseURL}/ffmpeg-core.wasm`,
            'application/wasm',
        ),
    })

    let fetchedSegmentsM3u8Playlist = playlistData

    await Promise.all(
        playlistData.split('\n').map(async (line) => {
            let url: URL

            if (line.startsWith('https://')) {
                url = new URL(line)
            } else if (line.startsWith('#EXT-X-MAP:URI')) {
                const secondHalf = line.split('#EXT-X-MAP:URI="')[1]
                url = new URL(secondHalf.replace('"', ''))
            } else {
                return
            }

            const response = await fetch(url)

            if (!response.ok) {
                throw new Error(
                    `Failed to fetch m3u8 segment: ${response.status} - ${await response.text()}`,
                )
            }

            const segmentBuffer = await response.arrayBuffer()

            const segmentFileName = url.pathname.substring(
                url.pathname.lastIndexOf('/') + 1,
            )

            await ffmpeg.writeFile(
                segmentFileName,
                new Uint8Array(segmentBuffer, 0, segmentBuffer.byteLength),
            )

            fetchedSegmentsM3u8Playlist = fetchedSegmentsM3u8Playlist.replace(
                url.toString(),
                segmentFileName,
            )
        }),
    )

    await ffmpeg.writeFile('playlist.m3u8', fetchedSegmentsM3u8Playlist)

    await ffmpeg.exec([
        '-v',
        'trace',
        '-i',
        'playlist.m3u8',
        '-vn',
        '-c:a',
        'libmp3lame',
        '-b:a',
        '160k',
        '-ar',
        '44100',
        'result.mp3',
    ])

    const result = await ffmpeg.readFile('result.mp3')

    return result
}
