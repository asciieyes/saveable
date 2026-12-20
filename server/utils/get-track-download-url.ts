import type { SoundcloudApiTrack } from '~/types/soundcloud-api'

export default async function getTrackDownloadUrl(
    track: SoundcloudApiTrack,
    clientId: string,
) {
    const transcoding = track.media.transcodings.find(
        (transcoding) =>
            transcoding.preset === 'aac_160k' &&
            transcoding.quality === 'sq' &&
            transcoding.format.protocol === 'hls',
    )

    if (!transcoding) {
        return undefined
    }

    const neededTranscodingUrl = new URL(transcoding.url)
    neededTranscodingUrl.searchParams.append('client_id', clientId)

    const { url: downloadUrl } = await (
        await fetch(neededTranscodingUrl)
    ).json()

    return downloadUrl
}
